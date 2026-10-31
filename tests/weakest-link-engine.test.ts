import { describe, expect, it } from 'vitest';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import {
  answerWeakestLinkQuestion,
  createWeakestLinkSession,
  deductWeakestLinkLife,
  startNextWeakestLinkRound,
  startWeakestLinkVoting
} from '../src/renderer/src/engine/weakest-link-engine';
import type { WeakestLinkQuizData } from '../src/shared/schema';

const sampleWeakest: WeakestLinkQuizData = {
  mode: 'weakest_link',
  settings: {
    defaultLives: 1,
    roundDurationSeconds: 60,
    shuffleQuestions: false
  },
  questions: [
    { id: 'q1', promptText: 'Frage 1?', answerText: 'Antwort 1' },
    { id: 'q2', promptText: 'Frage 2?', answerText: 'Antwort 2' },
    { id: 'q3', promptText: 'Frage 3?', answerText: 'Antwort 3' },
    { id: 'q4', promptText: 'Frage 4?', answerText: 'Antwort 4' }
  ]
};

describe('Der Dümmste fliegt Engine', () => {
  it('rotates surviving players, tracks wrong answers, eliminates at 0 lives, and crowns last survivor', () => {
    let state = createWeakestLinkSession('w1', 'Party Quiz', sampleWeakest, {}, [
      { id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' },
      { id: 'p2', name: 'Ben', color: '#f472b6', avatar: '🐼' },
      { id: 'p3', name: 'Clara', color: '#34d399', avatar: '🐯' }
    ]);

    // Crowd state hides answerText by default
    const pub = toPublicGameState(state);
    if (pub.mode === 'weakest_link') {
      expect(pub.currentQuestion?.answerText).toBeNull();
    }

    // Anna: right, Ben: wrong, Clara: right
    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p2');
    state = answerWeakestLinkQuestion(state, false);
    expect(state.activePlayerId).toBe('p3');
    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p1');

    expect(state.roundStats['p2'].wrong).toBe(1);

    // End Round 1 -> Vote out Ben (1 life -> 0 lives -> eliminated)
    state = startWeakestLinkVoting(state);
    expect(state.phase).toBe('VOTING');
    state = deductWeakestLinkLife(state, 'p2');
    expect(state.players.find((p) => p.id === 'p2')?.eliminated).toBe(true);

    // Start Round 2 -> Ben is skipped in turn rotation!
    state = startNextWeakestLinkRound(state);
    expect(state.phase).toBe('QUESTIONING');
    expect(state.roundNumber).toBe(2);
    expect(state.activePlayerId).toBe('p3'); // Next survivor after p2

    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p1'); // Skips eliminated p2!

    // Vote out Clara -> Only Anna survives -> FINISHED!
    state = startWeakestLinkVoting(state);
    state = deductWeakestLinkLife(state, 'p3');
    state = startNextWeakestLinkRound(state);
    expect(state.phase).toBe('FINISHED');
  });
});

