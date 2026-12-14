import { z } from 'zod';

export const GameModeSchema = z.enum([
  'jeopardy',
  'scale',
  'weakest_link',
  'top_100'
]);
export type GameMode = z.infer<typeof GameModeSchema>;

export const MediaTypeSchema = z.enum(['image', 'audio', 'video']);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const MediaAssetRefSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1),
  originalName: z.string().min(1),
  mimeType: z.string().min(1),
  mediaType: MediaTypeSchema,
  byteSize: z.number().int().nonnegative(),
  createdAt: z.string().optional()
});
export type MediaAssetRef = z.infer<typeof MediaAssetRefSchema>;

export function getMediaAssetUrl(fileName: string): string {
  return `media://asset/${encodeURIComponent(fileName)}`;
}

// ---------------------------------------------------------------------------
// 1. Jeopardy
// ---------------------------------------------------------------------------
export const JeopardyClueSchema = z.object({
  id: z.string().min(1),
  points: z.number().int(),
  promptText: z.string(),
  promptMediaId: z.string().nullable().optional(),
  promptMedia2Id: z.string().nullable().optional(),
  answerText: z.string(),
  answerMediaId: z.string().nullable().optional(),
  moderatorNotes: z.string().optional()
});
export type JeopardyClue = z.infer<typeof JeopardyClueSchema>;

export const JeopardyCategorySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  clues: z.array(JeopardyClueSchema)
});
export type JeopardyCategory = z.infer<typeof JeopardyCategorySchema>;

export const JeopardyBoardSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  isDoublePoints: z.boolean().default(false),
  categories: z.array(JeopardyCategorySchema)
});
export type JeopardyBoard = z.infer<typeof JeopardyBoardSchema>;

export const JeopardyQuizDataSchema = z.object({
  mode: z.literal('jeopardy'),
  settings: z.object({
    deductOnWrong: z.boolean().default(true),
    timerSeconds: z.number().int().positive().nullable().default(null)
  }),
  boards: z.array(JeopardyBoardSchema).min(1)
});
export type JeopardyQuizData = z.infer<typeof JeopardyQuizDataSchema>;

// ---------------------------------------------------------------------------
// 2. Höher oder Tiefer — Einordnen (Scale)
// ---------------------------------------------------------------------------
export const ScaleItemSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  numericValue: z.number(),
  displayValue: z.string().optional(),
  mediaId: z.string().nullable().optional(),
  isStartingAnchor: z.boolean().optional()
});
export type ScaleItem = z.infer<typeof ScaleItemSchema>;

export const ScaleRoundSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  topLabel: z.string(),
  bottomLabel: z.string(),
  unit: z.string().optional(),
  items: z.array(ScaleItemSchema)
});
export type ScaleRound = z.infer<typeof ScaleRoundSchema>;

export const ScaleQuizDataSchema = z.object({
  mode: z.literal('scale'),
  settings: z
    .object({
      defaultLives: z.number().int().min(1).max(10).default(3),
      showPlacedValues: z.boolean().default(true),
      turnTimerSeconds: z.number().int().positive().nullable().default(30),
      randomizeCrowdOrder: z.boolean().default(true)
    })
    .default({
      defaultLives: 3,
      showPlacedValues: true,
      turnTimerSeconds: 30,
      randomizeCrowdOrder: true
    }),
  rounds: z.array(ScaleRoundSchema)
});
export type ScaleQuizData = z.infer<typeof ScaleQuizDataSchema>;

// ---------------------------------------------------------------------------
// 3. Der Dümmste fliegt (Weakest Link)
// ---------------------------------------------------------------------------
export const WeakestLinkQuestionSchema = z.object({
  id: z.string().min(1),
  promptText: z.string(),
  promptMediaId: z.string().nullable().optional(),
  answerText: z.string(),
  answerMediaId: z.string().nullable().optional(),
  category: z.string().optional(),
  moderatorNotes: z.string().optional()
});
export type WeakestLinkQuestion = z.infer<typeof WeakestLinkQuestionSchema>;

