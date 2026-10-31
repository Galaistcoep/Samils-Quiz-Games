import type {
  SessionPlayer,
  WeakestLinkRoundStat,
  WeakestLinkSessionState
} from '@shared/game-state';
import type { MediaAssetRef, WeakestLinkQuizData } from '@shared/schema';

function createEmptyRoundStats(
  players: SessionPlayer[]
): Record<string, WeakestLinkRoundStat> {
  const stats: Record<string, WeakestLinkRoundStat> = {};
  for (const p of players) {
    stats[p.id] = { correct: 0, wrong: 0, votes: 0 };
  }
  return stats;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getNextSurvivingPlayerId(
  players: SessionPlayer[],
  currentPlayerId: string | null
): string | null {
  const survivors = players.filter((p) => !p.eliminated && p.lives > 0);
  if (survivors.length === 0) return null;
  if (!currentPlayerId) return survivors[0].id;

  const currentIdx = players.findIndex((p) => p.id === currentPlayerId);
  if (currentIdx === -1) return survivors[0].id;

  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = players[(currentIdx + offset) % players.length];
    if (!candidate.eliminated && candidate.lives > 0) {
      return candidate.id;
    }
  }
  return survivors[0].id;
}

export function createWeakestLinkSession(
  quizId: string,
  quizTitle: string,
  data: WeakestLinkQuizData,
  mediaMap: Record<string, MediaAssetRef>,
  roster: Array<{ id: string; name: string; color: string; avatar: string }>,
  overrideLives?: number
): WeakestLinkSessionState {
  const startingLives = overrideLives ?? data.settings.defaultLives;
  const players: SessionPlayer[] = roster.map((p) => ({
    ...p,
    score: 0,
    lives: startingLives,
    maxLives: startingLives,
    eliminated: false
  }));

  const orderedQuestions = data.settings.shuffleQuestions
    ? shuffleArray(data.questions)
    : [...data.questions];

  const roundSecs = data.settings.roundDurationSeconds;

  return {
    mode: 'weakest_link',
    quizId,
    quizTitle,
    data,
    mediaMap,
    players,
    activePlayerId: players[0]?.id ?? null,
    roundNumber: 1,
    questionCursor: 0,
    orderedQuestions,
    showQuestionOnCrowd: true,
    answerRevealed: false,
    roundStats: createEmptyRoundStats(players),
    lastLifeLostPlayerId: null,
    timer: roundSecs
      ? { remainingSeconds: roundSecs, totalSeconds: roundSecs, running: false }
      : null,
    phase: 'QUESTIONING'
  };
}

export function answerWeakestLinkQuestion(
  state: WeakestLinkSessionState,
  isCorrect: boolean
): WeakestLinkSessionState {
  if (state.phase !== 'QUESTIONING' || !state.activePlayerId) return state;

  const activeId = state.activePlayerId;
  const prevStat = state.roundStats[activeId] ?? { correct: 0, wrong: 0, votes: 0 };

  const updatedStats: Record<string, WeakestLinkRoundStat> = {
    ...state.roundStats,
    [activeId]: {
      ...prevStat,
      correct: isCorrect ? prevStat.correct + 1 : prevStat.correct,
      wrong: !isCorrect ? prevStat.wrong + 1 : prevStat.wrong
    }
  };

  const players = state.players.map((p) =>
    p.id === activeId && isCorrect ? { ...p, score: p.score + 1 } : p
  );

  const nextCursor =
    state.orderedQuestions.length > 0
      ? (state.questionCursor + 1) % state.orderedQuestions.length
      : 0;

  return {
    ...state,
    players,
    roundStats: updatedStats,
    questionCursor: nextCursor,
    activePlayerId: getNextSurvivingPlayerId(players, activeId),
    answerRevealed: false
  };
}

export function skipWeakestLinkQuestion(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  if (state.orderedQuestions.length === 0) return state;
  return {
    ...state,
    questionCursor: (state.questionCursor + 1) % state.orderedQuestions.length,
    answerRevealed: false
  };
}

export function setWeakestLinkAnswerRevealed(
  state: WeakestLinkSessionState,
  revealed: boolean
): WeakestLinkSessionState {
  return {
    ...state,
    answerRevealed: revealed
  };
}

export function setWeakestLinkShowQuestionOnCrowd(
  state: WeakestLinkSessionState,
  show: boolean
): WeakestLinkSessionState {
  return {
    ...state,
    showQuestionOnCrowd: show
  };
}

export function startWeakestLinkVoting(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  return {
    ...state,
    phase: 'VOTING',
    answerRevealed: false,
    timer: state.timer ? { ...state.timer, running: false } : null
  };
}

export function adjustWeakestLinkVote(
  state: WeakestLinkSessionState,
  playerId: string,
  delta: number
): WeakestLinkSessionState {
  const prev = state.roundStats[playerId] ?? { correct: 0, wrong: 0, votes: 0 };
  return {
    ...state,
    roundStats: {
      ...state.roundStats,
      [playerId]: {
        ...prev,
        votes: Math.max(0, prev.votes + delta)
      }
    }
  };
}

export function deductWeakestLinkLife(
  state: WeakestLinkSessionState,
  loserPlayerId: string
): WeakestLinkSessionState {
  const players = state.players.map((p) => {
    if (p.id !== loserPlayerId) return p;
    const newLives = Math.max(0, p.lives - 1);
    return {
      ...p,
      lives: newLives,
      eliminated: newLives === 0
    };
  });

  return {
    ...state,
    players,
    lastLifeLostPlayerId: loserPlayerId,
    phase: 'LIFE_LOST'
  };
}

export function startNextWeakestLinkRound(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  const survivors = state.players.filter((p) => !p.eliminated && p.lives > 0);
  if (survivors.length <= 1) {
    return {
      ...state,
      phase: 'FINISHED',
      timer: null
    };
  }

  const roundSecs = state.data.settings.roundDurationSeconds;
  const nextStarter =
    getNextSurvivingPlayerId(state.players, state.lastLifeLostPlayerId) ??
    survivors[0].id;

  return {
    ...state,
    roundNumber: state.roundNumber + 1,
    activePlayerId: nextStarter,
    answerRevealed: false,
    roundStats: createEmptyRoundStats(state.players),
    lastLifeLostPlayerId: null,
    timer: roundSecs
      ? { remainingSeconds: roundSecs, totalSeconds: roundSecs, running: false }
      : null,
    phase: 'QUESTIONING'
  };
}

