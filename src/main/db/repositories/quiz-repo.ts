import { randomUUID } from 'node:crypto';
import {
  type GameMode,
  type QuizCompletenessReport,
  type QuizConfig,
  QuizConfigSchema,
  type QuizDocument,
  type QuizSummary,
  type UpsertQuizInput,
  UpsertQuizInputSchema,
  analyzeQuizCompleteness,
  countQuizQuestions,
  extractQuizMediaIds,
  migrateLegacyJeopardyConfig
} from '@shared/schema';
import { type AppDatabase, withTransaction } from '../database';
import type { MediaRepository } from './media-repo';

interface QuizRow {
  id: string;
  title: string;
  description: string;
  author: string;
  game_mode: GameMode;
  cover_media_id: string | null;
  config_json: string;
  question_count: number;
  created_at: string;
  updated_at: string;
}

export class QuizRepository {
  constructor(
    private readonly appDb: AppDatabase,
    private readonly mediaRepo: MediaRepository
  ) {}

  private computeSafeCompleteness(configJson: string): QuizCompletenessReport {
    try {
      const parsed = QuizConfigSchema.safeParse(
        migrateLegacyJeopardyConfig(JSON.parse(configJson))
      );
      if (parsed.success) {
        return analyzeQuizCompleteness(parsed.data);
      }
    } catch {
      // Fall back to complete if historical JSON cannot be parsed here.
    }
    return { isComplete: true, missingFieldsCount: 0, issues: [] };
  }

  listQuizzes(): QuizSummary[] {
    const rows = this.appDb.sqlite
      .prepare(
        `SELECT id, title, description, author, game_mode, cover_media_id, config_json, question_count, created_at, updated_at
         FROM quizzes
         ORDER BY updated_at DESC`
      )
      .all() as unknown as QuizRow[];

    const coverIds = rows
      .map((r) => r.cover_media_id)
      .filter((id): id is string => Boolean(id));
    const coverMap = this.mediaRepo.getMapByIds(coverIds);

    return rows.map((row) => {
      const report = this.computeSafeCompleteness(row.config_json);
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        author: row.author,
        gameMode: row.game_mode,
        coverMedia: row.cover_media_id ? (coverMap[row.cover_media_id] ?? null) : null,
        questionCount: row.question_count,
        isComplete: report.isComplete,
        missingFieldsCount: report.missingFieldsCount,
        missingFieldIssues: report.issues,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    });
  }

