import type {
  JeopardySessionState,
  SessionPlayer
} from '@shared/game-state';
import type { JeopardyClue, JeopardyQuizData, MediaAssetRef } from '@shared/schema';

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
    playedClueIds: [],
    activeClue: null,
    timer: null,
    phase: 'BOARD'
  };
}

export function findJeopardyClue(
  data: JeopardyQuizData,
  categoryId: string,
  clueId: string
): { categoryName: string; clue: JeopardyClue } | null {
  const category = data.categories.find((c) => c.id === categoryId);
  if (!category) return null;
  const clue = category.clues.find((cl) => cl.id === clueId);
  if (!clue) return null;
  return { categoryName: category.name, clue };
}

export function selectJeopardyClue(
  state: JeopardySessionState,
  categoryId: string,
  clueId: string
): JeopardySessionState {
  const found = findJeopardyClue(state.data, categoryId, clueId);
  if (!found) return state;

  const timerSecs = state.data.settings.timerSeconds;
  return {
    ...state,
    phase: 'CLUE',
    activeClue: {
      categoryId,
      clueId,
      effectivePoints: found.clue.isBonus ? found.clue.points * 2 : found.clue.points,
      bonusRevealed: Boolean(found.clue.isBonus),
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

export function judgeJeopardyAttempt(
  state: JeopardySessionState,
  playerId: string,
  isCorrect: boolean
): JeopardySessionState {
  if (!state.activeClue) return state;

  const pts = state.activeClue.effectivePoints;

  if (isCorrect) {
    const players = state.players.map((p) =>
      p.id === playerId ? { ...p, score: p.score + pts } : p
    );
    return {
      ...state,
      players,
      chooserPlayerId: playerId,
      activeClue: {
        ...state.activeClue,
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
  const attempted = state.activeClue.attemptedPlayerIds.includes(playerId)
    ? state.activeClue.attemptedPlayerIds
    : [...state.activeClue.attemptedPlayerIds, playerId];

  return {
    ...state,
    players,
    activeClue: {
      ...state.activeClue,
      attemptedPlayerIds: attempted
    }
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

  const totalClues = state.data.categories.reduce(
    (sum, cat) => sum + cat.clues.length,
    0
  );
  const allPlayed = totalClues > 0 && playedClueIds.length >= totalClues;

  return {
    ...state,
    playedClueIds,
    activeClue: null,
    timer: null,
    phase: allPlayed ? 'FINISHED' : 'BOARD'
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

