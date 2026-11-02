import { describe, expect, it } from 'vitest';
import {
  completeJeopardyClue,
  createJeopardySession,
  judgeJeopardyAttempt,
  passJeopardyTurnTimeout,
  revealJeopardyAnswer,
  selectJeopardyBuzzerPlayer,
  selectJeopardyClue,
  startNextJeopardyBoard
} from '../src/renderer/src/engine/jeopardy-engine';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import type { JeopardyQuizData } from '../src/shared/schema';

const sampleJeopardy: JeopardyQuizData = {
  mode: 'jeopardy',
  settings: { deductOnWrong: true, timerSeconds: 20 },
  boards: [
    {
      id: 'board-1',
      title: '1. Board (Standard)',
      isDoublePoints: false,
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
              promptText: 'Zweite Frage Board 1',
              answerText: 'Antwort 2'
            }
          ]
        }
      ]
    },
    {
      id: 'board-2',
      title: '2. Board (Doppelte Punkte)',
      isDoublePoints: true,
      categories: [
        {
          id: 'cat2',
          name: 'Kategorie B (2x)',
          clues: [
            {
              id: 'clue3',
              points: 400,
              promptText: 'Doppelte Punkte Frage!',
              answerText: 'Finale Antwort'
            }
          ]
        }
      ]
    }
  ]
};

describe('Jeopardy Game Engine (Turns, Half-Point Buzzer, 2 Boards & Spoiler Protection)', () => {
  it('handles turn-based attempts, half-point buzzer steals/deductions, turn rotation, and 2-board progression', () => {
    let state = createJeopardySession('q1', 'Test Jeopardy', sampleJeopardy, {}, [
      { id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' },
      { id: 'p2', name: 'Ben', color: '#f472b6', avatar: '🐼' },
      { id: 'p3', name: 'Clara', color: '#34d399', avatar: '🐸' }
    ]);

    expect(state.boardIndex).toBe(0);
    expect(state.chooserPlayerId).toBe('p1');

    // Anna (p1) is on turn and selects clue1 (100 pts)
    state = selectJeopardyClue(state, 'cat1', 'clue1');
    expect(state.phase).toBe('CLUE');
    expect(state.activeClue?.stage).toBe('TURN_ATTEMPT');
    expect(state.activeClue?.turnPlayerId).toBe('p1');

    // Crowd state MUST NOT leak the answer before reveal
    const pubBefore = toPublicGameState(state);
    expect(pubBefore.mode).toBe('jeopardy');
    if (pubBefore.mode === 'jeopardy') {
      expect(pubBefore.activeClue?.answerText).toBeNull();
      expect(pubBefore.activeClue?.buzzerPoints).toBe(50);
    }

    // Anna answers wrong on her turn -> full -100 deduction, stage becomes BUZZER_OPEN
    state = judgeJeopardyAttempt(state, 'p1', false);
    expect(state.players[0].score).toBe(-100);
    expect(state.activeClue?.stage).toBe('BUZZER_OPEN');
    expect(state.activeClue?.answerRevealed).toBe(false);

    // Ben buzzers first -> moderator selects Ben, Ben answers wrong -> half points (-50), reopens buzzer for Clara!
    state = selectJeopardyBuzzerPlayer(state, 'p2');
    expect(state.activeClue?.stage).toBe('BUZZER_ATTEMPT');
    expect(state.activeClue?.activeBuzzerPlayerId).toBe('p2');

    state = judgeJeopardyAttempt(state, 'p2', false);
    expect(state.players[1].score).toBe(-50);
    expect(state.activeClue?.stage).toBe('BUZZER_OPEN');

    // Clara buzzers and answers right -> half points (+50), stage becomes RESOLVED, answer revealed
    state = selectJeopardyBuzzerPlayer(state, 'p3');
    state = judgeJeopardyAttempt(state, 'p3', true);
    expect(state.players[2].score).toBe(50);
    expect(state.activeClue?.stage).toBe('RESOLVED');
    expect(state.activeClue?.answerRevealed).toBe(true);

    const pubAfter = toPublicGameState(state);
    if (pubAfter.mode === 'jeopardy') {
      expect(pubAfter.activeClue?.answerText).toBe('Paris');
    }

    // Complete clue1 -> turn rotates from Anna (p1) to Ben (p2)!
    state = completeJeopardyClue(state);
    expect(state.phase).toBe('BOARD');
    expect(state.chooserPlayerId).toBe('p2');

    // Ben (p2) selects clue2 (200 pts), runs out of time -> -200 for Ben, opens buzzer
    state = selectJeopardyClue(state, 'cat1', 'clue2');
    expect(state.activeClue?.turnPlayerId).toBe('p2');
    state = passJeopardyTurnTimeout(state);
    expect(state.players[1].score).toBe(-250);
    expect(state.activeClue?.stage).toBe('BUZZER_OPEN');

    // Nobody wants to buzzer -> moderator reveals answer and completes clue -> Board 1 finishes -> BOARD_SUMMARY
    state = revealJeopardyAnswer(state);
    state = completeJeopardyClue(state);
    expect(state.phase).toBe('BOARD_SUMMARY');
    // Turn rotated from Ben (p2) to Clara (p3)
    expect(state.chooserPlayerId).toBe('p3');

    // Start Board 2 (Double Points)
    state = startNextJeopardyBoard(state);
    expect(state.phase).toBe('BOARD');
    expect(state.boardIndex).toBe(1);

    // Clara (p3) is on turn for clue3 (400 pts) and answers right on her turn -> full +400 pts
    state = selectJeopardyClue(state, 'cat2', 'clue3');
    expect(state.activeClue?.turnPlayerId).toBe('p3');
    state = judgeJeopardyAttempt(state, 'p3', true);
    expect(state.players[2].score).toBe(450);
    state = completeJeopardyClue(state);
    expect(state.phase).toBe('FINISHED');
    // Turn rotated back to Anna (p1)
    expect(state.chooserPlayerId).toBe('p1');
  });
});

