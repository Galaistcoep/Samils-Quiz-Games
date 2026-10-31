import { describe, expect, it } from 'vitest';
import {
  completeJeopardyClue,
  createJeopardySession,
  judgeJeopardyAttempt,
  revealJeopardyAnswer,
  selectJeopardyClue
} from '../src/renderer/src/engine/jeopardy-engine';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import type { JeopardyQuizData } from '../src/shared/schema';

const sampleJeopardy: JeopardyQuizData = {
  mode: 'jeopardy',
  settings: { deductOnWrong: true, timerSeconds: 20 },
  categories: [
    {
      id: 'cat1',
      name: 'Kategorie A',
      clues: [
        {
          id: 'clue1',
          points: 100,
          promptText: 'Hauptstadt von Frankreich?',
          answerText: 'Paris'
        },
        {
          id: 'clue2',
          points: 200,
          promptText: 'Bonusfrage!',
          answerText: 'Geheimnis',
          isBonus: true
        }
      ]
    }
  ]
};

describe('Jeopardy Game Engine & Spoiler Protection', () => {
  it('handles wrong steal attempts, bonus points, spoiler stripping, and game completion', () => {
    let state = createJeopardySession('q1', 'Test Jeopardy', sampleJeopardy, {}, [
      { id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' },
      { id: 'p2', name: 'Ben', color: '#f472b6', avatar: '🐼' }
    ]);

    state = selectJeopardyClue(state, 'cat1', 'clue1');
    expect(state.phase).toBe('CLUE');

    // Crowd state MUST NOT leak the answer before reveal
    const pubBefore = toPublicGameState(state);
    expect(pubBefore.mode).toBe('jeopardy');
    if (pubBefore.mode === 'jeopardy') {
      expect(pubBefore.activeClue?.answerText).toBeNull();
    }

    // Anna answers wrong -> -100, clue stays open for Ben to steal
    state = judgeJeopardyAttempt(state, 'p1', false);
    expect(state.players[0].score).toBe(-100);
    expect(state.activeClue?.answerRevealed).toBe(false);

    // Ben steals correctly -> +100, Ben becomes chooser, answer revealed
    state = judgeJeopardyAttempt(state, 'p2', true);
    expect(state.players[1].score).toBe(100);
    expect(state.chooserPlayerId).toBe('p2');
    expect(state.activeClue?.answerRevealed).toBe(true);

    const pubAfter = toPublicGameState(state);
    if (pubAfter.mode === 'jeopardy') {
      expect(pubAfter.activeClue?.answerText).toBe('Paris');
    }

    state = completeJeopardyClue(state);
    expect(state.phase).toBe('BOARD');

    // Play second (bonus 2x = 400) clue -> board finishes automatically
    state = selectJeopardyClue(state, 'cat1', 'clue2');
    expect(state.activeClue?.effectivePoints).toBe(400);
    state = revealJeopardyAnswer(state);
    state = completeJeopardyClue(state);
    expect(state.phase).toBe('FINISHED');
  });
});