export const WeakestLinkTieBreakerSchema = z.object({
  id: z.string().min(1),
  promptText: z.string(),
  correctNumericValue: z.number(),
  unit: z.string().optional().default(''),
  explanation: z.string().optional()
});
export type WeakestLinkTieBreaker = z.infer<typeof WeakestLinkTieBreakerSchema>;

export const BUILTIN_TIE_BREAKER_QUESTIONS: WeakestLinkTieBreaker[] = [
  {
    id: 'tb-1',
    promptText: 'Wie viele Meter ist der Eiffelturm in Paris hoch (inklusive Antennenspitze)?',
    correctNumericValue: 330,
    unit: 'Meter'
  },
  {
    id: 'tb-2',
    promptText: 'In welchem Jahr sank die Titanic bei ihrer Jungfernfahrt?',
    correctNumericValue: 1912,
    unit: 'Jahr'
  },
  {
    id: 'tb-3',
    promptText: 'Wie viele Tasten hat ein klassischer Standard-Konzertflügel?',
    correctNumericValue: 88,
    unit: 'Tasten'
  },
  {
    id: 'tb-4',
    promptText: 'Wie viele Zähne hat ein erwachsener Mensch normalerweise (inklusive Weisheitszähne)?',
    correctNumericValue: 32,
    unit: 'Zähne'
  },
  {
    id: 'tb-5',
    promptText: 'Wie viele Meter misst eine reguläre Marathon-Distanz genau?',
    correctNumericValue: 42195,
    unit: 'Meter'
  },
  {
    id: 'tb-6',
    promptText: 'Wie viele Knochen hat das Skelett eines erwachsenen Menschen durchschnittlich?',
    correctNumericValue: 206,
    unit: 'Knochen'
  },
  {
    id: 'tb-7',
    promptText: 'Wie viele Länder sind derzeit Mitglied der Europäischen Union (EU)?',
    correctNumericValue: 27,
    unit: 'Länder'
  },
  {
    id: 'tb-8',
    promptText: 'In welchem Jahr landete Apollo 11 erstmals auf dem Mond?',
    correctNumericValue: 1969,
    unit: 'Jahr'
  },
  {
    id: 'tb-9',
    promptText: 'Wie viele Stockwerke hat das höchste Gebäude der Welt, der Burj Khalifa in Dubai?',
    correctNumericValue: 163,
    unit: 'Stockwerke'
  },
  {
    id: 'tb-10',
    promptText: 'Wie viele Felder hat ein Standard-Schachbrett insgesamt?',
    correctNumericValue: 64,
    unit: 'Felder'
  },
  {
    id: 'tb-11',
    promptText: 'Bei wie vielen Grad Fahrenheit kocht reines Wasser auf Meereshöhe?',
    correctNumericValue: 212,
    unit: '°F'
  },
  {
    id: 'tb-12',
    promptText: 'Wie viele Streifen hat die Nationalflagge der USA (Stars and Stripes)?',
    correctNumericValue: 13,
    unit: 'Streifen'
  }
];

export const BUILTIN_FINAL_QUESTIONS: WeakestLinkQuestion[] = [
  {
    id: 'final-q-1',
    category: 'Allgemeinwissen',
    promptText: 'Wie viele Planeten hat unser Sonnensystem?',
    answerText: '8 Planeten'
  },
  {
    id: 'final-q-2',
    category: 'Sport',
    promptText: 'Aus wie vielen Spielern besteht ein reguläres Basketball-Team auf dem Feld?',
    answerText: '5 Spieler'
  },
  {
    id: 'final-q-3',
    category: 'Chemie',
    promptText: 'Welches chemische Element hat das Elementsymbol „Au“?',
    answerText: 'Gold'
  },
  {
    id: 'final-q-4',
    category: 'Geografie',
    promptText: 'In welchem Land befinden sich die berühmten Pyramiden von Gizeh?',
    answerText: 'Ägypten'
  },
  {
    id: 'final-q-5',
    category: 'Mathematik',
    promptText: 'Wie viele Nullen hat die Zahl eine Milliarde?',
    answerText: '9 Nullen (1.000.000.000)'
  }
];

