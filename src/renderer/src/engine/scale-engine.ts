import type { ScaleSessionState, SessionPlayer } from '@shared/game-state';
import type { MediaAssetRef, ScaleItem, ScaleQuizData } from '@shared/schema';

function setupRoundItems(items: ScaleItem[]): {
  anchor: ScaleItem | null;
  remaining: ScaleItem[];
} {
  if (items.length === 0) return { anchor: null, remaining: [] };
  const anchor = items.find((i) => i.isStartingAnchor) ?? items[0];
  const remaining = items.filter((i) => i.id !== anchor.id);
  return { anchor, remaining };
}

export function createScaleSession(
  quizId: string,
  quizTitle: string,
  data: ScaleQuizData,
  mediaMap: Record<string, MediaAssetRef>,
  roster: Array<{ id: string; name: string; color: string; avatar: string }>
): ScaleSessionState {
  const players: SessionPlayer[] = roster.map((p) => ({
    ...p,
    score: 0,
    lives: 1,
    maxLives: 1,
    eliminated: false
  }));

  const firstRound = data.rounds[0];
  const { anchor, remaining } = setupRoundItems(firstRound?.items ?? []);
  const currentItem = remaining[0] ?? null;
  const rest = remaining.slice(1);

  return {
    mode: 'scale',
    quizId,
    quizTitle,
    data,
    mediaMap,
    players,
    activePlayerIndex: 0,
    roundIndex: 0,
    placedItems: anchor ? [anchor] : [],
    remainingItems: rest,
    currentItem,
    candidateSlotIndex: null,
    lastPlacementCorrect: null,
    phase: currentItem ? 'PLACING' : anchor ? 'ROUND_SUMMARY' : 'FINISHED'
  };
}

/**
 * Checks whether placing `item` at `slotIndex` among `placedItems` (sorted ascending by numericValue)
 * respects non-decreasing order. Ties with adjacent items count as valid.
 */
export function isValidScaleSlot(
  placedItems: ScaleItem[],
  item: ScaleItem,
  slotIndex: number
): boolean {
  if (slotIndex < 0 || slotIndex > placedItems.length) return false;
  const lowerBound =
    slotIndex > 0 ? placedItems[slotIndex - 1].numericValue : Number.NEGATIVE_INFINITY;
  const upperBound =
    slotIndex < placedItems.length
      ? placedItems[slotIndex].numericValue
      : Number.POSITIVE_INFINITY;

  return item.numericValue >= lowerBound && item.numericValue <= upperBound;
}

export function getValidScaleSlotIndices(
  placedItems: ScaleItem[],
  item: ScaleItem
): number[] {
  const valid: number[] = [];
  for (let idx = 0; idx <= placedItems.length; idx++) {
    if (isValidScaleSlot(placedItems, item, idx)) {
      valid.push(idx);
    }
  }
  return valid;
}

export function insertItemSorted(
  placedItems: ScaleItem[],
  item: ScaleItem,
  preferredValidSlot?: number | null
): ScaleItem[] {
  if (
    preferredValidSlot != null &&
    isValidScaleSlot(placedItems, item, preferredValidSlot)
  ) {
    const copy = [...placedItems];
    copy.splice(preferredValidSlot, 0, item);
    return copy;
  }

  const copy = [...placedItems];
  const insertAt = copy.findIndex((existing) => existing.numericValue > item.numericValue);
  if (insertAt === -1) {
    copy.push(item);
  } else {
    copy.splice(insertAt, 0, item);
  }
  return copy;
}

export function selectScaleCandidateSlot(
  state: ScaleSessionState,
  slotIndex: number
): ScaleSessionState {
  if (state.phase !== 'PLACING' || !state.currentItem) return state;
  if (slotIndex < 0 || slotIndex > state.placedItems.length) return state;

  return {
    ...state,
    candidateSlotIndex: slotIndex
  };
}

export function revealScalePlacement(state: ScaleSessionState): ScaleSessionState {
  if (
    state.phase !== 'PLACING' ||
    !state.currentItem ||
    state.candidateSlotIndex === null
  ) {
    return state;
  }

  const isCorrect = isValidScaleSlot(
    state.placedItems,
    state.currentItem,
    state.candidateSlotIndex
  );

  const activePlayer = state.players[state.activePlayerIndex];
  const players =
    isCorrect && activePlayer
      ? state.players.map((p, idx) =>
          idx === state.activePlayerIndex ? { ...p, score: p.score + 1 } : p
        )
      : state.players;

  return {
    ...state,
    players,
    lastPlacementCorrect: isCorrect,
    phase: 'REVEALED'
  };
}

export function advanceScaleTurn(state: ScaleSessionState): ScaleSessionState {
  if (state.phase !== 'REVEALED' || !state.currentItem) return state;

  const updatedPlaced = insertItemSorted(
    state.placedItems,
    state.currentItem,
    state.lastPlacementCorrect ? state.candidateSlotIndex : null
  );

  const nextPlayerIndex =
    state.players.length > 0
      ? (state.activePlayerIndex + 1) % state.players.length
      : 0;

  const nextItem = state.remainingItems[0] ?? null;
  const rest = state.remainingItems.slice(1);

  if (nextItem) {
    return {
      ...state,
      placedItems: updatedPlaced,
      remainingItems: rest,
      currentItem: nextItem,
      candidateSlotIndex: null,
      lastPlacementCorrect: null,
      activePlayerIndex: nextPlayerIndex,
      phase: 'PLACING'
    };
  }

  const hasMoreRounds = state.roundIndex + 1 < state.data.rounds.length;
  return {
    ...state,
    placedItems: updatedPlaced,
    remainingItems: [],
    currentItem: null,
    candidateSlotIndex: null,
    lastPlacementCorrect: null,
    activePlayerIndex: nextPlayerIndex,
    phase: hasMoreRounds ? 'ROUND_SUMMARY' : 'FINISHED'
  };
}

export function startNextScaleRound(state: ScaleSessionState): ScaleSessionState {
  const nextRoundIndex = state.roundIndex + 1;
  const nextRound = state.data.rounds[nextRoundIndex];
  if (!nextRound) {
    return { ...state, phase: 'FINISHED' };
  }

  const { anchor, remaining } = setupRoundItems(nextRound.items);
  const currentItem = remaining[0] ?? null;
  const rest = remaining.slice(1);

  return {
    ...state,
    roundIndex: nextRoundIndex,
    placedItems: anchor ? [anchor] : [],
    remainingItems: rest,
    currentItem,
    candidateSlotIndex: null,
    lastPlacementCorrect: null,
    phase: currentItem ? 'PLACING' : 'ROUND_SUMMARY'
  };
}

