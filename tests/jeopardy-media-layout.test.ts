import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openAppDatabase } from '../src/main/db/database';
import { MediaRepository } from '../src/main/db/repositories/media-repo';
import { QuizRepository } from '../src/main/db/repositories/quiz-repo';
import { exportQuizToSqz, importQuizFromSqz } from '../src/main/sqz/sqz-archive';
import {
  createJeopardySession,
  selectJeopardyClue
} from '../src/renderer/src/engine/jeopardy-engine';
import { computeJeopardyClueMediaLayout } from '../src/renderer/src/engine/jeopardy-media-layout';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import { analyzeQuizCompleteness, extractQuizMediaIds } from '../src/shared/schema';

const tempDirs: string[] = [];

function makeTempWorkspace(): string {
  const dir = mkdtempSync(join(tmpdir(), 'samils-jeopardy-media-test-'));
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

describe('Jeopardy Dual Prompt Media & Crowd Space Calculation', () => {
  it('allocates compact slim audio + visual height budgets so Audio + Image never overflows', () => {
    // Question-only stage on standard 1280x720 Crowd viewport
    const beforeReveal = computeJeopardyClueMediaLayout({
      stageWidth: 1180,
      stageHeight: 480,
      bodyAvailH: 360,
      bodyGap: 12,
      promptTextH: 40,
      answerTextH: 0,
      hasPromptText: true,
      hasAnswerBox: false,
      promptMediaTypes: ['image', 'audio'],
      answerMediaType: null
    });

    expect(beforeReveal.promptAudioSlim).toBe(true);
    expect(beforeReveal.promptVisualLayout).toBe('single');
    expect(beforeReveal.promptVisualMaxH).not.toBeNull();
    expect(
      (beforeReveal.promptVisualMaxH ?? 0) +
        beforeReveal.promptAudioReserveH +
        40
    ).toBeLessThanOrEqual(360);

    // Split screen after answer reveal
    const afterRevealSplit = computeJeopardyClueMediaLayout({
      stageWidth: 1180,
      stageHeight: 480,
      bodyAvailH: 360,
      bodyGap: 12,
      promptTextH: 36,
      answerTextH: 36,
      hasPromptText: true,
      hasAnswerBox: true,
      promptMediaTypes: ['image', 'audio'],
      answerMediaType: 'image'
    });

    expect(afterRevealSplit.isSplitLayout).toBe(true);
    expect(afterRevealSplit.promptAudioSlim).toBe(true);
    expect(afterRevealSplit.promptVisualMaxH).not.toBeNull();
    expect(afterRevealSplit.answerMediaMaxH).not.toBeNull();
    expect(
      (afterRevealSplit.promptVisualMaxH ?? 0) +
        afterRevealSplit.promptAudioReserveH
    ).toBeLessThanOrEqual(340);
  });

  it('chooses side-by-side vs stacked for 2 visuals based on available column width', () => {
    const wide = computeJeopardyClueMediaLayout({
      stageWidth: 1200,
      stageHeight: 520,
      bodyAvailH: 380,
      bodyGap: 12,
      promptTextH: 32,
      answerTextH: 0,
      hasPromptText: true,
      hasAnswerBox: false,
      promptMediaTypes: ['image', 'video'],
      answerMediaType: null
    });
    expect(wide.promptVisualLayout).toBe('side-by-side');

    // Narrow split column -> width < 320px -> stacks vertically and divides height budget
    const narrowSplit = computeJeopardyClueMediaLayout({
      stageWidth: 690,
      stageHeight: 500,
      bodyAvailH: 360,
      bodyGap: 12,
      promptTextH: 32,
      answerTextH: 32,
      hasPromptText: true,
      hasAnswerBox: true,
      promptMediaTypes: ['image', 'image'],
      answerMediaType: null
    });
    expect(narrowSplit.isSplitLayout).toBe(true);
    expect(narrowSplit.promptVisualLayout).toBe('stacked');
    expect((narrowSplit.promptVisualMaxH ?? 0) * 2).toBeLessThanOrEqual(300);
  });

  it('tracks promptMedia2Id in schema, completeness, Crowd state projection, and .sqz export/import', async () => {
    const dir = makeTempWorkspace();
    const dbA = openAppDatabase(join(dir, 'a.db'), join(dir, 'mediaA'));
    const mediaA = new MediaRepository(dbA);
    const quizA = new QuizRepository(dbA, mediaA);

    const imgFile = join(dir, 'cover.png');
    const audFile = join(dir, 'song.mp3');
    writeFileSync(imgFile, Buffer.from('FAKE_PNG_DUAL_MEDIA_TEST'));
    writeFileSync(audFile, Buffer.from('FAKE_MP3_DUAL_MEDIA_TEST'));

    const imgAsset = await mediaA.importFileFromDisk(imgFile);
    const audAsset = await mediaA.importFileFromDisk(audFile);

    const saved = quizA.saveQuiz({
      title: 'Dual Media Jeopardy',
      description: 'Image + Audio',
      author: 'Samil',
      config: {
        mode: 'jeopardy',
        settings: { deductOnWrong: true, timerSeconds: 30 },
        boards: [
          {
            id: 'b1',
            title: 'Board 1',
            isDoublePoints: false,
            categories: [
              {
                id: 'c1',
                name: 'Soundtrack',
                clues: [
                  {
                    id: 'cl1',
                    points: 100,
                    promptText: '',
                    promptMediaId: imgAsset.id,
                    promptMedia2Id: audAsset.id,
                    answerText: 'Interstellar'
                  }
                ]
              }
            ]
          }
        ]
      }
    });

    expect(extractQuizMediaIds(saved.config)).toEqual([imgAsset.id, audAsset.id]);
    expect(analyzeQuizCompleteness(saved.config).isComplete).toBe(true);
    expect(Object.keys(saved.mediaMap)).toHaveLength(2);

    let session = createJeopardySession(
      saved.id,
      saved.title,
      saved.config.mode === 'jeopardy' ? saved.config : (() => { throw new Error('bad'); })(),
      saved.mediaMap,
      [{ id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' }]
    );
    session = selectJeopardyClue(session, 'c1', 'cl1');
    const pub = toPublicGameState(session);
    expect(pub.mode).toBe('jeopardy');
    if (pub.mode === 'jeopardy') {
      expect(pub.activeClue?.promptMedia?.id).toBe(imgAsset.id);
      expect(pub.activeClue?.promptMedia2?.id).toBe(audAsset.id);
    }

    const sqzPath = join(dir, 'dual-media.sqz');
    await exportQuizToSqz(saved.id, sqzPath, quizA, mediaA, '2.0.0');

    const dbB = openAppDatabase(join(dir, 'b.db'), join(dir, 'mediaB'));
    const mediaB = new MediaRepository(dbB);
    const quizB = new QuizRepository(dbB, mediaB);
    const reimported = await importQuizFromSqz(
      sqzPath,
      quizB,
      mediaB,
      join(dir, 'mediaB')
    );

    expect(Object.keys(reimported.mediaMap)).toHaveLength(2);
    if (reimported.config.mode === 'jeopardy') {
      expect(reimported.config.boards[0].categories[0].clues[0].promptMedia2Id).toBe(
        audAsset.id
      );
    }

    dbA.close();
    dbB.close();
  });
});