export const WeakestLinkQuizDataSchema = z.object({
  mode: z.literal('weakest_link'),
  settings: z.object({
    defaultLives: z.number().int().min(1).max(10).default(3),
    roundDurationSeconds: z.number().int().positive().nullable().default(120),
    shuffleQuestions: z.boolean().default(false),
    questionsPerRoundPerPlayer: z.number().int().min(1).max(20).default(3)
  }),
  questions: z.array(WeakestLinkQuestionSchema),
  tieBreakers: z.array(WeakestLinkTieBreakerSchema).default([]).optional(),
  finalQuestions: z.array(WeakestLinkQuestionSchema).default([]).optional()
});
export type WeakestLinkQuizData = z.infer<typeof WeakestLinkQuizDataSchema>;

// ---------------------------------------------------------------------------
// 4. Top 100
// ---------------------------------------------------------------------------
export const Top100EntrySchema = z.object({
  id: z.string().min(1),
  rank: z.number().int().min(1).max(100),
  label: z.string(),
  detail: z.string().optional(),
  aliases: z.array(z.string()).optional()
});
export type Top100Entry = z.infer<typeof Top100EntrySchema>;

export const Top100ListSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  subtitle: z.string().optional(),
  reversePoints: z.boolean().default(false),
  items: z.array(Top100EntrySchema).max(100)
});
export type Top100List = z.infer<typeof Top100ListSchema>;

export const Top100QuizDataSchema = z.object({
  mode: z.literal('top_100'),
  settings: z
    .object({
      guessesPerPlayer: z.number().int().min(1).max(100).default(10),
      showWrongGuessesByDefault: z.boolean().default(true)
    })
    .default({
      guessesPerPlayer: 10,
      showWrongGuessesByDefault: true
    }),
  lists: z.array(Top100ListSchema).min(1)
});
export type Top100QuizData = z.infer<typeof Top100QuizDataSchema>;

// ---------------------------------------------------------------------------
// Polymorphic Quiz Config & Document
// ---------------------------------------------------------------------------
export function migrateLegacyJeopardyConfig(raw: unknown): unknown {
  if (
    raw &&
    typeof raw === 'object' &&
    'mode' in raw &&
    (raw as { mode?: unknown }).mode === 'jeopardy' &&
    !('boards' in raw) &&
    'categories' in raw &&
    Array.isArray((raw as { categories?: unknown }).categories)
  ) {
    const legacy = raw as {
      settings?: unknown;
      categories: JeopardyCategory[];
    };
    return {
      mode: 'jeopardy',
      settings: legacy.settings ?? { deductOnWrong: true, timerSeconds: null },
      boards: [
        {
          id: 'board-1',
          title: '1. Board (Standard)',
          isDoublePoints: false,
          categories: legacy.categories
        }
      ]
    };
  }
  return raw;
}

export const QuizConfigSchema = z.discriminatedUnion('mode', [
  JeopardyQuizDataSchema,
  ScaleQuizDataSchema,
  WeakestLinkQuizDataSchema,
  Top100QuizDataSchema
]);
export type QuizConfig = z.infer<typeof QuizConfigSchema>;

export const UpsertQuizInputSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1, 'Titel darf nicht leer sein'),
  description: z.string().default(''),
  author: z.string().default(''),
  coverMediaId: z.string().nullable().optional(),
  config: QuizConfigSchema
});
export type UpsertQuizInput = z.infer<typeof UpsertQuizInputSchema>;

export interface QuizCompletenessReport {
  isComplete: boolean;
  missingFieldsCount: number;
  issues: string[];
}

