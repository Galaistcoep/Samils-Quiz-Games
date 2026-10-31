import { describe, expect, it } from 'vitest';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import {
  advanceScaleTurn,
  createScaleSession,
  isValidScaleSlot,
  revealScalePlacement,
  selectScaleCandidateSlot
} from '../src/renderer/src/engine/scale-engine';
import type { ScaleQuizData } from '../src/shared/schema';

const sampleScale: ScaleQuizData = {
  mode: 'scale',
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
  it('validates slots including ties, hides unrevealed values from crowd, and auto-sorts wrong guesses', () => {
    let state = createScaleSession('s1', 'Einordnen Test', sampleScale, {}, [
      { id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' },
      { id: 'p2', name: 'Ben', color: '#f472b6', avatar: '🐼' }
    ]);

    expect(state.placedItems.map((i) => i.id)).toEqual(['anchor']);
    expect(state.currentItem?.id).toBe('low');

    // Public state hides formattedValue during PLACING
    const pubPlacing = toPublicGameState(state);
    if (pubPlacing.mode === 'scale') {
      expect(pubPlacing.currentItem?.formattedValue).toBeNull();
    }

    // Anna places 'low' (10) WRONGLY above 'anchor' (50) -> slotIndex 1
    state = selectScaleCandidateSlot(state, 1);
    state = revealScalePlacement(state);
    expect(state.lastPlacementCorrect).toBe(false);
    expect(state.players[0].score).toBe(0);

    // Public state reveals value in REVEALED phase
    const pubRevealed = toPublicGameState(state);
    if (pubRevealed.mode === 'scale') {
      expect(pubRevealed.currentItem?.formattedValue).toContain('10');
    }

    // Advancing turn auto-sorts 'low' (10) below 'anchor' (50)!
    state = advanceScaleTurn(state);
    expect(state.placedItems.map((i) => i.numericValue)).toEqual([10, 50]);

    // Next item is 'tie' (50) -> placing either between 10 and 50 (slot 1) OR above 50 (slot 2) is valid!
    expect(state.currentItem?.id).toBe('tie');
    expect(isValidScaleSlot(state.placedItems, state.currentItem!, 1)).toBe(true);
    expect(isValidScaleSlot(state.placedItems, state.currentItem!, 2)).toBe(true);
    expect(isValidScaleSlot(state.placedItems, state.currentItem!, 0)).toBe(false);

    // Ben chooses slot 2 -> gets +1 point
    state = selectScaleCandidateSlot(state, 2);
    state = revealScalePlacement(state);
    expect(state.lastPlacementCorrect).toBe(true);
    expect(state.players[1].score).toBe(1);

    state = advanceScaleTurn(state);
    // Final item 'high' (90) placed at top (slot 3)
    state = selectScaleCandidateSlot(state, 3);
    state = revealScalePlacement(state);
    state = advanceScaleTurn(state);

    expect(state.phase).toBe('FINISHED');
    expect(state.placedItems.map((i) => i.numericValue)).toEqual([10, 50, 50, 90]);
  });
});