  getQuizById(id: string): QuizDocument | null {
    const row = this.appDb.sqlite
      .prepare('SELECT * FROM quizzes WHERE id = ?')
      .get(id) as QuizRow | undefined;
    if (!row) return null;

    const config = QuizConfigSchema.parse(
      migrateLegacyJeopardyConfig(JSON.parse(row.config_json))
    );
    const mediaIds = extractQuizMediaIds(config, row.cover_media_id);
    const mediaMap = this.mediaRepo.getMapByIds(mediaIds);
    const report = analyzeQuizCompleteness(config);

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      author: row.author,
      gameMode: row.game_mode,
      coverMediaId: row.cover_media_id,
      coverMedia: row.cover_media_id ? (mediaMap[row.cover_media_id] ?? null) : null,
      questionCount: row.question_count,
      isComplete: report.isComplete,
      missingFieldsCount: report.missingFieldsCount,
      missingFieldIssues: report.issues,
      config,
      mediaMap,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  saveQuiz(rawInput: UpsertQuizInput): QuizDocument {
    const parsed = UpsertQuizInputSchema.parse(rawInput);
    const id = parsed.id ?? randomUUID();
    const now = new Date().toISOString();
    const questionCount = countQuizQuestions(parsed.config);
    const mediaIds = extractQuizMediaIds(parsed.config, parsed.coverMediaId);
    const configJson = JSON.stringify(parsed.config);

    withTransaction(this.appDb.sqlite, () => {
      const existing = this.appDb.sqlite
        .prepare('SELECT created_at FROM quizzes WHERE id = ?')
        .get(id) as { created_at: string } | undefined;

      if (existing) {
        this.appDb.sqlite
          .prepare(
            `UPDATE quizzes
             SET title = ?, description = ?, author = ?, game_mode = ?, cover_media_id = ?,
                 config_json = ?, question_count = ?, updated_at = ?
             WHERE id = ?`
          )
          .run(
            parsed.title.trim(),
            parsed.description.trim(),
            parsed.author.trim(),
            parsed.config.mode,
            parsed.coverMediaId ?? null,
            configJson,
            questionCount,
            now,
            id
          );
      } else {
        this.appDb.sqlite
          .prepare(
            `INSERT INTO quizzes (id, title, description, author, game_mode, cover_media_id, config_json, question_count, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            id,
            parsed.title.trim(),
            parsed.description.trim(),
            parsed.author.trim(),
            parsed.config.mode,
            parsed.coverMediaId ?? null,
            configJson,
            questionCount,
            now,
            now
          );
      }

      this.appDb.sqlite
        .prepare('DELETE FROM quiz_media_links WHERE quiz_id = ?')
        .run(id);

      const insertLink = this.appDb.sqlite.prepare(
        'INSERT OR IGNORE INTO quiz_media_links (quiz_id, media_id) VALUES (?, ?)'
      );
      const existingMediaMap = this.mediaRepo.getMapByIds(mediaIds);
      for (const mediaId of mediaIds) {
        if (existingMediaMap[mediaId]) {
          insertLink.run(id, mediaId);
        }
      }
    });

    this.mediaRepo.cleanupOrphanedAssets();

    const saved = this.getQuizById(id);
    if (!saved) {
      throw new Error('Fehler beim Speichern des Quiz.');
    }
    return saved;
  }

  duplicateQuiz(id: string): QuizDocument {
    const source = this.getQuizById(id);
    if (!source) {
      throw new Error('Quiz wurde nicht gefunden.');
    }
    return this.saveQuiz({
      title: `${source.title} (Kopie)`,
      description: source.description,
      author: source.author,
      coverMediaId: source.coverMediaId,
      config: structuredClone(source.config) as QuizConfig
    });
  }

  deleteQuiz(id: string): void {
    withTransaction(this.appDb.sqlite, () => {
      this.appDb.sqlite.prepare('DELETE FROM quizzes WHERE id = ?').run(id);
    });
    this.mediaRepo.cleanupOrphanedAssets();
  }

  seedSampleQuizzes(): QuizSummary[] {
    const samples: UpsertQuizInput[] = [
      {
        title: 'Nerd- & Popkultur Jeopardy',
        description:
          '2 Jeopardy-Boards (Standard + Doppelte Punkte) rund um Gaming, Filme, Geografie, Musik & Wissenschaft.',
        author: 'Samil',
        config: {
          mode: 'jeopardy',
          settings: { deductOnWrong: true, timerSeconds: 30 },
          boards: [
            {
              id: randomUUID(),
              title: '1. Board (Standard)',
              isDoublePoints: false,
              categories: [
                {
                  id: randomUUID(),
                  name: 'Gaming-Klassiker',
                  clues: [
                    {
                      id: randomUUID(),
                      points: 100,
                      promptText: 'In welchem Spiel baut man aus Blöcken und kämpft gegen den Enderdrachen?',
                      answerText: 'Minecraft'
                    },
                    {
                      id: randomUUID(),
                      points: 200,
                      promptText: 'Wie heißt die Heimatstadt von CJ in GTA: San Andreas?',
                      answerText: 'Los Santos'
                    },
                    {
                      id: randomUUID(),
                      points: 300,
                      promptText: 'Welches Studio entwickelte „The Witcher 3: Wild Hunt“?',
                      answerText: 'CD Projekt Red'
                    },
                    {
                      id: randomUUID(),
                      points: 400,
                      promptText: 'In welchem Jahr erschien der Nintendo GameCube erstmals in Japan und Nordamerika?',
                      answerText: '2001'
                    }
                  ]
                },
                {
                  id: randomUUID(),
                  name: 'Kino & Serien',
                  clues: [
                    {
                      id: randomUUID(),
                      points: 100,
                      promptText: 'Welche Farbe hat die Pille, die Neo in „Matrix“ schluckt, um die Wahrheit zu sehen?',
                      answerText: 'Rot'
                    },
                    {
                      id: randomUUID(),
                      points: 200,
                      promptText: 'Wie heißt das fiktive Fast-Food-Restaurant von Gus Fring in „Breaking Bad“?',
                      answerText: 'Los Pollos Hermanos'
                    },
                    {
                      id: randomUUID(),
                      points: 300,
                      promptText: 'Welcher Regisseur inszenierte „Inception“, „Interstellar“ und „Oppenheimer“?',
                      answerText: 'Christopher Nolan'
                    },
                    {
                      id: randomUUID(),
                      points: 400,
                      promptText: 'Welcher südkoreanische Film gewann 2020 als erster nicht-englischsprachiger Film den Oscar als „Bester Film“?',
                      answerText: 'Parasite'
                    }
                  ]
                },
                {
                  id: randomUUID(),
                  name: 'Weltwissen',
                  clues: [
                    {
                      id: randomUUID(),
                      points: 100,
                      promptText: 'Welches ist flächenmäßig das kleinste Bundesland Deutschlands?',
                      answerText: 'Bremen'
                    },
                    {
                      id: randomUUID(),
                      points: 200,
                      promptText: 'Wie heißt die Hauptstadt von Australien?',
                      answerText: 'Canberra'
                    },
                    {
                      id: randomUUID(),
                      points: 300,
                      promptText: 'Welches chemische Element trägt das Symbol „Au“?',
                      answerText: 'Gold (Aurum)'
                    },
                    {
                      id: randomUUID(),
                      points: 400,
                      promptText: 'Wie viele Zeitzonen umfasst das Staatsgebiet von Frankreich (inkl. Überseegebiete)?',
                      answerText: '12 Zeitzonen'
                    }
                  ]
                },
                {
                  id: randomUUID(),
                  name: 'Essen & Alltag',
                  clues: [
                    {
                      id: randomUUID(),
                      points: 100,
                      promptText: 'Aus welcher Kichererbsen-Basis wird klassischer Hummus zubereitet (plus Sesampaste)?',
                      answerText: 'Kichererbsen & Tahini'
                    },
                    {
                      id: randomUUID(),
                      points: 200,
                      promptText: 'Welche Frucht ist botanisch gesehen eine Beere, die Erdbeere aber nicht: Banane oder Himbeere?',
                      answerText: 'Die Banane'
                    },
                    {
                      id: randomUUID(),
                      points: 300,
                      promptText: 'Aus welchem Land stammt ursprünglich das Gericht „Poutine“?',
                      answerText: 'Kanada'
                    },
                    {
                      id: randomUUID(),
                      points: 400,
                      promptText: 'Welches Gewürz wird aus den Stempelfäden einer Krokus-Art gewonnen?',
                      answerText: 'Safran'
                    }
                  ]
                }
              ]
            },
            {
              id: randomUUID(),
              title: '2. Board (Doppelte Punkte)',
              isDoublePoints: true,
              categories: [
                {
                  id: randomUUID(),
                  name: 'Tech & Internet',
                  clues: [
                    {
                      id: randomUUID(),
                      points: 200,
                      promptText: 'Wofür steht die Abkürzung „HTTP“ im Web?',
                      answerText: 'Hypertext Transfer Protocol'
                    },
                    {
                      id: randomUUID(),
                      points: 400,
                      promptText: 'In welchem Jahr wurde das erste iPhone von Steve Jobs vorgestellt?',
                      answerText: '2007'
                    },
                    {
                      id: randomUUID(),
                      points: 600,
                      promptText: 'Wie hieß das soziale Netzwerk, das vor Facebook in Deutschland als „SchülerVZ / StudiVZ“ bekannt war, mit Gründer-Vorbild aus den USA?',
                      answerText: 'Facebook (bzw. MySpace)'
                    },
                    {
                      id: randomUUID(),
                      points: 800,
                      promptText: 'Wie heißt das Maskottchen des Betriebssystems Linux?',
                      answerText: 'Tux (der Pinguin)'
                    }
                  ]
                },
                {
                  id: randomUUID(),
                  name: 'Musik & Hits',
                  clues: [
                    {
                      id: randomUUID(),
                      points: 200,
                      promptText: 'Welche Band veröffentlichte 1975 den legendären sechsminütigen Song „Bohemian Rhapsody“?',
                      answerText: 'Queen'
                    },
                    {
                      id: randomUUID(),
                      points: 400,
                      promptText: 'Welcher Künstler hält mit dem Album „Thriller“ den Rekord für das meistverkaufte Musikalbum aller Zeiten?',
                      answerText: 'Michael Jackson'
                    },
                    {
                      id: randomUUID(),
                      points: 600,
                      promptText: 'Aus welcher schwedischen Stadt stammt die Popgruppe ABBA ursprünglich (Eurovision-Sieg 1974 in Brighton)?',
                      answerText: 'Stockholm'
                    },
                    {
                      id: randomUUID(),
                      points: 800,
                      promptText: 'Wie viele Tasten hat ein klassisches Konzertklavier (Standard)?',
                      answerText: '88 Tasten'
                    }
                  ]
                },
                {
                  id: randomUUID(),
                  name: 'Weltraum & Natur',
                  clues: [
                    {
                      id: randomUUID(),
                      points: 200,
                      promptText: 'Welcher Planet unseres Sonnensystems ist für sein ausgeprägtes Ringsystem bekannt?',
                      answerText: 'Saturn'
                    },
                    {
                      id: randomUUID(),
                      points: 400,
                      promptText: 'Wie lange benötigt das Licht der Sonne ungefähr bis zur Erde?',
                      answerText: 'Ca. 8 Minuten und 20 Sekunden'
                    },
                    {
                      id: randomUUID(),
                      points: 600,
                      promptText: 'Welches ist das schnellste Landtier der Erde?',
                      answerText: 'Gepard'
                    },
                    {
                      id: randomUUID(),
                      points: 800,
                      promptText: 'Wie heißt die uns nächstgelegene große Spiralgalaxie?',
                      answerText: 'Andromedagalaxie'
                    }
                  ]
                },
                {
                  id: randomUUID(),
                  name: 'Sport & Rekorde',
                  clues: [
                    {
                      id: randomUUID(),
                      points: 200,
                      promptText: 'Wie viele Ringe sind auf der olympischen Flagge zu sehen?',
                      answerText: '5 Ringe'
                    },
                    {
                      id: randomUUID(),
                      points: 400,
                      promptText: 'Über welche exakte Distanz (in km) geht ein offizieller Marathonlauf?',
                      answerText: '42,195 km'
                    },
                    {
                      id: randomUUID(),
                      points: 600,
                      promptText: 'Welches Land hat bisher die meisten Fußball-Weltmeisterschaften der Männer gewonnen?',
                      answerText: 'Brasilien (5 Titel)'
                    },
                    {
                      id: randomUUID(),
                      points: 800,
                      promptText: 'Bei welcher Rekordzeit (in Sekunden) liegt Usain Bolts 100-Meter-Weltrekord von Berlin 2009?',
                      answerText: '9,58 Sekunden'
                    }
                  ]
                }
              ]
            }
          ]
        }
      },
      {
        title: 'Einordnen Extrem: Kalorien & Meilensteine',
        description:
          'Zwei spannende Einordnen-Skalen: Erst Lebensmittel nach Kalorien sortieren, dann Erfindungen & Releases nach Jahr!',
        author: 'Samil',
        config: {
          mode: 'scale',
          settings: {
            defaultLives: 3,
            showPlacedValues: true,
            turnTimerSeconds: 30,
            randomizeCrowdOrder: true
          },
          rounds: [
            {
              id: randomUUID(),
              title: 'Kalorien pro 100 Gramm einordnen',
              topLabel: 'Meiste Kalorien',
              bottomLabel: 'Wenigste Kalorien',
              unit: 'kcal',
              items: [
                { id: randomUUID(), label: 'Apfel (frisch)', numericValue: 52, isStartingAnchor: true },
                { id: randomUUID(), label: 'Salatgurke', numericValue: 15 },
                { id: randomUUID(), label: 'Avocado', numericValue: 160 },
                { id: randomUUID(), label: 'Dönerfleisch (gegrillt)', numericValue: 235 },
                { id: randomUUID(), label: 'Gummibärchen', numericValue: 343 },
                { id: randomUUID(), label: 'Nutella', numericValue: 539 },
                { id: randomUUID(), label: 'Macadamianüsse', numericValue: 718 }
              ]
            },
            {
              id: randomUUID(),
              title: 'Wann passierte oder erschien es?',
              topLabel: 'Neuestes Ereignis',
              bottomLabel: 'Ältestes Ereignis',
              unit: '',
              items: [
                { id: randomUUID(), label: 'Erstes iPhone vorgestellt', numericValue: 2007, displayValue: '2007', isStartingAnchor: true },
                { id: randomUUID(), label: 'YouTube geht online', numericValue: 2005, displayValue: '2005' },
                { id: randomUUID(), label: 'Euro-Bargeld Einführung', numericValue: 2002, displayValue: '2002' },
                { id: randomUUID(), label: 'GTA V Erstveröffentlichung', numericValue: 2013, displayValue: '2013' },
                { id: randomUUID(), label: 'PlayStation 2 Release (EU)', numericValue: 2000, displayValue: '2000' },
                { id: randomUUID(), label: 'TikTok (internationaler Start)', numericValue: 2017, displayValue: '2017' }
              ]
            }
          ]
        }
      },
      {
        title: 'Der Dümmste fliegt — Party Edition',
        description:
          'Schnelle Allgemeinwissens- und Fangfragen für die große Abstimmungsrunde!',
        author: 'Samil',
        config: {
          mode: 'weakest_link',
          settings: {
            defaultLives: 3,
            roundDurationSeconds: 90,
            shuffleQuestions: false,
            questionsPerRoundPerPlayer: 3
          },
          questions: [
            { id: randomUUID(), category: 'Fangfrage', promptText: 'Welcher Monat hat 28 Tage?', answerText: 'Alle 12 Monate!' },
            { id: randomUUID(), category: 'Geografie', promptText: 'Durch welche Hauptstadt fließt die Themse?', answerText: 'London' },
            { id: randomUUID(), category: 'Mathe', promptText: 'Was ergibt 7 × 8?', answerText: '56' },
            { id: randomUUID(), category: 'Tiere', promptText: 'Wie viele Herzen hat ein Oktopus?', answerText: '3 Herzen' },
            { id: randomUUID(), category: 'Sprache', promptText: 'Wie lautet der Plural von „Kaktus“?', answerText: 'Kakteen' },
            { id: randomUUID(), category: 'Wissenschaft', promptText: 'Welcher Planet unseres Sonnensystems ist der Sonne am nächsten?', answerText: 'Merkur' },
            { id: randomUUID(), category: 'Sport', promptText: 'Wie lange dauert ein reguläres Fußballspiel ohne Nachspielzeit in Minuten?', answerText: '90 Minuten' },
            { id: randomUUID(), category: 'Geschichte', promptText: 'In welchem Jahr fiel die Berliner Mauer?', answerText: '1989' },
            { id: randomUUID(), category: 'Alltag', promptText: 'Aus wie vielen Bundesländern besteht Österreich?', answerText: '9 Bundesländer' },
            { id: randomUUID(), category: 'Fangfrage', promptText: 'Was ist schwerer: 1 kg Federn oder 1 kg Stahl?', answerText: 'Beide sind gleich schwer (1 kg)' },
            { id: randomUUID(), category: 'Kultur', promptText: 'Wer malte die „Mona Lisa“?', answerText: 'Leonardo da Vinci' },
            { id: randomUUID(), category: 'Natur', promptText: 'Welches Gas atmen Pflanzen bei der Fotosynthese primär ein?', answerText: 'Kohlenstoffdioxid (CO₂)' }
          ],
          tieBreakers: []
        }
      },
      {
        title: 'Top 100 — Popkultur & Geografie',
        description:
          '2 Top-Listen zum Sofort-Losspielen: Liste 1 klassisch (#1 = max. Punkte) und Liste 2 umgekehrt (#1 = 1 Punkt).',
        author: 'Samil',
        config: {
          mode: 'top_100',
          settings: {
            guessesPerPlayer: 10,
            showWrongGuessesByDefault: true
          },
          lists: [
            {
              id: randomUUID(),
              title: 'Meistverkaufte Videospiele aller Zeiten (Top 20 Demo)',
              subtitle: 'Klassische Wertung: Platz 1 bringt die meisten Punkte',
              reversePoints: false,
              items: [
                { id: randomUUID(), rank: 1, label: 'Minecraft', detail: '300+ Mio.' },
                { id: randomUUID(), rank: 2, label: 'Grand Theft Auto V', detail: 'GTA 5', aliases: ['GTA 5', 'GTA V'] },
                { id: randomUUID(), rank: 3, label: 'Tetris (EA)', detail: 'Mobile' },
                { id: randomUUID(), rank: 4, label: 'Wii Sports' },
                { id: randomUUID(), rank: 5, label: 'PUBG: Battlegrounds', aliases: ['PUBG'] },
                { id: randomUUID(), rank: 6, label: 'Mario Kart 8 / Deluxe', aliases: ['Mario Kart 8', 'Mario Kart 8 Deluxe'] },
                { id: randomUUID(), rank: 7, label: 'Red Dead Redemption 2', aliases: ['RDR2'] },
                { id: randomUUID(), rank: 8, label: 'Super Mario Bros.' },
                { id: randomUUID(), rank: 9, label: 'Overwatch' },
                { id: randomUUID(), rank: 10, label: 'The Witcher 3: Wild Hunt', aliases: ['Witcher 3'] },
                { id: randomUUID(), rank: 11, label: 'Human: Fall Flat' },
                { id: randomUUID(), rank: 12, label: 'Terraria' },
                { id: randomUUID(), rank: 13, label: 'Tetris (Game Boy / NES)' },
                { id: randomUUID(), rank: 14, label: 'Animal Crossing: New Horizons' },
                { id: randomUUID(), rank: 15, label: 'Wii Fit / Wii Fit Plus', aliases: ['Wii Fit'] },
                { id: randomUUID(), rank: 16, label: 'Pac-Man' },
                { id: randomUUID(), rank: 17, label: 'Mario Kart Wii' },
                { id: randomUUID(), rank: 18, label: 'Pokemon Rot / Blau / Grün / Gelb', aliases: ['Pokemon Rot'] },
                { id: randomUUID(), rank: 19, label: 'Super Smash Bros. Ultimate' },
                { id: randomUUID(), rank: 20, label: 'The Legend of Zelda: Breath of the Wild', aliases: ['Breath of the Wild', 'Zelda BotW'] }
              ]
            },
            {
              id: randomUUID(),
              title: 'Größte Länder nach Fläche (Top 20 Demo)',
              subtitle: 'Umgekehrte Wertung: Risiko lohnt sich (#1 = 1 Pkt.)',
              reversePoints: true,
              items: [
                { id: randomUUID(), rank: 1, label: 'Russland' },
                { id: randomUUID(), rank: 2, label: 'Kanada' },
                { id: randomUUID(), rank: 3, label: 'China' },
                { id: randomUUID(), rank: 4, label: 'USA', aliases: ['Vereinigte Staaten'] },
                { id: randomUUID(), rank: 5, label: 'Brasilien' },
                { id: randomUUID(), rank: 6, label: 'Australien' },
                { id: randomUUID(), rank: 7, label: 'Indien' },
                { id: randomUUID(), rank: 8, label: 'Argentinien' },
                { id: randomUUID(), rank: 9, label: 'Kasachstan' },
                { id: randomUUID(), rank: 10, label: 'Algerien' },
                { id: randomUUID(), rank: 11, label: 'DR Kongo', aliases: ['Demokratische Republik Kongo', 'Kongo'] },
                { id: randomUUID(), rank: 12, label: 'Saudi-Arabien' },
                { id: randomUUID(), rank: 13, label: 'Mexiko' },
                { id: randomUUID(), rank: 14, label: 'Indonesien' },
                { id: randomUUID(), rank: 15, label: 'Sudan' },
                { id: randomUUID(), rank: 16, label: 'Libyen' },
                { id: randomUUID(), rank: 17, label: 'Iran' },
                { id: randomUUID(), rank: 18, label: 'Mongolei' },
                { id: randomUUID(), rank: 19, label: 'Peru' },
                { id: randomUUID(), rank: 20, label: 'Tschad' }
              ]
            }
          ]
        }
      }
    ];

    for (const sample of samples) {
      this.saveQuiz(sample);
    }
    return this.listQuizzes();
  }
}

