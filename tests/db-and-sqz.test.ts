import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { openAppDatabase } from '../src/main/db/database';
import { MediaRepository } from '../src/main/db/repositories/media-repo';
import { PlayerRepository } from '../src/main/db/repositories/player-repo';
import { QuizRepository } from '../src/main/db/repositories/quiz-repo';
import { exportQuizToSqz, importQuizFromSqz } from '../src/main/sqz/sqz-archive';

const tempDirs: string[] = [];

function makeTempWorkspace(): string {
  const dir = mkdtempSync(join(tmpdir(), 'samils-quiz-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d && existsSync(d)) {
      rmSync(d, { recursive: true, force: true });
    }
  }
});

describe('SQLite Repositories, Media Vault & .sqz Sharing', () => {
  it('seeds all 4 game modes, persists players, and records match history', () => {
    const dir = makeTempWorkspace();
    const db = openAppDatabase(join(dir, 'library.db'), join(dir, 'media'));
    const mediaRepo = new MediaRepository(db);
    const quizRepo = new QuizRepository(db, mediaRepo);
    const playerRepo = new PlayerRepository(db);

    const defaults = playerRepo.ensureDefaultPlayers();
    expect(defaults).toHaveLength(4);

    const seeded = quizRepo.seedSampleQuizzes();
    expect(seeded).toHaveLength(4);
    expect(seeded.map((q) => q.gameMode).sort()).toEqual([
      'jeopardy',
      'scale',
      'top_100',
      'weakest_link'
    ]);

    const history = playerRepo.recordMatch({
      quizId: seeded[0].id,
      quizTitle: seeded[0].title,
      gameMode: seeded[0].gameMode,
      players: [
        {
          id: 'p1',
          name: 'Samil',
          avatar: '🦊',
          color: '#38bdf8',
          score: 900,
          lives: 1,
          maxLives: 1,
          eliminated: false
        },
        {
          id: 'p2',
          name: 'Alex',
          avatar: '🐼',
          color: '#f472b6',
          score: 500,
          lives: 1,
          maxLives: 1,
          eliminated: false
        }
      ]
    });

    expect(history.winnerName).toBe('Samil');
    expect(playerRepo.listMatchHistory()).toHaveLength(1);

    db.close();
  });

  it('deduplicates media by SHA-256 and garbage-collects orphaned media on quiz deletion', async () => {
    const dir = makeTempWorkspace();
    const db = openAppDatabase(join(dir, 'library.db'), join(dir, 'media'));
    const mediaRepo = new MediaRepository(db);
    const quizRepo = new QuizRepository(db, mediaRepo);

    const imgSource = join(dir, 'sample.png');
    writeFileSync(imgSource, Buffer.from('fake-png-binary-content-12345'));

    const asset1 = await mediaRepo.importFileFromDisk(imgSource);
    const asset2 = await mediaRepo.importFileFromDisk(imgSource);
    expect(asset1.id).toBe(asset2.id);

    const saved = quizRepo.saveQuiz({
      title: 'Bilder-Quiz',
      description: 'Test',
      author: 'Samil',
      coverMediaId: asset1.id,
      config: {
        mode: 'weakest_link',
        settings: {
          defaultLives: 3,
          roundDurationSeconds: 60,
          shuffleQuestions: false,
          questionsPerRoundPerPlayer: 3
        },
        questions: [
          {
            id: 'q1',
            promptText: 'Was zeigt das Bild?',
            promptMediaId: asset1.id,
            answerText: 'Ein Testbild'
          }
        ],
        tieBreakers: []
      }
    });

    expect(existsSync(mediaRepo.resolveVaultFilePath(asset1.fileName))).toBe(true);

    quizRepo.deleteQuiz(saved.id);
    expect(mediaRepo.getById(asset1.id)).toBeNull();
    expect(existsSync(mediaRepo.resolveVaultFilePath(asset1.fileName))).toBe(false);

    db.close();
  });

  it('exports a multimedia quiz (image + audio + video) to .sqz and imports losslessly into a fresh database', async () => {
    const sourceWorkspace = makeTempWorkspace();
    const targetWorkspace = makeTempWorkspace();

    const dbA = openAppDatabase(
      join(sourceWorkspace, 'a.db'),
      join(sourceWorkspace, 'mediaA')
    );
    const mediaA = new MediaRepository(dbA);
    const quizA = new QuizRepository(dbA, mediaA);

    const rawImg = join(sourceWorkspace, 'clue.png');
    const rawAud = join(sourceWorkspace, 'theme.mp3');
    const rawVid = join(sourceWorkspace, 'clip.mp4');
    writeFileSync(rawImg, Buffer.from('PNG_BYTES_PAYLOAD_ABC'));
    writeFileSync(rawAud, Buffer.from('MP3_AUDIO_STREAM_XYZ'));
    writeFileSync(rawVid, Buffer.alloc(64 * 1024, 7)); // 64 KB mock video

    const imgAsset = await mediaA.importFileFromDisk(rawImg);
    const audAsset = await mediaA.importFileFromDisk(rawAud);
    const vidAsset = await mediaA.importFileFromDisk(rawVid);

    const created = quizA.saveQuiz({
      title: 'Multimedia Jeopardy Paket',
      description: 'Mit Bild, Audio & Video',
      author: 'Samil',
      coverMediaId: imgAsset.id,
      config: {
        mode: 'jeopardy',
        settings: { deductOnWrong: true, timerSeconds: 25 },
        boards: [
          {
            id: 'board-1',
            title: '1. Board (Standard)',
            isDoublePoints: false,
            categories: [
              {
                id: 'cat-1',
                name: 'Multimedia',
                clues: [
                  {
                    id: 'c-1',
                    points: 100,
                    promptText: 'Höre genau hin!',
                    promptMediaId: audAsset.id,
                    answerText: 'Titelmelodie'
                  },
                  {
                    id: 'c-2',
                    points: 200,
                    promptText: 'Welche Szene ist das?',
                    promptMediaId: vidAsset.id,
                    answerText: 'Filmszene',
                    answerMediaId: imgAsset.id
                  }
                ]
              }
            ]
          }
        ]
      }
    });

    const sqzPath = join(sourceWorkspace, 'exported-pack.sqz');
    await exportQuizToSqz(created.id, sqzPath, quizA, mediaA, '1.0.0');
    expect(existsSync(sqzPath)).toBe(true);

    // Import into completely isolated target DB & media vault (simulating a friend's PC)
    const targetMediaDir = join(targetWorkspace, 'mediaB');
    const dbB = openAppDatabase(join(targetWorkspace, 'b.db'), targetMediaDir);
    const mediaB = new MediaRepository(dbB);
    const quizB = new QuizRepository(dbB, mediaB);

    const imported = await importQuizFromSqz(
      sqzPath,
      quizB,
      mediaB,
      targetMediaDir
    );

    expect(imported.title).toBe('Multimedia Jeopardy Paket');
    expect(imported.gameMode).toBe('jeopardy');
    expect(Object.keys(imported.mediaMap)).toHaveLength(3);
    expect(existsSync(join(targetMediaDir, imgAsset.fileName))).toBe(true);
    expect(existsSync(join(targetMediaDir, audAsset.fileName))).toBe(true);
    expect(existsSync(join(targetMediaDir, vidAsset.fileName))).toBe(true);

    dbA.close();
    dbB.close();
  });

  it('migrates a v1 database cleanly preserving existing rows and supports saving + .sqz roundtrip for top_100 quizzes', async () => {
    const dir = makeTempWorkspace();
    const dbPath = join(dir, 'legacy-v1.db');
    const mediaDir = join(dir, 'media');

    // Create raw v1 schema without top_100 in CHECK constraint + pre-existing rows
    const legacyDb = new DatabaseSync(dbPath);
    legacyDb.exec(`
      CREATE TABLE schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
      INSERT INTO schema_migrations (version, name, applied_at) VALUES (1, 'initial_schema', '2026-01-01T00:00:00Z');
      CREATE TABLE media_assets (
        id TEXT PRIMARY KEY,
        file_name TEXT NOT NULL,
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        media_type TEXT NOT NULL CHECK (media_type IN ('image', 'audio', 'video')),
        byte_size INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE quizzes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        author TEXT NOT NULL DEFAULT '',
        game_mode TEXT NOT NULL CHECK (game_mode IN ('jeopardy', 'scale', 'weakest_link')),
        cover_media_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
        config_json TEXT NOT NULL,
        question_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE quiz_media_links (
        quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
        media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
        PRIMARY KEY (quiz_id, media_id)
      );
      CREATE TABLE match_history (
        id TEXT PRIMARY KEY,
        quiz_id TEXT REFERENCES quizzes(id) ON DELETE SET NULL,
        quiz_title TEXT NOT NULL,
        game_mode TEXT NOT NULL,
        winner_name TEXT,
        results_json TEXT NOT NULL,
        played_at TEXT NOT NULL
      );
      CREATE TABLE saved_players (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        avatar TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      INSERT INTO quizzes (id, title, description, author, game_mode, cover_media_id, config_json, question_count, created_at, updated_at)
      VALUES ('old-scale', 'Legacy Scale', '', 'Samil', 'scale', NULL, '{"mode":"scale","settings":{"defaultLives":3,"showPlacedValues":true,"turnTimerSeconds":30,"randomizeCrowdOrder":true},"rounds":[]}', 0, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
      INSERT INTO match_history (id, quiz_id, quiz_title, game_mode, winner_name, results_json, played_at)
      VALUES ('old-match', 'old-scale', 'Legacy Scale', 'scale', 'Samil', '[]', '2026-01-01T00:00:00Z');
    `);
    legacyDb.close();

    // Opening with app DB triggers v2 migration without losing old rows
    const appDb = openAppDatabase(dbPath, mediaDir);
    const mediaRepo = new MediaRepository(appDb);
    const quizRepo = new QuizRepository(appDb, mediaRepo);
    const playerRepo = new PlayerRepository(appDb);

    expect(quizRepo.getQuizById('old-scale')?.title).toBe('Legacy Scale');
    expect(playerRepo.listMatchHistory()[0]?.quizId).toBe('old-scale');

    const savedTop100 = quizRepo.saveQuiz({
      title: 'Top 100 Testpaket',
      description: 'Export Test',
      author: 'Samil',
      config: {
        mode: 'top_100',
        settings: { guessesPerPlayer: 10, showWrongGuessesByDefault: true },
        lists: [
          {
            id: 'list-1',
            title: 'Testliste',
            reversePoints: true,
            items: [
              { id: 'e1', rank: 1, label: 'Erster' },
              { id: 'e2', rank: 2, label: 'Zweiter', detail: 'Info' }
            ]
          }
        ]
      }
    });

    expect(savedTop100.gameMode).toBe('top_100');
    expect(savedTop100.questionCount).toBe(1);

    const sqzPath = join(dir, 'top100-pack.sqz');
    await exportQuizToSqz(savedTop100.id, sqzPath, quizRepo, mediaRepo, '1.0.1');

    const freshDir = makeTempWorkspace();
    const freshDb = openAppDatabase(join(freshDir, 'fresh.db'), join(freshDir, 'media'));
    const freshMedia = new MediaRepository(freshDb);
    const freshQuizRepo = new QuizRepository(freshDb, freshMedia);

    const reimported = await importQuizFromSqz(
      sqzPath,
      freshQuizRepo,
      freshMedia,
      join(freshDir, 'media')
    );
    expect(reimported.gameMode).toBe('top_100');
    expect(reimported.config.mode).toBe('top_100');
    if (reimported.config.mode === 'top_100') {
      expect(reimported.config.lists[0].reversePoints).toBe(true);
      expect(reimported.config.lists[0].items).toHaveLength(2);
    }

    appDb.close();
    freshDb.close();
  });
});

