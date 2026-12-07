import type {
  SessionPlayer,
  Top100CorrectGuess,
  Top100ListResultEntry,
  Top100SessionState,
  Top100WrongGuess
} from '@shared/game-state';
import type {
  MediaAssetRef,
  Top100Entry,
  Top100List,
  Top100QuizData
} from '@shared/schema';

export interface Top100SearchMatch {
  entry: Top100Entry;
  alreadyGuessed: boolean;
  points: number;
}

function createUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `t100-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Computes points for a correctly guessed Top 100 entry.
 * Normal mode: #1 = listSize pts ... #N = 1 pt.
 * Reversed mode: #1 = 1 pt ... #N = listSize pts.
 */
export function calculateTop100Points(
  rank: number,
  listSize: number,
  reversePoints: boolean
): number {
  const safeSize = Math.max(1, Math.round(listSize));
  const clampedRank = Math.max(1, Math.min(safeSize, Math.round(rank)));
  return reversePoints ? clampedRank : safeSize + 1 - clampedRank;
}

/**
 * Picks a random player who has not opened an earlier Top 100 list in this match.
 * When all players have opened once, resets the pool while avoiding an immediate repeat.
 */
export function pickNextFirstGuesser(
  players: SessionPlayer[],
  usedFirstGuesserIds: string[],
  previousStarterId: string | null,
  rng: () => number = Math.random
): {
  playerId: string | null;
  playerIndex: number;
  nextUsedIds: string[];
} {
  if (players.length === 0) {
    return {
      playerId: null,
      playerIndex: 0,
      nextUsedIds: usedFirstGuesserIds
    };
  }

  const eligible = players.filter((p) => !usedFirstGuesserIds.includes(p.id));
  if (eligible.length > 0) {
    const pickIdx = Math.min(
      eligible.length - 1,
      Math.max(0, Math.floor(rng() * eligible.length))
    );
    const chosen = eligible[pickIdx];
    const playerIndex = players.findIndex((p) => p.id === chosen.id);
    return {
      playerId: chosen.id,
      playerIndex: playerIndex >= 0 ? playerIndex : 0,
      nextUsedIds: [...usedFirstGuesserIds, chosen.id]
    };
  }

  const resetPool =
    players.length > 1 && previousStarterId
      ? players.filter((p) => p.id !== previousStarterId)
      : players;
  const pickIdx = Math.min(
    resetPool.length - 1,
    Math.max(0, Math.floor(rng() * resetPool.length))
  );
  const chosen = resetPool[pickIdx];
  const playerIndex = players.findIndex((p) => p.id === chosen.id);
  return {
    playerId: chosen.id,
    playerIndex: playerIndex >= 0 ? playerIndex : 0,
    nextUsedIds: [chosen.id]
  };
}

export function createTop100Session(
  quizId: string,
  quizTitle: string,
  data: Top100QuizData,
  mediaMap: Record<string, MediaAssetRef>,
  roster: Array<{ id: string; name: string; color: string; avatar: string }>,
  guessesPerPlayerOverride?: number,
  rng: () => number = Math.random
): Top100SessionState {
  const players: SessionPlayer[] = roster.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    avatar: p.avatar,
    score: 0,
    lives: 1,
    maxLives: 1,
    eliminated: false
  }));

  const guessesPerPlayer = Math.max(
    1,
    Math.min(100, guessesPerPlayerOverride ?? data.settings?.guessesPerPlayer ?? 10)
  );
  const showWrongGuessesOnCrowd =
    data.settings?.showWrongGuessesByDefault ?? true;

  let firstGuesserPlayerId: string | null = players[0]?.id ?? null;
  let activePlayerIndex = 0;
  let usedFirstGuesserIds: string[] = firstGuesserPlayerId
    ? [firstGuesserPlayerId]
    : [];

  if (data.lists.length > 1 && players.length > 0) {
    const picked = pickNextFirstGuesser(players, [], null, rng);
    firstGuesserPlayerId = picked.playerId;
    activePlayerIndex = picked.playerIndex;
    usedFirstGuesserIds = picked.nextUsedIds;
  }

  return {
    mode: 'top_100',
    quizId,
    quizTitle,
    data,
    mediaMap,
    players,
    guessesPerPlayer,
    listIndex: 0,
    usedFirstGuesserIds,
    firstGuesserPlayerId,
    activePlayerIndex,
    guessRound: 1,
    turnsCompletedInCurrentList: 0,
    guessedByEntryId: {},
    wrongGuesses: [],
    showWrongGuessesOnCrowd,
    showDetailsOnCrowd: true,
    lastActionFeedback: null,
    lastListResults: null,
    timer: null,
    phase: data.lists.length > 0 ? 'PLAYING' : 'FINISHED'
  };
}

export function normalizeTop100SearchText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchTop100Entries(
  list: Top100List,
  query: string,
  guessedByEntryId: Record<string, Top100CorrectGuess>
): Top100SearchMatch[] {
  const ordered = [...list.items].sort((a, b) => a.rank - b.rank);
  const trimmed = query.trim();

  if (!trimmed) {
    return ordered.map((entry) => ({
      entry,
      alreadyGuessed: Boolean(guessedByEntryId[entry.id]),
      points: calculateTop100Points(
        entry.rank,
        list.items.length,
        list.reversePoints
      )
    }));
  }

  const normQuery = normalizeTop100SearchText(trimmed);
  const numericQuery = trimmed.replace(/^#/, '');
  const isNumericQuery = /^\d+$/.test(numericQuery);

  if (!normQuery && !isNumericQuery) {
    return [];
  }

  const scored: Array<{ priority: number; match: Top100SearchMatch }> = [];

  for (const entry of ordered) {
    const normLabel = normalizeTop100SearchText(entry.label);
    const normDetail = entry.detail
      ? normalizeTop100SearchText(entry.detail)
      : '';
    const normAliases = (entry.aliases ?? []).map(normalizeTop100SearchText);
    const rankStr = String(entry.rank);

    let priority: number | null = null;

    if (normLabel === normQuery || normAliases.some((a) => a === normQuery)) {
      priority = 0;
    } else if (isNumericQuery && rankStr === numericQuery) {
      priority = 1;
    } else if (
      normLabel.startsWith(normQuery) ||
      normAliases.some((a) => a.startsWith(normQuery))
    ) {
      priority = 2;
    } else if (
      normLabel.includes(normQuery) ||
      normDetail.includes(normQuery) ||
      normAliases.some((a) => a.includes(normQuery)) ||
      (isNumericQuery && rankStr.startsWith(numericQuery))
    ) {
      priority = 3;
    }

    if (priority !== null) {
      scored.push({
        priority,
        match: {
          entry,
          alreadyGuessed: Boolean(guessedByEntryId[entry.id]),
          points: calculateTop100Points(
            entry.rank,
            list.items.length,
            list.reversePoints
          )
        }
      });
    }
  }

  scored.sort(
    (a, b) => a.priority - b.priority || a.match.entry.rank - b.match.entry.rank
  );
  return scored.map((s) => s.match);
}

export function getRemainingGuessesByPlayer(
  state: Top100SessionState
): Record<string, number> {
  const n = state.players.length;
  if (n === 0) return {};

  const starterIdxRaw = state.firstGuesserPlayerId
    ? state.players.findIndex((p) => p.id === state.firstGuesserPlayerId)
    : 0;
  const starterIdx = starterIdxRaw >= 0 ? starterIdxRaw : 0;

  const result: Record<string, number> = {};
  for (let i = 0; i < n; i += 1) {
    const rel = (i - starterIdx + n) % n;
    const taken = Math.min(
      state.guessesPerPlayer,
      Math.floor((state.turnsCompletedInCurrentList + (n - 1 - rel)) / n)
    );
    result[state.players[i].id] = Math.max(0, state.guessesPerPlayer - taken);
  }
  return result;
}

export function computeTop100ListResults(
  state: Top100SessionState
): Top100ListResultEntry[] {
  const hitsByPlayer: Record<string, { hits: number; points: number }> = {};
  for (const guess of Object.values(state.guessedByEntryId)) {
    const prev = hitsByPlayer[guess.playerId] ?? { hits: 0, points: 0 };
    hitsByPlayer[guess.playerId] = {
      hits: prev.hits + 1,
      points: prev.points + guess.pointsAwarded
    };
  }

  const missesByPlayer: Record<string, number> = {};
  for (const miss of state.wrongGuesses) {
    missesByPlayer[miss.playerId] = (missesByPlayer[miss.playerId] ?? 0) + 1;
  }

  return state.players
    .map((p) => {
      const hitStat = hitsByPlayer[p.id] ?? { hits: 0, points: 0 };
      return {
        playerId: p.id,
        playerName: p.name,
        avatar: p.avatar,
        color: p.color,
        listPoints: hitStat.points,
        hits: hitStat.hits,
        misses: missesByPlayer[p.id] ?? 0,
        totalScore: p.score
      };
    })
    .sort((a, b) => b.listPoints - a.listPoints || b.totalScore - a.totalScore);
}

export function finishCurrentTop100List(
  state: Top100SessionState
): Top100SessionState {
  if (state.phase === 'FINISHED') return state;
  const hasMoreLists = state.listIndex + 1 < state.data.lists.length;
  return {
    ...state,
    lastListResults: computeTop100ListResults(state),
    phase: hasMoreLists ? 'LIST_SUMMARY' : 'FINISHED'
  };
}

export function advanceTop100Turn(
  state: Top100SessionState
): Top100SessionState {
  const n = state.players.length;
  const nextTurns = state.turnsCompletedInCurrentList + 1;
  const totalTurns = n * state.guessesPerPlayer;
  const currentList = state.data.lists[state.listIndex];
  const allGuessed = Boolean(
    currentList &&
      Object.keys(state.guessedByEntryId).length >= currentList.items.length
  );

  if (n === 0 || nextTurns >= totalTurns || allGuessed) {
    return finishCurrentTop100List({
      ...state,
      turnsCompletedInCurrentList: nextTurns
    });
  }

  return {
    ...state,
    turnsCompletedInCurrentList: nextTurns,
    activePlayerIndex: (state.activePlayerIndex + 1) % n,
    guessRound: Math.floor(nextTurns / n) + 1
  };
}

export function submitTop100CorrectGuess(
  state: Top100SessionState,
  entryId: string
): Top100SessionState {
  if (state.phase !== 'PLAYING') return state;
  const activePlayer = state.players[state.activePlayerIndex];
  const currentList = state.data.lists[state.listIndex];
  if (!activePlayer || !currentList) return state;

  if (state.guessedByEntryId[entryId]) return state;

  const entry = currentList.items.find((item) => item.id === entryId);
  if (!entry) return state;

  const pointsAwarded = calculateTop100Points(
    entry.rank,
    currentList.items.length,
    currentList.reversePoints
  );

  const guessRecord: Top100CorrectGuess = {
    entryId: entry.id,
    rank: entry.rank,
    label: entry.label,
    detail: entry.detail,
    pointsAwarded,
    playerId: activePlayer.id,
    guessRound: state.guessRound,
    orderGuessed: Object.keys(state.guessedByEntryId).length + 1
  };

  const players = state.players.map((p, idx) =>
    idx === state.activePlayerIndex ? { ...p, score: p.score + pointsAwarded } : p
  );

  return advanceTop100Turn({
    ...state,
    players,
    guessedByEntryId: {
      ...state.guessedByEntryId,
      [entry.id]: guessRecord
    },
    lastActionFeedback: {
      kind: 'hit',
      playerId: activePlayer.id,
      text: entry.label,
      rank: entry.rank,
      pointsAwarded
    }
  });
}

export function submitTop100WrongGuess(
  state: Top100SessionState,
  guessText: string
): Top100SessionState {
  if (state.phase !== 'PLAYING') return state;
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer) return state;

  const text = guessText.trim() || 'Fehlversuch';
  const wrongRecord: Top100WrongGuess = {
    id: createUid(),
    text,
    playerId: activePlayer.id,
    guessRound: state.guessRound
  };

  return advanceTop100Turn({
    ...state,
    wrongGuesses: [...state.wrongGuesses, wrongRecord],
    lastActionFeedback: {
      kind: 'miss',
      playerId: activePlayer.id,
      text,
      rank: null,
      pointsAwarded: 0
    }
  });
}

export function toggleTop100WrongGuessesOnCrowd(
  state: Top100SessionState
): Top100SessionState {
  return {
    ...state,
    showWrongGuessesOnCrowd: !state.showWrongGuessesOnCrowd
  };
}

export function toggleTop100DetailsOnCrowd(
  state: Top100SessionState
): Top100SessionState {
  return {
    ...state,
    showDetailsOnCrowd: !state.showDetailsOnCrowd
  };
}

export function startNextTop100List(
  state: Top100SessionState,
  rng: () => number = Math.random
): Top100SessionState {
  const nextListIndex = state.listIndex + 1;
  if (nextListIndex >= state.data.lists.length) {
    return {
      ...state,
      phase: 'FINISHED'
    };
  }

  const picked = pickNextFirstGuesser(
    state.players,
    state.usedFirstGuesserIds,
    state.firstGuesserPlayerId,
    rng
  );

  return {
    ...state,
    listIndex: nextListIndex,
    usedFirstGuesserIds: picked.nextUsedIds,
    firstGuesserPlayerId: picked.playerId,
    activePlayerIndex: picked.playerIndex,
    guessRound: 1,
    turnsCompletedInCurrentList: 0,
    guessedByEntryId: {},
    wrongGuesses: [],
    lastActionFeedback: null,
    lastListResults: null,
    phase: 'PLAYING'
  };
}
