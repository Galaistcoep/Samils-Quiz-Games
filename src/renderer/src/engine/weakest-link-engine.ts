import type {
  SessionPlayer,
  WeakestLinkAnsweredQuestionRecord,
  WeakestLinkRoundStat,
  WeakestLinkSessionState
} from '@shared/game-state';
import {
  BUILTIN_FINAL_QUESTIONS,
  BUILTIN_TIE_BREAKER_QUESTIONS,
  type MediaAssetRef,
  type WeakestLinkQuestion,
  type WeakestLinkQuizData,
  type WeakestLinkTieBreaker
} from '@shared/schema';

function createEmptyRoundStats(
  players: SessionPlayer[]
): Record<string, WeakestLinkRoundStat> {
  const stats: Record<string, WeakestLinkRoundStat> = {};
  for (const p of players) {
    stats[p.id] = { correct: 0, wrong: 0, votes: 0 };
  }
  return stats;
}

function createEmptyRoundAnswers(
  players: SessionPlayer[]
): Record<string, WeakestLinkAnsweredQuestionRecord[]> {
  const answers: Record<string, WeakestLinkAnsweredQuestionRecord[]> = {};
  for (const p of players) {
    answers[p.id] = [];
  }
  return answers;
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

export function getNextTurnPlayerId(
  players: SessionPlayer[],
  currentPlayerId: string | null,
  roundStats: Record<string, WeakestLinkRoundStat>,
  targetQuestionsPerPlayer: number
): string | null {
  const survivors = players.filter((p) => !p.eliminated && p.lives > 0);
  if (survivors.length === 0) return null;

  const needsQuestions = survivors.filter((p) => {
    const st = roundStats[p.id];
    const answered = (st?.correct ?? 0) + (st?.wrong ?? 0);
    return answered < targetQuestionsPerPlayer;
  });

  if (needsQuestions.length === 0) return null;
  if (!currentPlayerId) return needsQuestions[0].id;

  const currentIdx = players.findIndex((p) => p.id === currentPlayerId);
  if (currentIdx === -1) return needsQuestions[0].id;

  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = players[(currentIdx + offset) % players.length];
    if (
      !candidate.eliminated &&
      candidate.lives > 0 &&
      (roundStats[candidate.id]?.correct ?? 0) +
        (roundStats[candidate.id]?.wrong ?? 0) <
        targetQuestionsPerPlayer
    ) {
      return candidate.id;
    }
  }

  return needsQuestions[0].id;
}

export function createWeakestLinkSession(
  quizId: string,
  quizTitle: string,
  data: WeakestLinkQuizData,
  mediaMap: Record<string, MediaAssetRef>,
  roster: Array<{ id: string; name: string; color: string; avatar: string }>,
  overrideLives?: number,
  overrideQuestionsPerPlayer?: number
): WeakestLinkSessionState {
  const startingLives = overrideLives ?? data.settings.defaultLives;
  const questionsPerRoundPerPlayer =
    overrideQuestionsPerPlayer ?? data.settings.questionsPerRoundPerPlayer ?? 3;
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
    questionsPerRoundPerPlayer,
    questionCursor: 0,
    orderedQuestions,
    showQuestionOnCrowd: true,
    answerRevealed: false,
    roundStats: createEmptyRoundStats(players),
    roundAnswers: createEmptyRoundAnswers(players),
    votingInspectPlayerId: null,
    lastLifeLostPlayerId: null,
    tieBreaker: null,
    final: null,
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
  const currentQuestion = state.orderedQuestions[state.questionCursor] ?? null;

  const updatedStats: Record<string, WeakestLinkRoundStat> = {
    ...state.roundStats,
    [activeId]: {
      ...prevStat,
      correct: isCorrect ? prevStat.correct + 1 : prevStat.correct,
      wrong: !isCorrect ? prevStat.wrong + 1 : prevStat.wrong
    }
  };

  const prevRoundAnswers = state.roundAnswers ?? {};
  const prevPlayerAnswers = prevRoundAnswers[activeId] ?? [];
  const updatedRoundAnswers: Record<string, WeakestLinkAnsweredQuestionRecord[]> =
    currentQuestion
      ? {
          ...prevRoundAnswers,
          [activeId]: [
            ...prevPlayerAnswers,
            {
              questionId: currentQuestion.id,
              promptText: currentQuestion.promptText,
              answerText: currentQuestion.answerText,
              category: currentQuestion.category,
              isCorrect
            }
          ]
        }
      : prevRoundAnswers;

  const players = state.players.map((p) =>
    p.id === activeId && isCorrect ? { ...p, score: p.score + 1 } : p
  );

  const nextCursor =
    state.orderedQuestions.length > 0
      ? (state.questionCursor + 1) % state.orderedQuestions.length
      : 0;

  const targetPerPlayer =
    state.questionsPerRoundPerPlayer ??
    state.data.settings?.questionsPerRoundPerPlayer ??
    3;

  const survivors = players.filter((p) => !p.eliminated && p.lives > 0);
  const allCompleted =
    survivors.length > 0 &&
    survivors.every((p) => {
      const st = updatedStats[p.id];
      const answered = (st?.correct ?? 0) + (st?.wrong ?? 0);
      return answered >= targetPerPlayer;
    });

  if (allCompleted) {
    return {
      ...state,
      players,
      roundStats: updatedStats,
      roundAnswers: updatedRoundAnswers,
      votingInspectPlayerId: null,
      questionCursor: nextCursor,
      activePlayerId: null,
      answerRevealed: false,
      phase: 'VOTING',
      timer: state.timer ? { ...state.timer, running: false } : null
    };
  }

  const nextActiveId = getNextTurnPlayerId(
    players,
    activeId,
    updatedStats,
    targetPerPlayer
  );

  return {
    ...state,
    players,
    roundStats: updatedStats,
    roundAnswers: updatedRoundAnswers,
    questionCursor: nextCursor,
    activePlayerId: nextActiveId,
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
    votingInspectPlayerId: null,
    answerRevealed: false,
    timer: state.timer ? { ...state.timer, running: false } : null
  };
}