export interface QuizSummary {
  id: string;
  title: string;
  description: string;
  author: string;
  gameMode: GameMode;
  coverMedia: MediaAssetRef | null;
  questionCount: number;
  isComplete: boolean;
  missingFieldsCount: number;
  missingFieldIssues: string[];
  createdAt: string;
  updatedAt: string;
}

export interface QuizDocument extends QuizSummary {
  coverMediaId: string | null;
  config: QuizConfig;
  mediaMap: Record<string, MediaAssetRef>;
}

// ---------------------------------------------------------------------------
// Players & Match History
// ---------------------------------------------------------------------------
export const SavedPlayerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  color: z.string().min(1),
  avatar: z.string().min(1),
  createdAt: z.string()
});
export type SavedPlayer = z.infer<typeof SavedPlayerSchema>;

export const UpsertPlayerInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  color: z.string().min(1),
  avatar: z.string().min(1)
});
export type UpsertPlayerInput = z.infer<typeof UpsertPlayerInputSchema>;

export interface MatchPlayerResult {
  name: string;
  avatar: string;
  color: string;
  score: number;
  lives: number;
  eliminated: boolean;
  rank: number;
}

export interface MatchHistoryRecord {
  id: string;
  quizId: string | null;
  quizTitle: string;
  gameMode: GameMode;
  winnerName: string | null;
  results: MatchPlayerResult[];
  playedAt: string;
}

// ---------------------------------------------------------------------------
// .sqz Shareable Quiz Package Schemas
// ---------------------------------------------------------------------------
export const SqzManifestSchema = z.object({
  format: z.literal('samils-quiz-pack'),
  schemaVersion: z.literal(1),
  appVersion: z.string(),
  exportedAt: z.string(),
  gameMode: GameModeSchema,
  title: z.string()
});
export type SqzManifest = z.infer<typeof SqzManifestSchema>;

export const SqzQuizPayloadSchema = z.object({
  title: z.string().min(1),
  description: z.string().default(''),
  author: z.string().default(''),
  coverMediaId: z.string().nullable().optional(),
  config: QuizConfigSchema,
  assets: z.array(MediaAssetRefSchema)
});
export type SqzQuizPayload = z.infer<typeof SqzQuizPayloadSchema>;

// ---------------------------------------------------------------------------
// Helpers for Media Extraction & Item Counting
// ---------------------------------------------------------------------------
export function extractQuizMediaIds(
  config: QuizConfig,
  coverMediaId?: string | null
): string[] {
  const ids = new Set<string>();
  if (coverMediaId) ids.add(coverMediaId);

  if (config.mode === 'jeopardy') {
    for (const board of config.boards) {
      for (const cat of board.categories) {
        for (const clue of cat.clues) {
          if (clue.promptMediaId) ids.add(clue.promptMediaId);
          if (clue.promptMedia2Id) ids.add(clue.promptMedia2Id);
          if (clue.answerMediaId) ids.add(clue.answerMediaId);
        }
      }
    }
  } else if (config.mode === 'scale') {
    for (const round of config.rounds) {
      for (const item of round.items) {
        if (item.mediaId) ids.add(item.mediaId);
      }
    }
  } else if (config.mode === 'weakest_link') {
    for (const q of config.questions) {
      if (q.promptMediaId) ids.add(q.promptMediaId);
      if (q.answerMediaId) ids.add(q.answerMediaId);
    }
  }

  return Array.from(ids);
}

export function countQuizQuestions(config: QuizConfig): number {
  if (config.mode === 'jeopardy') {
    return config.boards.reduce(
      (boardAcc, b) =>
        boardAcc + b.categories.reduce((catAcc, c) => catAcc + c.clues.length, 0),
      0
    );
  }
  if (config.mode === 'scale') {
    return config.rounds.reduce((acc, r) => acc + r.items.length, 0);
  }
  if (config.mode === 'top_100') {
    return config.lists.length;
  }
  return config.questions.length;
}

