import type {
  ScaleRoundResultEntry,
  ScaleSessionState,
  SessionPlayer
} from '@shared/game-state';
import type { MediaAssetRef, ScaleItem, ScaleQuizData } from '@shared/schema';

/**
 * Produces a Fisher-Yates randomized permutation of item IDs so Crowd pool cards
 * do not reveal the creator's sorted input order.
 */
export function shuffleScaleItemIds(
  items: ScaleItem[],
  rng: () => number = Math.random
): string[] {
  const originalIds = items.map((it) => it.id);
  if (originalIds.length <= 1) return originalIds;

  const shuffleOnce = (): string[] => {
    const copy = [...originalIds];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  let shuffled = shuffleOnce();
  if (originalIds.length >= 3) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const sameAsInput = shuffled.every((id, idx) => id === originalIds[idx]);
      if (!sameAsInput) break;
      shuffled = shuffleOnce();
    }
  }
  return shuffled;
}

/**
 * Returns remaining pool items in the Crowd display order: randomized via `crowdItemOrder`
 * when enabled, or original creation order when disabled.
 */
export function getOrderedScaleRemainingItems(
  state: Pick<
    ScaleSessionState,
    'remainingItems' | 'randomizeCrowdOrder' | 'crowdItemOrder'
  >
): ScaleItem[] {
  if (!state.randomizeCrowdOrder || state.crowdItemOrder.length === 0) {
    return state.remainingItems;
  }

  const indexById = new Map(
    state.crowdItemOrder.map((id, idx) => [id, idx])
  );
  return [...state.remainingItems].sort(
    (a, b) =>
      (indexById.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (indexById.get(b.id) ?? Number.MAX_SAFE_INTEGER)
  );
}

function setupRoundItems(items: ScaleItem[]): {
  anchor: ScaleItem | null;
  remaining: ScaleItem[];
} {
  if (items.length === 0) return { anchor: null, remaining: [] };
  const rawAnchor = items.find((i) => i.isStartingAnchor) ?? items[0];
  const anchor: ScaleItem = { ...rawAnchor, isStartingAnchor: true };
  const remaining = items.filter((i) => i.id !== anchor.id);
  return { anchor, remaining };
}

export function createScaleSession(
  quizId: string,
  quizTitle: string,
  data: ScaleQuizData,
  mediaMap: Record<string, MediaAssetRef>,
  roster: Array<{ id: string; name: string; color: string; avatar: string }>,
  startingLivesOverride?: number,
  timerSecondsOverride?: number | null,
  randomizeCrowdOrderOverride?: boolean,
  rng: () => number = Math.random
): ScaleSessionState {
  const livesPerRound =
    startingLivesOverride ?? data.settings?.defaultLives ?? 3;
  const showPlacedValues = data.settings?.showPlacedValues ?? true;
  const randomizeCrowdOrder =
    randomizeCrowdOrderOverride ?? data.settings?.randomizeCrowdOrder ?? true;
  const timerSecs =
    timerSecondsOverride !== undefined
      ? timerSecondsOverride
      : (data.settings?.turnTimerSeconds ?? 30);

  const players: SessionPlayer[] = roster.map((p) => ({
    ...p,
    score: 0,
    lives: livesPerRound,
    maxLives: livesPerRound,
    eliminated: false
  }));

  const firstRound = data.rounds[0];
  const { anchor, remaining } = setupRoundItems(firstRound?.items ?? []);
  const crowdItemOrder = shuffleScaleItemIds(remaining, rng);
  const currentItem =
    getOrderedScaleRemainingItems({
      remainingItems: remaining,
      randomizeCrowdOrder,
      crowdItemOrder
    })[0] ?? null;

  return {
    mode: 'scale',
    quizId,
    quizTitle,
    data,
    mediaMap,
    players,
    startingLivesPerRound: livesPerRound,
    showPlacedValues,
    randomizeCrowdOrder,
    crowdItemOrder,
    activePlayerIndex: 0,
    roundIndex: 0,
    turnCycle: 1,
    turnsTakenInCycle: 0,
    eliminationCycleByPlayerId: {},
    lastRoundResults: null,
    timer: timerSecs
      ? { remainingSeconds: timerSecs, totalSeconds: timerSecs, running: false }
      : null,
    placedItems: anchor ? [anchor] : [],
    remainingItems: remaining,
    currentItem,
    candidateSlotIndex: null,
    lastPlacementCorrect: null,
    phase: currentItem ? 'PLACING' : anchor ? 'ROUND_SUMMARY' : 'FINISHED'
  };
}

export function toggleScaleShowValues(
  state: ScaleSessionState
): ScaleSessionState {
  return {
    ...state,
    showPlacedValues: !state.showPlacedValues
  };
}

export function toggleScaleCrowdOrder(
  state: ScaleSessionState,
  rng: () => number = Math.random
): ScaleSessionState {
  const nextEnabled = !state.randomizeCrowdOrder;
  const nextOrder =
    nextEnabled && state.crowdItemOrder.length === 0
      ? shuffleScaleItemIds(state.remainingItems, rng)
      : state.crowdItemOrder;
  return {
    ...state,
    randomizeCrowdOrder: nextEnabled,
    crowdItemOrder: nextOrder
  };
}

export function reshuffleScaleCrowdOrder(
  state: ScaleSessionState,
  rng: () => number = Math.random
): ScaleSessionState {
  return {
    ...state,
    randomizeCrowdOrder: true,
    crowdItemOrder: shuffleScaleItemIds(state.remainingItems, rng)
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

export function selectScalePoolItem(
  state: ScaleSessionState,
  itemId: string
): ScaleSessionState {
  if (state.phase !== 'PLACING') return state;
  const chosen = state.remainingItems.find((it) => it.id === itemId);
  if (!chosen) return state;

  return {
    ...state,
    currentItem: chosen,
    candidateSlotIndex: null
  };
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
  const eliminationCycleByPlayerId = { ...state.eliminationCycleByPlayerId };

  const players = state.players.map((p, idx) => {
    if (idx !== state.activePlayerIndex || !activePlayer) return p;
    if (isCorrect) return p;

    const nextLives = Math.max(0, p.lives - 1);
    const eliminated = nextLives === 0;
    if (eliminated && !p.eliminated) {
      eliminationCycleByPlayerId[p.id] = state.turnCycle;
    }
    return {
      ...p,
      lives: nextLives,
      eliminated
    };
  });

  return {
    ...state,
    players,
    eliminationCycleByPlayerId,
    lastPlacementCorrect: isCorrect,
    phase: 'REVEALED'
  };
}

/**
 * Computes end-of-scale-round points:
 * - Winners (anyone with lives > 0 when scale completes, OR the last player(s) to lose their last life)
 *   receive N points (where N = total players playing).
 * - Losers are grouped by the turn cycle in which they lost all their lives:
 *   first loser tier gets 1 point, second loser tier gets 2 points, etc.
 *   Players who lost all their lives in the same turn cycle get the exact same points.
 */
export function computeScaleRoundAwards(
  players: SessionPlayer[],
  eliminationCycleByPlayerId: Record<string, number>
): ScaleRoundResultEntry[] {
  const N = players.length;
  if (N === 0) return [];

  const anyAlive = players.some((p) => !p.eliminated && p.lives > 0);
  const allCycles = Object.values(eliminationCycleByPlayerId);
  const maxElimCycle = allCycles.length > 0 ? Math.max(...allCycles) : null;

  const isWinner = (p: SessionPlayer): boolean => {
    if (anyAlive) {
      return !p.eliminated && p.lives > 0;
    }
    if (maxElimCycle !== null) {
      return eliminationCycleByPlayerId[p.id] === maxElimCycle;
    }
    return true;
  };

  // Distinct elimination cycles among non-winners, sorted earliest -> latest
  const loserCycles = Array.from(
    new Set(
      players
        .filter((p) => !isWinner(p))
        .map((p) => eliminationCycleByPlayerId[p.id] ?? 1)
    )
  ).sort((a, b) => a - b);

  return players.map((p) => {
    const survived = isWinner(p);
    let pointsAwarded = N;
    if (!survived) {
      const cycle = eliminationCycleByPlayerId[p.id] ?? 1;
      const tierIdx = loserCycles.indexOf(cycle);
      pointsAwarded = Math.min(N, Math.max(1, tierIdx + 1));
    }
    return {
      playerId: p.id,
      playerName: p.name,
      avatar: p.avatar,
      color: p.color,
      pointsAwarded,
      survived: !p.eliminated && p.lives > 0,
      eliminatedCycle: eliminationCycleByPlayerId[p.id] ?? null
    };
  });
}

function getScaleRoundStarterIndex(
  roundIndex: number,
  playerCount: number
): number {
  if (playerCount <= 0) return 0;
  return ((roundIndex % playerCount) + playerCount) % playerCount;
}

function findNextAlivePlayerIndex(
  players: SessionPlayer[],
  currentIndex: number,
  starterIndex = 0
): { nextIndex: number; wrappedCycle: boolean } {
  const n = players.length;
  if (n === 0) return { nextIndex: 0, wrappedCycle: false };

  const normalizedStarter = getScaleRoundStarterIndex(starterIndex, n);
  // Measure cycle completion relative to the current round's starting seat so
  // rotated rounds increment turnCycle only after wrapping past their starter.
  const relativeCurrent = (currentIndex - normalizedStarter + n) % n;

  for (let offset = 1; offset <= n; offset++) {
    const candidate = (currentIndex + offset) % n;
    const wrapped = relativeCurrent + offset >= n;
    if (!players[candidate].eliminated && players[candidate].lives > 0) {
      return { nextIndex: candidate, wrappedCycle: wrapped };
    }
  }

  return { nextIndex: currentIndex, wrappedCycle: false };
}

export function advanceScaleTurn(state: ScaleSessionState): ScaleSessionState {
  if (state.phase !== 'REVEALED' || !state.currentItem) return state;

  const wasCorrect = Boolean(state.lastPlacementCorrect);

  // Only place the item on the scale if the guess was CORRECT;
  // if guessed WRONG, it goes back into the option pool for future turns!
  const updatedPlaced = wasCorrect
    ? insertItemSorted(
        state.placedItems,
        state.currentItem,
        state.candidateSlotIndex
      )
    : state.placedItems;

  const rest = wasCorrect
    ? state.remainingItems.filter((it) => it.id !== state.currentItem?.id)
    : state.remainingItems;

  const nextItem =
    getOrderedScaleRemainingItems({
      remainingItems: rest,
      randomizeCrowdOrder: state.randomizeCrowdOrder,
      crowdItemOrder: state.crowdItemOrder
    })[0] ?? null;

  const aliveCount = state.players.filter(
    (p) => !p.eliminated && p.lives > 0
  ).length;

  const scaleCompleted = nextItem === null;
  const noOneHasLifeLeft = aliveCount === 0;

  if (!scaleCompleted && !noOneHasLifeLeft) {
    const starterIndex = getScaleRoundStarterIndex(
      state.roundIndex,
      state.players.length
    );
    const { nextIndex, wrappedCycle } = findNextAlivePlayerIndex(
      state.players,
      state.activePlayerIndex,
      starterIndex
    );

    const resetTimer = state.timer
      ? {
          remainingSeconds: state.timer.totalSeconds,
          totalSeconds: state.timer.totalSeconds,
          running: false
        }
      : null;

    return {
      ...state,
      placedItems: updatedPlaced,
      remainingItems: rest,
      currentItem: nextItem,
      candidateSlotIndex: null,
      lastPlacementCorrect: null,
      activePlayerIndex: nextIndex,
      timer: resetTimer,
      turnCycle: wrappedCycle ? state.turnCycle + 1 : state.turnCycle,
      turnsTakenInCycle: wrappedCycle ? 0 : state.turnsTakenInCycle + 1,
      phase: 'PLACING'
    };
  }

  // Round is over (either scale is completed or no one has a life left):
  // Place any remaining unplaced items sorted on the scale for the final summary view
  let finalPlaced = updatedPlaced;
  for (const unplaced of rest) {
    finalPlaced = insertItemSorted(finalPlaced, unplaced, null);
  }

  const awards = computeScaleRoundAwards(
    state.players,
    state.eliminationCycleByPlayerId
  );
  const awardMap = new Map(awards.map((a) => [a.playerId, a.pointsAwarded]));

  const updatedPlayers = state.players.map((p) => ({
    ...p,
    score: p.score + (awardMap.get(p.id) ?? 0)
  }));

  const hasMoreRounds = state.roundIndex + 1 < state.data.rounds.length;
  return {
    ...state,
    players: updatedPlayers,
    placedItems: finalPlaced,
    remainingItems: [],
    currentItem: null,
    candidateSlotIndex: null,
    lastPlacementCorrect: null,
    lastRoundResults: awards,
    timer: null,
    phase: hasMoreRounds ? 'ROUND_SUMMARY' : 'FINISHED'
  };
}

export function passScaleTurnTimeout(
  state: ScaleSessionState
): ScaleSessionState {
  if (state.phase === 'ROUND_SUMMARY' || state.phase === 'FINISHED') return state;

  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer) return state;

  const eliminationCycleByPlayerId = { ...state.eliminationCycleByPlayerId };
  const players = state.players.map((p, idx) => {
    if (idx !== state.activePlayerIndex) return p;
    const nextLives = Math.max(0, p.lives - 1);
    const eliminated = nextLives === 0;
    if (eliminated && !p.eliminated) {
      eliminationCycleByPlayerId[p.id] = state.turnCycle;
    }
    return {
      ...p,
      lives: nextLives,
      eliminated
    };
  });

  const aliveCount = players.filter((p) => !p.eliminated && p.lives > 0).length;

  if (aliveCount === 0) {
    // Everyone eliminated! Finish the round and auto-place all remaining items
    let finalPlaced = state.placedItems;
    for (const unplaced of state.remainingItems) {
      finalPlaced = insertItemSorted(finalPlaced, unplaced, null);
    }
    const awards = computeScaleRoundAwards(players, eliminationCycleByPlayerId);
    const awardMap = new Map(awards.map((a) => [a.playerId, a.pointsAwarded]));
    const updatedPlayers = players.map((p) => ({
      ...p,
      score: p.score + (awardMap.get(p.id) ?? 0)
    }));
    const hasMoreRounds = state.roundIndex + 1 < state.data.rounds.length;
    return {
      ...state,
      players: updatedPlayers,
      eliminationCycleByPlayerId,
      placedItems: finalPlaced,
      remainingItems: [],
      currentItem: null,
      candidateSlotIndex: null,
      lastPlacementCorrect: null,
      lastRoundResults: awards,
      timer: null,
      phase: hasMoreRounds ? 'ROUND_SUMMARY' : 'FINISHED'
    };
  }

  // Next alive player's turn
  const starterIndex = getScaleRoundStarterIndex(
    state.roundIndex,
    players.length
  );
  const { nextIndex, wrappedCycle } = findNextAlivePlayerIndex(
    players,
    state.activePlayerIndex,
    starterIndex
  );

  const resetTimer = state.timer
    ? {
        remainingSeconds: state.timer.totalSeconds,
        totalSeconds: state.timer.totalSeconds,
        running: false
      }
    : null;

  return {
    ...state,
    players,
    eliminationCycleByPlayerId,
    activePlayerIndex: nextIndex,
    candidateSlotIndex: null,
    lastPlacementCorrect: null,
    timer: resetTimer,
    turnCycle: wrappedCycle ? state.turnCycle + 1 : state.turnCycle,
    turnsTakenInCycle: wrappedCycle ? 0 : state.turnsTakenInCycle + 1,
    phase: 'PLACING'
  };
}

export function startNextScaleRound(
  state: ScaleSessionState,
  rng: () => number = Math.random
): ScaleSessionState {
  const nextRoundIndex = state.roundIndex + 1;
  const nextRound = state.data.rounds[nextRoundIndex];
  if (!nextRound) {
    return { ...state, phase: 'FINISHED' };
  }

  const { anchor, remaining } = setupRoundItems(nextRound.items);
  const crowdItemOrder = shuffleScaleItemIds(remaining, rng);
  const currentItem =
    getOrderedScaleRemainingItems({
      remainingItems: remaining,
      randomizeCrowdOrder: state.randomizeCrowdOrder,
      crowdItemOrder
    })[0] ?? null;
  const livesPerRound = state.startingLivesPerRound;

  const resetPlayers = state.players.map((p) => ({
    ...p,
    lives: livesPerRound,
    maxLives: livesPerRound,
    eliminated: false
  }));

  const resetTimer = state.timer
    ? {
        remainingSeconds: state.timer.totalSeconds,
        totalSeconds: state.timer.totalSeconds,
        running: false
      }
    : null;

  return {
    ...state,
    players: resetPlayers,
    roundIndex: nextRoundIndex,
    crowdItemOrder,
    activePlayerIndex: getScaleRoundStarterIndex(
      nextRoundIndex,
      resetPlayers.length
    ),
    turnCycle: 1,
    turnsTakenInCycle: 0,
    eliminationCycleByPlayerId: {},
    lastRoundResults: null,
    timer: resetTimer,
    placedItems: anchor ? [anchor] : [],
    remainingItems: remaining,
    currentItem,
    candidateSlotIndex: null,
    lastPlacementCorrect: null,
    phase: currentItem ? 'PLACING' : 'ROUND_SUMMARY'
  };
}