/**
 * Sets or clears the player whose round answers are highlighted in the VOTING popup on Crowd.
 */
export function setWeakestLinkVotingInspectPlayer(
  state: WeakestLinkSessionState,
  playerId: string | null
): WeakestLinkSessionState {
  if (state.phase !== 'VOTING') return state;
  return {
    ...state,
    votingInspectPlayerId: playerId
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
    votingInspectPlayerId: null,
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

  if (survivors.length === 2) {
    return startWeakestLinkFinal(state, survivors[0].id, survivors[1].id);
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
    roundAnswers: createEmptyRoundAnswers(state.players),
    votingInspectPlayerId: null,
    lastLifeLostPlayerId: null,
    tieBreaker: null,
    final: null,
    timer: roundSecs
      ? { remainingSeconds: roundSecs, totalSeconds: roundSecs, running: false }
      : null,
    phase: 'QUESTIONING'
  };
}

export function getTiedHighestVotedPlayerIds(
  players: SessionPlayer[],
  roundStats: Record<string, WeakestLinkRoundStat>
): string[] {
  const survivors = players.filter((p) => !p.eliminated && p.lives > 0);
  if (survivors.length < 2) return [];

  const maxVotes = Math.max(
    ...survivors.map((p) => roundStats[p.id]?.votes ?? 0)
  );

  const tied = survivors
    .filter((p) => (roundStats[p.id]?.votes ?? 0) === maxVotes)
    .map((p) => p.id);

  if (tied.length >= 2) return tied;
  return [];
}

export function getTieBreakerQuestionPool(
  data: WeakestLinkQuizData
): WeakestLinkTieBreaker[] {
  if (data.tieBreakers && data.tieBreakers.length > 0) {
    return data.tieBreakers;
  }
  return BUILTIN_TIE_BREAKER_QUESTIONS;
}

export function startWeakestLinkTieBreaker(
  state: WeakestLinkSessionState,
  participantIds?: string[]
): WeakestLinkSessionState {
  const survivors = state.players.filter((p) => !p.eliminated && p.lives > 0);
  let tied = participantIds && participantIds.length >= 2 ? participantIds : [];
  if (tied.length < 2) {
    tied = getTiedHighestVotedPlayerIds(state.players, state.roundStats);
  }
  if (tied.length < 2) {
    tied = survivors.map((p) => p.id);
  }

  const pool = getTieBreakerQuestionPool(state.data);
  const nextPoolIdx = (state.tieBreaker?.questionPoolIndex ?? 0) % pool.length;
  const q = pool[nextPoolIdx] ?? pool[0];

  const initialGuesses: Record<string, number | null> = {};
  for (const pid of tied) {
    initialGuesses[pid] = null;
  }

  return {
    ...state,
    phase: 'TIE_BREAKER',
    votingInspectPlayerId: null,
    timer: state.timer ? { ...state.timer, running: false } : null,
    tieBreaker: {
      tiedPlayerIds: tied,
      question: {
        id: q.id,
        promptText: q.promptText,
        correctNumericValue: q.correctNumericValue,
        unit: q.unit ?? ''
      },
      questionPoolIndex: (nextPoolIdx + 1) % pool.length,
      guesses: initialGuesses,
      revealed: false,
      winnerPlayerId: null,
      loserPlayerId: null
    }
  };
}

export function cycleWeakestLinkTieBreakerQuestion(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  if (!state.tieBreaker) return state;

  const pool = getTieBreakerQuestionPool(state.data);
  const nextPoolIdx = state.tieBreaker.questionPoolIndex % pool.length;
  const q = pool[nextPoolIdx] ?? pool[0];

  const resetGuesses: Record<string, number | null> = {};
  for (const pid of state.tieBreaker.tiedPlayerIds) {
    resetGuesses[pid] = null;
  }

  return {
    ...state,
    tieBreaker: {
      ...state.tieBreaker,
      question: {
        id: q.id,
        promptText: q.promptText,
        correctNumericValue: q.correctNumericValue,
        unit: q.unit ?? ''
      },
      questionPoolIndex: (nextPoolIdx + 1) % pool.length,
      guesses: resetGuesses,
      revealed: false,
      winnerPlayerId: null,
      loserPlayerId: null
    }
  };
}

export function setWeakestLinkTieBreakerGuess(
  state: WeakestLinkSessionState,
  playerId: string,
  guess: number | null
): WeakestLinkSessionState {
  if (!state.tieBreaker) return state;

  return {
    ...state,
    tieBreaker: {
      ...state.tieBreaker,
      guesses: {
        ...state.tieBreaker.guesses,
        [playerId]: guess
      }
    }
  };
}

export function revealWeakestLinkTieBreaker(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  if (!state.tieBreaker) return state;

  const tb = state.tieBreaker;
  const correct = tb.question.correctNumericValue;

  const entries = tb.tiedPlayerIds
    .map((pid) => {
      const g = tb.guesses[pid];
      return {
        playerId: pid,
        guess: g,
        diff:
          g !== null && !isNaN(g)
            ? Math.abs(g - correct)
            : Number.POSITIVE_INFINITY
      };
    })
    .sort((a, b) => a.diff - b.diff);

  const bestDiff = entries[0]?.diff ?? Number.POSITIVE_INFINITY;
  const worstDiff =
    entries[entries.length - 1]?.diff ?? Number.POSITIVE_INFINITY;

  // "the one more near is the definite winner"
  const winnerPlayerId =
    entries[0]?.diff !== Number.POSITIVE_INFINITY ? entries[0].playerId : null;

  // Loser is the one furthest away, provided there is a distinct distance
  const loserPlayerId =
    entries.length > 1 && worstDiff > bestDiff
      ? entries[entries.length - 1].playerId
      : entries.length === 1
        ? entries[0].playerId
        : null;

  return {
    ...state,
    tieBreaker: {
      ...tb,
      revealed: true,
      winnerPlayerId,
      loserPlayerId
    }
  };
}

export function cancelWeakestLinkTieBreaker(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  return {
    ...state,
    phase: 'VOTING',
    tieBreaker: null
  };
}

export function getFinalQuestionPool(
  data: WeakestLinkQuizData
): WeakestLinkQuestion[] {
  if (data.finalQuestions && data.finalQuestions.length > 0) {
    return data.finalQuestions;
  }
  if (BUILTIN_FINAL_QUESTIONS && BUILTIN_FINAL_QUESTIONS.length > 0) {
    return BUILTIN_FINAL_QUESTIONS;
  }
  return data.questions.slice(0, 5);
}

export function startWeakestLinkFinal(
  state: WeakestLinkSessionState,
  p1Id?: string,
  p2Id?: string
): WeakestLinkSessionState {
  const survivors = state.players.filter((p) => !p.eliminated && p.lives > 0);
  const player1Id = p1Id ?? survivors[0]?.id ?? state.players[0].id;
  const player2Id =
    p2Id ??
    survivors.find((p) => p.id !== player1Id)?.id ??
    survivors[1]?.id ??
    state.players[1]?.id;

  const questions = getFinalQuestionPool(state.data);

  return {
    ...state,
    phase: 'FINAL',
    votingInspectPlayerId: null,
    timer: null,
    activePlayerId: player1Id,
    answerRevealed: false,
    final: {
      stage: 'INTRO',
      player1Id,
      player2Id,
      questions,
      currentQuestionIndex: 0,
      player1Answers: {},
      player2Answers: {},
      revealIndex: 0,
      winnerPlayerId: null
    }
  };
}

export function startFinalPlayer1(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  if (!state.final) return state;
  return {
    ...state,
    activePlayerId: state.final.player1Id,
    answerRevealed: false,
    final: {
      ...state.final,
      stage: 'PLAYER_1',
      currentQuestionIndex: 0
    }
  };
}

export function answerFinalQuestion(
  state: WeakestLinkSessionState,
  isCorrect: boolean
): WeakestLinkSessionState {
  if (!state.final) return state;
  const { final } = state;
  const currentQ = final.questions[final.currentQuestionIndex];
  if (!currentQ) return state;

  if (final.stage === 'PLAYER_1') {
    const updatedAnswers = {
      ...final.player1Answers,
      [currentQ.id]: isCorrect
    };
    const nextIdx = final.currentQuestionIndex + 1;
    const isComplete = nextIdx >= final.questions.length;

    return {
      ...state,
      answerRevealed: false,
      activePlayerId: isComplete ? final.player2Id : final.player1Id,
      final: {
        ...final,
        stage: isComplete ? 'SWITCH' : 'PLAYER_1',
        currentQuestionIndex: isComplete ? 0 : nextIdx,
        player1Answers: updatedAnswers
      }
    };
  }

  if (final.stage === 'PLAYER_2') {
    const updatedAnswers = {
      ...final.player2Answers,
      [currentQ.id]: isCorrect
    };
    const nextIdx = final.currentQuestionIndex + 1;
    const isComplete = nextIdx >= final.questions.length;

    let winnerPlayerId: string | null = null;
    if (isComplete) {
      const p1Correct = Object.values(final.player1Answers).filter(
        Boolean
      ).length;
      const p2Correct = Object.values(updatedAnswers).filter(Boolean).length;
      if (p1Correct > p2Correct) {
        winnerPlayerId = final.player1Id;
      } else if (p2Correct > p1Correct) {
        winnerPlayerId = final.player2Id;
      }
    }

    return {
      ...state,
      answerRevealed: false,
      activePlayerId: null,
      final: {
        ...final,
        stage: isComplete ? 'REVEAL' : 'PLAYER_2',
        currentQuestionIndex: isComplete ? 0 : nextIdx,
        player2Answers: updatedAnswers,
        revealIndex: 0,
        winnerPlayerId
      }
    };
  }

  return state;
}

export function startFinalPlayer2(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  if (!state.final) return state;
  return {
    ...state,
    activePlayerId: state.final.player2Id,
    answerRevealed: false,
    final: {
      ...state.final,
      stage: 'PLAYER_2',
      currentQuestionIndex: 0
    }
  };
}

export interface WeakestLinkQuestionRequirement {
  playerCount: number;
  livesPerPlayer: number;
  questionsPerRoundPerPlayer: number;
  fullSurvivalRounds: number;
  eliminationRounds: number;
  totalMaxRounds: number;
  minQuestionsNeeded: number;
}

/**
 * Calculates the minimum number of regular pool questions required so no question
 * repeats in the longest possible "Der Dümmste fliegt" match (nobody drops to 0 lives
 * before everyone reaches 1 life left, until 2 survivors enter the 1-gegen-1 Finale).
 */
export function calculateMinQuestionsNeeded(
  playerCount: number,
  livesPerPlayer: number,
  questionsPerRoundPerPlayer: number
): WeakestLinkQuestionRequirement {
  const P = Math.max(2, Math.floor(playerCount));
  const L = Math.max(1, Math.floor(livesPerPlayer));
  const Q = Math.max(1, Math.floor(questionsPerRoundPerPlayer));

  if (P === 2) {
    return {
      playerCount: P,
      livesPerPlayer: L,
      questionsPerRoundPerPlayer: Q,
      fullSurvivalRounds: 1,
      eliminationRounds: 0,
      totalMaxRounds: 1,
      minQuestionsNeeded: 2 * Q
    };
  }

  const fullSurvivalRounds = P * (L - 1);
  const eliminationRounds = P - 2;
  const totalMaxRounds = fullSurvivalRounds + eliminationRounds;

  const fullSurvivalTurns = fullSurvivalRounds * P;
  // Remaining elimination rounds reduce players from P down to 3 before the 2-player Finale:
  // sum_{k=3}^{P} k = P * (P + 1) / 2 - 3
  const eliminationTurns = (P * (P + 1)) / 2 - 3;

  return {
    playerCount: P,
    livesPerPlayer: L,
    questionsPerRoundPerPlayer: Q,
    fullSurvivalRounds,
    eliminationRounds,
    totalMaxRounds,
    minQuestionsNeeded: (fullSurvivalTurns + eliminationTurns) * Q
  };
}

export function nextFinalRevealQuestion(
  state: WeakestLinkSessionState
): WeakestLinkSessionState {
  if (!state.final || state.final.stage !== 'REVEAL') return state;
  const maxIdx = Math.max(0, state.final.questions.length - 1);
  return {
    ...state,
    final: {
      ...state.final,
      revealIndex: Math.min(maxIdx, state.final.revealIndex + 1)
    }
  };
}