export function formatScaleValue(item: ScaleItem, unit?: string): string {
  if (item.displayValue && item.displayValue.trim().length > 0) {
    return item.displayValue.trim();
  }
  const formatted = new Intl.NumberFormat('de-DE').format(item.numericValue);
  return unit && unit.trim().length > 0 ? `${formatted} ${unit.trim()}` : formatted;
}

export const GAME_MODE_LABELS: Record<GameMode, string> = {
  jeopardy: 'Jeopardy',
  scale: 'Höher oder Tiefer (Einordnen)',
  weakest_link: 'Der Dümmste fliegt',
  top_100: 'Top 100'
};

export function analyzeQuizCompleteness(
  config: QuizConfig
): QuizCompletenessReport {
  const issues: string[] = [];
  let missingFieldsCount = 0;

  if (config.mode === 'jeopardy') {
    let missingBoards = 0;
    let emptyBoards = 0;
    let missingCategories = 0;
    let missingPrompts = 0;
    let missingAnswers = 0;

    for (const board of config.boards) {
      if (!board.title.trim()) missingBoards += 1;
      if (board.categories.length === 0) emptyBoards += 1;
      for (const cat of board.categories) {
        if (!cat.name.trim()) missingCategories += 1;
        for (const cl of cat.clues) {
          if (!cl.promptText.trim() && !cl.promptMediaId && !cl.promptMedia2Id) {
            missingPrompts += 1;
          }
          if (!cl.answerText.trim() && !cl.answerMediaId) missingAnswers += 1;
        }
      }
    }

    missingFieldsCount =
      missingBoards +
      emptyBoards +
      missingCategories +
      missingPrompts +
      missingAnswers;
    if (missingBoards > 0) {
      issues.push(
        missingBoards === 1
          ? '1 Board ohne Titel'
          : `${missingBoards} Boards ohne Titel`
      );
    }
    if (emptyBoards > 0) {
      issues.push(
        emptyBoards === 1
          ? '1 Board ohne Kategorien'
          : `${emptyBoards} Boards ohne Kategorien`
      );
    }
    if (missingCategories > 0) {
      issues.push(
        missingCategories === 1
          ? '1 Kategorie ohne Namen'
          : `${missingCategories} Kategorien ohne Namen`
      );
    }
    if (missingPrompts > 0) {
      issues.push(
        missingPrompts === 1
          ? '1 Hinweis fehlt'
          : `${missingPrompts} Hinweise fehlen`
      );
    }
    if (missingAnswers > 0) {
      issues.push(
        missingAnswers === 1
          ? '1 Antwort fehlt'
          : `${missingAnswers} Antworten fehlen`
      );
    }
  } else if (config.mode === 'scale') {
    if (config.rounds.length === 0) {
      missingFieldsCount = 1;
      issues.push('Keine Skala angelegt');
    } else {
      let roundsMissingLabels = 0;
      let roundsMissingFields = 0;
      let tooFewItemsRounds = 0;
      let emptyItemLabels = 0;
      let invalidValues = 0;

      for (const r of config.rounds) {
        const labelGaps =
          (r.title.trim() ? 0 : 1) +
          (r.topLabel.trim() ? 0 : 1) +
          (r.bottomLabel.trim() ? 0 : 1);
        if (labelGaps > 0) {
          roundsMissingLabels += 1;
          roundsMissingFields += labelGaps;
        }
        if (r.items.length < 2) tooFewItemsRounds += 1;
        for (const it of r.items) {
          if (!it.label.trim()) emptyItemLabels += 1;
          if (!Number.isFinite(it.numericValue)) invalidValues += 1;
        }
      }

      missingFieldsCount =
        roundsMissingFields + tooFewItemsRounds + emptyItemLabels + invalidValues;

      if (roundsMissingLabels > 0) {
        issues.push(
          roundsMissingLabels === 1
            ? '1 Skala mit unvollständiger Beschriftung'
            : `${roundsMissingLabels} Skalen mit unvollständiger Beschriftung`
        );
      }
      if (tooFewItemsRounds > 0) {
        issues.push(
          tooFewItemsRounds === 1
            ? '1 Skala mit weniger als 2 Optionen'
            : `${tooFewItemsRounds} Skalen mit weniger als 2 Optionen`
        );
      }
      if (emptyItemLabels > 0) {
        issues.push(
          emptyItemLabels === 1
            ? '1 Option ohne Namen'
            : `${emptyItemLabels} Optionen ohne Namen`
        );
      }
      if (invalidValues > 0) {
        issues.push(
          invalidValues === 1
            ? '1 Option ohne gültigen Zahlenwert'
            : `${invalidValues} Optionen ohne gültigen Zahlenwert`
        );
      }
    }
  } else if (config.mode === 'weakest_link') {
    if (config.questions.length === 0) {
      missingFieldsCount += 1;
      issues.push('Keine Fragen angelegt');
    }

    let missingPrompts = 0;
    let missingAnswers = 0;
    for (const q of config.questions) {
      if (!q.promptText.trim() && !q.promptMediaId) missingPrompts += 1;
      if (!q.answerText.trim() && !q.answerMediaId) missingAnswers += 1;
    }

    let incompleteFinals = 0;
    for (const fq of config.finalQuestions ?? []) {
      if (
        (!fq.promptText.trim() && !fq.promptMediaId) ||
        (!fq.answerText.trim() && !fq.answerMediaId)
      ) {
        incompleteFinals += 1;
      }
    }

    let incompleteTBs = 0;
    for (const tb of config.tieBreakers ?? []) {
      if (!tb.promptText.trim() || !Number.isFinite(tb.correctNumericValue)) {
        incompleteTBs += 1;
      }
    }

    missingFieldsCount +=
      missingPrompts + missingAnswers + incompleteFinals + incompleteTBs;

    if (missingPrompts > 0) {
      issues.push(
        missingPrompts === 1
          ? '1 Frage ohne Fragetext'
          : `${missingPrompts} Fragen ohne Fragetext`
      );
    }
    if (missingAnswers > 0) {
      issues.push(
        missingAnswers === 1
          ? '1 Frage ohne Antwort'
          : `${missingAnswers} Fragen ohne Antwort`
      );
    }
    if (incompleteFinals > 0) {
      issues.push(
        incompleteFinals === 1
          ? '1 Final-Frage unvollständig'
          : `${incompleteFinals} Final-Fragen unvollständig`
      );
    }
    if (incompleteTBs > 0) {
      issues.push(
        incompleteTBs === 1
          ? '1 Schätzfrage unvollständig'
          : `${incompleteTBs} Schätzfragen unvollständig`
      );
    }
  } else if (config.mode === 'top_100') {
    if (config.lists.length === 0) {
      missingFieldsCount = 1;
      issues.push('Keine Top-100-Liste angelegt');
    } else {
      let missingListTitles = 0;
      let emptyLists = 0;
      let emptyEntries = 0;

      for (const lst of config.lists) {
        if (!lst.title.trim()) missingListTitles += 1;
        if (lst.items.length === 0) emptyLists += 1;
        for (const it of lst.items) {
          if (!it.label.trim()) emptyEntries += 1;
        }
      }

      missingFieldsCount = missingListTitles + emptyLists + emptyEntries;

      if (missingListTitles > 0) {
        issues.push(
          missingListTitles === 1
            ? '1 Liste ohne Titel'
            : `${missingListTitles} Listen ohne Titel`
        );
      }
      if (emptyLists > 0) {
        issues.push(
          emptyLists === 1
            ? '1 Liste ohne Einträge'
            : `${emptyLists} Listen ohne Einträge`
        );
      }
      if (emptyEntries > 0) {
        issues.push(
          emptyEntries === 1
            ? '1 Eintrag noch leer'
            : `${emptyEntries} Einträge noch leer`
        );
      }
    }
  }

  return {
    isComplete: missingFieldsCount === 0,
    missingFieldsCount,
    issues
  };
}

