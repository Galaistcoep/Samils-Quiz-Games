import type {
  JeopardySessionState,
  SessionPlayer
} from '@shared/game-state';
import type {
  JeopardyBoard,
  JeopardyClue,
  JeopardyQuizData,
  MediaAssetRef
} from '@shared/schema';

export function createJeopardySession(
  quizId: string,
  quizTitle: string,
  data: JeopardyQuizData,
  mediaMap: Record<string, MediaAssetRef>,
  roster: Array<{ id: string; name: string; color: string; avatar: string }>
): JeopardySessionState {
  const players: SessionPlayer[] = roster.map((p) => ({
    ...p,
    score: 0,
    lives: 1,
    maxLives: 1,
    eliminated: false
  }));

  return {
    mode: 'jeopardy',
    quizId,
    quizTitle,
    data,
    mediaMap,
    players,
    chooserPlayerId: players[0]?.id ?? null,
    boardIndex: 0,
    playedClueIds: [],
    activeClue: null,
    timer: null,
    phase: 'BOARD'
  };
}

export function getCurrentJeopardyBoard(
  state: JeopardySessionState
): JeopardyBoard {
  return state.data.boards[state.boardIndex] ?? state.data.boards[0];
}

export function findJeopardyClue(
  data: JeopardyQuizData,
  boardIndex: number,
  categoryId: string,
  clueId: string
): { categoryName: string; clue: JeopardyClue } | null {
  const board = data.boards[boardIndex] ?? data.boards[0];
  if (!board) return null;
  const category = board.categories.find((c) => c.id === categoryId);
  if (!category) return null;
  const clue = category.clues.find((cl) => cl.id === clueId);
  if (!clue) return null;
  return { categoryName: category.name, clue };
}

export function getJeopardyBuzzerPoints(effectivePoints: number): number {
  return Math.max(0, Math.round(effectivePoints / 2));
}

export function advanceJeopardyTurnPlayerId(
  players: SessionPlayer[],
  currentPlayerId: string | null
): string | null {
  if (players.length === 0) return null;
  const idx = players.findIndex((p) => p.id === currentPlayerId);
  if (idx === -1) return players[0].id;
  return players[(idx + 1) % players.length].id;
}

export function selectJeopardyClue(
  state: JeopardySessionState,
  categoryId: string,
  clueId: string
): JeopardySessionState {
  const found = findJeopardyClue(
    state.data,
    state.boardIndex,
    categoryId,
    clueId
  );
  if (!found) return state;

  const timerSecs = state.data.settings.timerSeconds;
  const turnPlayerId = state.chooserPlayerId ?? state.players[0]?.id ?? null;

  return {
    ...state,
    phase: 'CLUE',
    activeClue: {
      categoryId,
      clueId,
      effectivePoints: found.clue.points,
      stage: 'TURN_ATTEMPT',
      turnPlayerId,
      activeBuzzerPlayerId: null,
      answerRevealed: false,
      attemptedPlayerIds: [],
      awardedPlayerId: null
    },
    timer: timerSecs
      ? { remainingSeconds: timerSecs, totalSeconds: timerSecs, running: true }
      : null
  };
}

export function setJeopardyEffectivePoints(
  state: JeopardySessionState,
  points: number
): JeopardySessionState {
  if (!state.activeClue) return state;
  return {
    ...state,
    activeClue: {
      ...state.activeClue,
      effectivePoints: Math.max(0, Math.round(points))
    }
  };
}

export function selectJeopardyBuzzerPlayer(
  state: JeopardySessionState,
  playerId: string
): JeopardySessionState {
  if (!state.activeClue) return state;
  if (state.activeClue.stage === 'RESOLVED') return state;
  if (state.activeClue.attemptedPlayerIds.includes(playerId)) return state;

  const timerSecs = state.data.settings.timerSeconds;
  return {
    ...state,
    activeClue: {
      ...state.activeClue,
      stage: 'BUZZER_ATTEMPT',
      activeBuzzerPlayerId: playerId
    },
    timer: timerSecs
      ? { remainingSeconds: timerSecs, totalSeconds: timerSecs, running: true }
      : state.timer
  };
}

export function cancelJeopardyBuzzerSelection(
  state: JeopardySessionState
): JeopardySessionState {
  if (!state.activeClue || state.activeClue.stage !== 'BUZZER_ATTEMPT') {
    return state;
  }
  return {
    ...state,
    activeClue: {
      ...state.activeClue,
      stage: 'BUZZER_OPEN',
      activeBuzzerPlayerId: null
    },
    timer: state.timer ? { ...state.timer, running: false } : null
  };
}

export function passJeopardyTurnTimeout(
  state: JeopardySessionState
): JeopardySessionState {
  if (!state.activeClue) return state;

  const targetId =
    state.activeClue.stage === 'TURN_ATTEMPT'
      ? state.activeClue.turnPlayerId
      : state.activeClue.activeBuzzerPlayerId;

  if (!targetId) {
    return {
      ...state,
      activeClue: {
        ...state.activeClue,
        stage: 'BUZZER_OPEN',
        activeBuzzerPlayerId: null
      },
      timer: state.timer ? { ...state.timer, running: false } : null
    };
  }

  // Timeout acts as a failed attempt (deducts points if deductOnWrong is enabled) and opens the buzzer
  return judgeJeopardyAttempt(state, targetId, false);
}

