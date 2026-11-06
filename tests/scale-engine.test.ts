import { describe, expect, it } from 'vitest';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import {
  advanceScaleTurn,
  computeScaleRoundAwards,
  createScaleSession,
  isValidScaleSlot,
  passScaleTurnTimeout,
  revealScalePlacement,
  selectScaleCandidateSlot,
  selectScalePoolItem,
  toggleScaleShowValues
} from '../src/renderer/src/engine/scale-engine';
import type { ScaleQuizData } from '../src/shared/schema';

const sampleScale: ScaleQuizData = {
  mode: 'scale',
  settings: { defaultLives: 1, showPlacedValues: true, turnTimerSeconds: 30 },
  rounds: [
    {
      id: 'r1',
      title: 'Zahlen sortieren',
      topLabel: 'Hoch',
      bottomLabel: 'Tief',
      unit: 'Pkt',
      items: [
        { id: 'anchor', label: 'Mitte', numericValue: 50, isStartingAnchor: true },
        { id: 'low', label: 'Niedrig', numericValue: 10 },
        { id: 'tie', label: 'Gleichstand', numericValue: 50 },
        { id: 'high', label: 'Sehr Hoch', numericValue: 90 }
      ]
    }
  ]
};

describe('Höher oder Tiefer (Einordnen) Scale Engine', () => {
  it('supports choosing options from pool, deducts lives on wrong guesses, skips eliminated players, and awards end-of-round points', () => {
    let state = createScaleSession(
      's1',
      'Einordnen Test',
      sampleScale,
      {},
      [
        { id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' },
        { id: 'p2', name: 'Ben', color: '#f472b6', avatar: '🐼' },
        { id: 'p3', name: 'Clara', color: '#34d399', avatar: '🐸' }
      ],
      1 // 1 life per round
    );

    expect(state.placedItems.map((i) => i.id)).toEqual(['anchor']);
    expect(state.remainingItems).toHaveLength(3);

    // Player 1 (Anna) chooses 'high' (90) from the free-standing pool
    state = selectScalePoolItem(state, 'high');
    expect(state.currentItem?.id).toBe('high');

    // Public state hides formattedValue during PLACING and exposes poolItems
    const pubPlacing = toPublicGameState(state);
    if (pubPlacing.mode === 'scale') {
      expect(pubPlacing.currentItem?.formattedValue).toBeNull();
      expect(pubPlacing.poolItems).toHaveLength(3);
    }

    // Anna places 'high' (90) WRONGLY below 'anchor' (50) -> slotIndex 0 -> loses her 1 life and is eliminated in cycle 1!
    state = selectScaleCandidateSlot(state, 0);
    state = revealScalePlacement(state);
    expect(state.lastPlacementCorrect).toBe(false);
    expect(state.players[0].lives).toBe(0);
    expect(state.players[0].eliminated).toBe(true);

    // Public state MUST NOT leak the true value on a wrong guess because the item returns to the pool!
    const pubRevealedWrong = toPublicGameState(state);
    if (pubRevealedWrong.mode === 'scale') {
      expect(pubRevealedWrong.currentItem?.formattedValue).toBeNull();
    }

    // Advancing turn returns 'high' (90) back to the pool; only 'anchor' (50) is on the scale!
    state = advanceScaleTurn(state);
    expect(state.placedItems.map((i) => i.numericValue)).toEqual([50]);
    expect(state.remainingItems.map((i) => i.id)).toEqual(['low', 'tie', 'high']);
    expect(state.activePlayerIndex).toBe(1); // Ben's turn

    // Ben chooses 'high' (90) again from the pool and places it correctly at slot 1 (right of 50)
    state = selectScalePoolItem(state, 'high');
    state = selectScaleCandidateSlot(state, 1);
    state = revealScalePlacement(state);
    expect(state.lastPlacementCorrect).toBe(true);

    const pubRevealedRight = toPublicGameState(state);
    if (pubRevealedRight.mode === 'scale') {
      expect(pubRevealedRight.currentItem?.formattedValue).toContain('90');
    }

    state = advanceScaleTurn(state);
    expect(state.placedItems.map((i) => i.numericValue)).toEqual([50, 90]);
    expect(state.remainingItems.map((i) => i.id)).toEqual(['low', 'tie']);
    expect(state.activePlayerIndex).toBe(2); // Clara's turn

    // Toggle showPlacedValues OFF -> starter ('anchor') still shows its value ('50 Pkt'), but 'high' is hidden (null)
    state = toggleScaleShowValues(state);
    expect(state.showPlacedValues).toBe(false);
    const pubHidden = toPublicGameState(state);
    if (pubHidden.mode === 'scale') {
      const anchorPub = pubHidden.placedItems.find((i) => i.id === 'anchor');
      const highPub = pubHidden.placedItems.find((i) => i.id === 'high');
      expect(anchorPub?.formattedValue).toContain('50');
      expect(highPub?.formattedValue).toBeNull();
    }
    // Toggle back ON
    state = toggleScaleShowValues(state);
    expect(state.showPlacedValues).toBe(true);

    // Clara chooses 'tie' (50) -> placing at slot 0 or slot 1 is valid
    state = selectScalePoolItem(state, 'tie');
    expect(isValidScaleSlot(state.placedItems, state.currentItem!, 0)).toBe(true);
    expect(isValidScaleSlot(state.placedItems, state.currentItem!, 1)).toBe(true);
    expect(isValidScaleSlot(state.placedItems, state.currentItem!, 2)).toBe(false);

    // Clara places correctly at slot 1 -> keeps life
    state = selectScaleCandidateSlot(state, 1);
    state = revealScalePlacement(state);
    expect(state.lastPlacementCorrect).toBe(true);
    expect(state.players[2].lives).toBe(1);

    state = advanceScaleTurn(state);
    // Anna (index 0) is eliminated, so turn skips Anna and goes to Ben (index 1)!
    expect(state.activePlayerIndex).toBe(1);

    // Ben places the last item 'low' (10) correctly at slot 0 -> scale is completed!
    expect(state.currentItem?.id).toBe('low');
    state = selectScaleCandidateSlot(state, 0);
    state = revealScalePlacement(state);
    state = advanceScaleTurn(state);

    // Scale completed with 3 players:
    // Ben & Clara survived (still have lives) -> each gets 3 points (number of players)
    // Anna was first loser (eliminated in cycle 1) -> gets 1 point
    expect(state.phase).toBe('FINISHED');
    expect(state.placedItems.map((i) => i.numericValue)).toEqual([10, 50, 50, 90]);
    expect(state.players[0].score).toBe(1); // Anna (1st loser)
    expect(state.players[1].score).toBe(3); // Ben (survivor)
    expect(state.players[2].score).toBe(3); // Clara (survivor)
  });

  it('awards tied points when multiple players lose all their lives in the same turn cycle', () => {
    const players = [
      { id: 'p1', name: 'P1', color: '#fff', avatar: '1', score: 0, lives: 0, maxLives: 2, eliminated: true },
      { id: 'p2', name: 'P2', color: '#fff', avatar: '2', score: 0, lives: 0, maxLives: 2, eliminated: true },
      { id: 'p3', name: 'P3', color: '#fff', avatar: '3', score: 0, lives: 0, maxLives: 2, eliminated: true },
      { id: 'p4', name: 'P4', color: '#fff', avatar: '4', score: 0, lives: 1, maxLives: 2, eliminated: false }
    ];
    // P1 and P2 both lost their last life in cycle 1 -> both get 1 point
    // P3 lost their last life in cycle 2 -> gets 2 points
    // P4 survived -> gets 4 points (N = 4 players)
    const awards = computeScaleRoundAwards(players, {
      p1: 1,
      p2: 1,
      p3: 2
    });
    expect(awards.find((a) => a.playerId === 'p1')?.pointsAwarded).toBe(1);
    expect(awards.find((a) => a.playerId === 'p2')?.pointsAwarded).toBe(1);
    expect(awards.find((a) => a.playerId === 'p3')?.pointsAwarded).toBe(2);
    expect(awards.find((a) => a.playerId === 'p4')?.pointsAwarded).toBe(4);
  });

  it('handles manual turn timer and timeout pass without leaking any secret scale values', () => {
    let state = createScaleSession(
      's-timer',
      'Scale Timer Test',
      sampleScale,
      {},
      [
        { id: 'p1', name: 'Alice', color: '#38bdf8', avatar: '🦊' },
        { id: 'p2', name: 'Bob', color: '#f472b6', avatar: '🐼' }
      ],
      2, // 2 lives each
      45 // override timer: 45s
    );

    // Initial timer is set to 45s and NOT running automatically
    expect(state.timer).toEqual({
      remainingSeconds: 45,
      totalSeconds: 45,
      running: false
    });

    const pub = toPublicGameState(state);
    if (pub.mode === 'scale') {
      expect(pub.timer).toEqual({
        remainingSeconds: 45,
        totalSeconds: 45,
        running: false
      });
    }

    // Alice takes too long; moderator triggers timeout ("Keine Antwort")
    state = passScaleTurnTimeout(state);

    // Alice lost 1 life (2 -> 1)
    expect(state.players[0].lives).toBe(1);
    expect(state.players[0].eliminated).toBe(false);

    // No items were placed on the scale!
    expect(state.placedItems.map((i) => i.id)).toEqual(['anchor']);
    expect(state.remainingItems).toHaveLength(3);

    // Turn advanced to Bob, timer reset to idle 45s
    expect(state.activePlayerIndex).toBe(1);
    expect(state.timer?.remainingSeconds).toBe(45);
    expect(state.timer?.running).toBe(false);

    // Check public projection: no secret values exposed
    const pubAfterTimeout = toPublicGameState(state);
    if (pubAfterTimeout.mode === 'scale') {
      expect(pubAfterTimeout.placedItems).toHaveLength(1);
      expect(pubAfterTimeout.activePlayerId).toBe('p2');
    }

    // Bob also fails (2 times)
    state = passScaleTurnTimeout(state); // Bob lives: 2 -> 1, turn to Alice
    expect(state.players[1].lives).toBe(1);
    expect(state.activePlayerIndex).toBe(0);

    state = passScaleTurnTimeout(state); // Alice lives: 1 -> 0 (eliminated in cycle 2)
    expect(state.players[0].eliminated).toBe(true);
    expect(state.activePlayerIndex).toBe(1); // turn to Bob

    state = passScaleTurnTimeout(state); // Bob lives: 1 -> 0 (eliminated in cycle 2)
    expect(state.players[1].eliminated).toBe(true);

    // Both eliminated in the same cycle (cycle 2) as last ones -> both win round and get N = 2 points
    expect(state.phase).toBe('FINISHED');
    expect(state.players[0].score).toBe(2);
    expect(state.players[1].score).toBe(2);
  });
});

