import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openAppDatabase } from '../src/main/db/database';
import { MediaRepository } from '../src/main/db/repositories/media-repo';
import { QuizRepository } from '../src/main/db/repositories/quiz-repo';
import { exportQuizToSqz, importQuizFromSqz } from '../src/main/sqz/sqz-archive';
import { createJeopardySession } from '../src/renderer/src/engine/jeopardy-engine';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import { createScaleSession } from '../src/renderer/src/engine/scale-engine';
import { createTop100Session } from '../src/renderer/src/engine/top100-engine';
import { createWeakestLinkSession } from '../src/renderer/src/engine/weakest-link-engine';
import {
  analyzeQuizCompleteness,
  type JeopardyQuizData,
  type ScaleQuizData,
  type Top100QuizData,
  type WeakestLinkQuizData
} from '../src/shared/schema';

const tempDirs: string[] = [];

function makeTempWorkspace(): string {
  const dir = mkdtempSync(join(tmpdir(), 'samils-draft-test-'));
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

const testRoster = [
  { id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' },
  { id: 'p2', name: 'Ben', color: '#f472b6', avatar: '🐼' }
];

describe('Incomplete / Draft Quiz Saving, Flagging & Play-Testing', () => {
  it('analyzes completeness accurately across all 4 game modes', () => {
    const draftJeopardy: JeopardyQuizData = {
      mode: 'jeopardy',
      settings: { deductOnWrong: true, timerSeconds: null },
      boards: [
        {
          id: 'b1',
          title: 'Board 1',
          isDoublePoints: false,
          categories: [
            {
              id: 'c1',
              name: '',
              clues: [
                { id: 'cl1', points: 100, promptText: '', answerText: '' },
                { id: 'cl2', points: 200, promptText: 'Frage', answerText: '' }
              ]
            }
          ]
        }
      ]
    };
    const jReport = analyzeQuizCompleteness(draftJeopardy);
    expect(jReport.isComplete).toBe(false);
    expect(jReport.missingFieldsCount).toBe(4); // 1 cat name + 1 prompt + 2 answers
    expect(jReport.issues.length).toBeGreaterThan(0);

    const draftScale: ScaleQuizData = {
      mode: 'scale',
      settings: {
        defaultLives: 3,
        showPlacedValues: true,
        turnTimerSeconds: 30,
        randomizeCrowdOrder: true
      },
      rounds: [
        {
          id: 'r1',
          title: 'Skala 1',
          topLabel: '',
          bottomLabel: 'Tief',
          items: [{ id: 'i1', label: '', numericValue: 10 }]
        }
      ]
    };
    const sReport = analyzeQuizCompleteness(draftScale);
    expect(sReport.isComplete).toBe(false);
    expect(sReport.missingFieldsCount).toBe(3); // 1 label gap + <2 items + 1 empty item label

    const draftWeakest: WeakestLinkQuizData = {
      mode: 'weakest_link',
      settings: {
        defaultLives: 3,
        roundDurationSeconds: 90,
        shuffleQuestions: false,
        questionsPerRoundPerPlayer: 3
      },
      questions: [
        { id: 'q1', promptText: 'Wer?', answerText: '' },
        { id: 'q2', promptText: '', answerText: '' }
      ],
      finalQuestions: [{ id: 'fq1', promptText: 'Finale', answerText: '' }]
    };
    const wReport = analyzeQuizCompleteness(draftWeakest);
    expect(wReport.isComplete).toBe(false);
    expect(wReport.missingFieldsCount).toBe(4); // 1 prompt + 2 answers + 1 final

    const draftTop100: Top100QuizData = {
      mode: 'top_100',
      settings: { guessesPerPlayer: 10, showWrongGuessesByDefault: true },
      lists: [
        {
          id: 'l1',
          title: '',
          reversePoints: false,
          items: [
            { id: 'e1', rank: 1, label: 'Erster' },
            { id: 'e2', rank: 2, label: '' }
          ]
        }
      ]
    };
    const tReport = analyzeQuizCompleteness(draftTop100);
    expect(tReport.isComplete).toBe(false);
    expect(tReport.missingFieldsCount).toBe(2); // 1 list title + 1 empty entry
  });

  it('persists draft quizzes in SQLite & .sqz, flags them in list/get, and clears flag when completed', async () => {
    const dir = makeTempWorkspace();
    const db = openAppDatabase(join(dir, 'drafts.db'), join(dir, 'media'));
    const mediaRepo = new MediaRepository(db);
    const quizRepo = new QuizRepository(db, mediaRepo);

    const draftSaved = quizRepo.saveQuiz({
      title: 'Halbfertiges Jeopardy',
      description: 'WIP',
      author: 'Samil',
      config: {
        mode: 'jeopardy',
        settings: { deductOnWrong: true, timerSeconds: null },
        boards: [
          {
            id: 'b1',
            title: 'Board 1',
            isDoublePoints: false,
            categories: [
              {
                id: 'c1',
                name: 'Allgemein',
                clues: [
                  { id: 'cl1', points: 100, promptText: '', answerText: '' }
                ]
              }
            ]
          }
        ]
      }
    });

    expect(draftSaved.isComplete).toBe(false);
    expect(draftSaved.missingFieldsCount).toBe(2);

    const summaryList = quizRepo.listQuizzes();
    expect(summaryList).toHaveLength(1);
    expect(summaryList[0].isComplete).toBe(false);
    expect(summaryList[0].missingFieldsCount).toBe(2);

    // .sqz roundtrip preserves draft flag cleanly
    const sqzPath = join(dir, 'draft.sqz');
    await exportQuizToSqz(draftSaved.id, sqzPath, quizRepo, mediaRepo, '2.0.0');

    const freshDir = makeTempWorkspace();
    const freshDb = openAppDatabase(join(freshDir, 'fresh.db'), join(freshDir, 'media'));
    const freshMedia = new MediaRepository(freshDb);
    const freshRepo = new QuizRepository(freshDb, freshMedia);

    const importedDraft = await importQuizFromSqz(
      sqzPath,
      freshRepo,
      freshMedia,
      join(freshDir, 'media')
    );
    expect(importedDraft.isComplete).toBe(false);
    expect(importedDraft.missingFieldsCount).toBe(2);

    // Completing fields removes the draft flag
    const completed = quizRepo.saveQuiz({
      id: draftSaved.id,
      title: draftSaved.title,
      description: draftSaved.description,
      author: draftSaved.author,
      config: {
        mode: 'jeopardy',
        settings: { deductOnWrong: true, timerSeconds: null },
        boards: [
          {
            id: 'b1',
            title: 'Board 1',
            isDoublePoints: false,
            categories: [
              {
                id: 'c1',
                name: 'Allgemein',
                clues: [
                  {
                    id: 'cl1',
                    points: 100,
                    promptText: 'Hauptstadt von Frankreich?',
                    answerText: 'Paris'
                  }
                ]
              }
            ]
          }
        ]
      }
    });

    expect(completed.isComplete).toBe(true);
    expect(completed.missingFieldsCount).toBe(0);
    expect(completed.missingFieldIssues).toEqual([]);
    expect(quizRepo.listQuizzes()[0].isComplete).toBe(true);

    db.close();
    freshDb.close();
  });

  it('allows starting and projecting draft sessions across all 4 modes without throwing', () => {
    const jSession = createJeopardySession(
      'j1',
      'Draft J',
      {
        mode: 'jeopardy',
        settings: { deductOnWrong: true, timerSeconds: null },
        boards: [
          {
            id: 'b1',
            title: 'Board 1',
            isDoublePoints: false,
            categories: [
              {
                id: 'c1',
                name: '',
                clues: [{ id: 'cl1', points: 100, promptText: '', answerText: '' }]
              }
            ]
          }
        ]
      },
      {},
      testRoster
    );
    expect(toPublicGameState(jSession).mode).toBe('jeopardy');

    const sSession = createScaleSession(
      's1',
      'Draft S',
      {
        mode: 'scale',
        settings: {
          defaultLives: 3,
          showPlacedValues: true,
          turnTimerSeconds: 30,
          randomizeCrowdOrder: true
        },
        rounds: [
          {
            id: 'r1',
            title: '',
            topLabel: '',
            bottomLabel: '',
            items: [{ id: 'i1', label: '', numericValue: 0 }]
          }
        ]
      },
      {},
      testRoster
    );
    const sPub = toPublicGameState(sSession);
    expect(sPub.mode).toBe('scale');
    if (sPub.mode === 'scale') {
      expect(sPub.topLabel).toBe('Höher');
      expect(sPub.bottomLabel).toBe('Tiefer');
    }

    const wSession = createWeakestLinkSession(
      'w1',
      'Draft W',
      {
        mode: 'weakest_link',
        settings: {
          defaultLives: 3,
          roundDurationSeconds: 90,
          shuffleQuestions: false,
          questionsPerRoundPerPlayer: 3
        },
        questions: [{ id: 'q1', promptText: '', answerText: '' }]
      },
      {},
      testRoster
    );
    expect(toPublicGameState(wSession).mode).toBe('weakest_link');

    const tSession = createTop100Session(
      't1',
      'Draft T',
      {
        mode: 'top_100',
        settings: { guessesPerPlayer: 10, showWrongGuessesByDefault: true },
        lists: [
          {
            id: 'l1',
            title: '',
            reversePoints: false,
            items: [{ id: 'e1', rank: 1, label: '' }]
          }
        ]
      },
      {},
      testRoster
    );
    expect(toPublicGameState(tSession).mode).toBe('top_100');
  });
});