export function judgeJeopardyAttempt(
  state: JeopardySessionState,
  playerId: string,
  isCorrect: boolean
): JeopardySessionState {
  if (!state.activeClue) return state;

  const isTurnAttempt =
    state.activeClue.stage === 'TURN_ATTEMPT' &&
    state.activeClue.turnPlayerId === playerId &&
    state.activeClue.attemptedPlayerIds.length === 0;

  const pts = isTurnAttempt
    ? state.activeClue.effectivePoints
    : getJeopardyBuzzerPoints(state.activeClue.effectivePoints);

  const attempted = state.activeClue.attemptedPlayerIds.includes(playerId)
    ? state.activeClue.attemptedPlayerIds
    : [...state.activeClue.attemptedPlayerIds, playerId];

  if (isCorrect) {
    const players = state.players.map((p) =>
      p.id === playerId ? { ...p, score: p.score + pts } : p
    );
    return {
      ...state,
      players,
      activeClue: {
        ...state.activeClue,
        stage: 'RESOLVED',
        activeBuzzerPlayerId: null,
        attemptedPlayerIds: attempted,
        awardedPlayerId: playerId,
        answerRevealed: true
      },
      timer: state.timer ? { ...state.timer, running: false } : null
    };
  }

  const deduct = state.data.settings.deductOnWrong;
  const players = state.players.map((p) =>
    p.id === playerId ? { ...p, score: deduct ? p.score - pts : p.score } : p
  );

  const everyoneAttempted = state.players.every((p) =>
    attempted.includes(p.id)
  );

  return {
    ...state,
    players,
    activeClue: {
      ...state.activeClue,
      stage: everyoneAttempted ? 'RESOLVED' : 'BUZZER_OPEN',
      activeBuzzerPlayerId: null,
      attemptedPlayerIds: attempted
    },
    timer: state.timer ? { ...state.timer, running: false } : null
  };
}

export function revealJeopardyAnswer(
  state: JeopardySessionState
): JeopardySessionState {
  if (!state.activeClue) return state;
  return {
    ...state,
    activeClue: {
      ...state.activeClue,
      stage: 'RESOLVED',
      activeBuzzerPlayerId: null,
      answerRevealed: true
    },
    timer: state.timer ? { ...state.timer, running: false } : null
  };
}

export function completeJeopardyClue(
  state: JeopardySessionState
): JeopardySessionState {
  if (!state.activeClue) return state;

  const playedSet = new Set(state.playedClueIds);
  playedSet.add(state.activeClue.clueId);
  const playedClueIds = Array.from(playedSet);

  const currentBoard = getCurrentJeopardyBoard(state);
  const boardClueIds = currentBoard.categories.flatMap((cat) =>
    cat.clues.map((cl) => cl.id)
  );
  const boardFinished =
    boardClueIds.length > 0 && boardClueIds.every((id) => playedSet.has(id));

  const hasNextBoard = state.boardIndex + 1 < state.data.boards.length;

  let nextPhase: JeopardySessionState['phase'] = 'BOARD';
  if (boardFinished) {
    nextPhase = hasNextBoard ? 'BOARD_SUMMARY' : 'FINISHED';
  }

  // Rotate turn to the next player in sequence
  const nextChooserId = advanceJeopardyTurnPlayerId(
    state.players,
    state.activeClue.turnPlayerId ?? state.chooserPlayerId
  );

  return {
    ...state,
    chooserPlayerId: nextChooserId,
    playedClueIds,
    activeClue: null,
    timer: null,
    phase: nextPhase
  };
}

export function startNextJeopardyBoard(
  state: JeopardySessionState
): JeopardySessionState {
  if (state.boardIndex + 1 >= state.data.boards.length) {
    return {
      ...state,
      activeClue: null,
      timer: null,
      phase: 'FINISHED'
    };
  }

  return {
    ...state,
    boardIndex: state.boardIndex + 1,
    activeClue: null,
    timer: null,
    phase: 'BOARD'
  };
}

export function switchJeopardyBoard(
  state: JeopardySessionState,
  targetBoardIndex: number
): JeopardySessionState {
  if (targetBoardIndex < 0 || targetBoardIndex >= state.data.boards.length) {
    return state;
  }
  return {
    ...state,
    boardIndex: targetBoardIndex,
    activeClue: null,
    timer: null,
    phase: 'BOARD'
  };
}

export function cancelJeopardyClue(
  state: JeopardySessionState
): JeopardySessionState {
  return {
    ...state,
    activeClue: null,
    timer: null,
    phase: 'BOARD'
  };
}

export function toggleJeopardyTilePlayed(
  state: JeopardySessionState,
  clueId: string
): JeopardySessionState {
  const exists = state.playedClueIds.includes(clueId);
  const playedClueIds = exists
    ? state.playedClueIds.filter((id) => id !== clueId)
    : [...state.playedClueIds, clueId];

  return {
    ...state,
    playedClueIds
  };
}
