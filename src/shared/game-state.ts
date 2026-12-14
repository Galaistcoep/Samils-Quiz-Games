import type {
  GameMode,
  JeopardyQuizData,
  MediaAssetRef,
  ScaleItem,
  ScaleQuizData,
  Top100QuizData,
  WeakestLinkQuizData
} from './schema';

export type SfxName =
  | 'correct'
  | 'wrong'
  | 'reveal'
  | 'buzzer'
  | 'lifeLost'
  | 'eliminated'
  | 'tick'
  | 'fanfare';

export interface SessionPlayer {
  id: string;
  name: string;
  color: string;
  avatar: string;
  score: number;
  lives: number;
  maxLives: number;
  eliminated: boolean;
}

export interface TimerState {
  remainingSeconds: number;
  totalSeconds: number;
  running: boolean;
}

// ---------------------------------------------------------------------------
// Authoritative Moderator Session State (contains private answers/values)
// ---------------------------------------------------------------------------

export type JeopardyClueStage =
  | 'TURN_ATTEMPT'
  | 'BUZZER_OPEN'
  | 'BUZZER_ATTEMPT'
  | 'RESOLVED';

export interface JeopardyActiveClueState {
  categoryId: string;
  clueId: string;
  effectivePoints: number;
  stage: JeopardyClueStage;
  turnPlayerId: string | null;
  activeBuzzerPlayerId: string | null;
  answerRevealed: boolean;
  attemptedPlayerIds: string[];
  awardedPlayerId: string | null;
}

export interface JeopardySessionState {
  mode: 'jeopardy';
  quizId: string;
  quizTitle: string;
  data: JeopardyQuizData;
  mediaMap: Record<string, MediaAssetRef>;
  players: SessionPlayer[];
  chooserPlayerId: string | null;
  boardIndex: number;
  playedClueIds: string[];
  activeClue: JeopardyActiveClueState | null;
  timer: TimerState | null;
  phase: 'BOARD' | 'CLUE' | 'BOARD_SUMMARY' | 'FINISHED';
}

export interface ScaleRoundResultEntry {
  playerId: string;
  playerName: string;
  avatar: string;
  color: string;
  pointsAwarded: number;
  survived: boolean;
  eliminatedCycle: number | null;
}

export interface ScaleSessionState {
  mode: 'scale';
  quizId: string;
  quizTitle: string;
  data: ScaleQuizData;
  mediaMap: Record<string, MediaAssetRef>;
  players: SessionPlayer[];
  startingLivesPerRound: number;
  showPlacedValues: boolean;
  randomizeCrowdOrder: boolean;
  crowdItemOrder: string[];
  activePlayerIndex: number;
  roundIndex: number;
  turnCycle: number;
  turnsTakenInCycle: number;
  eliminationCycleByPlayerId: Record<string, number>;
  lastRoundResults: ScaleRoundResultEntry[] | null;
  timer: TimerState | null;
  placedItems: ScaleItem[]; // Sorted ascending by numericValue (index 0 = lowest, last = highest)
  remainingItems: ScaleItem[];
  currentItem: ScaleItem | null;
  candidateSlotIndex: number | null; // 0 = below lowest ... placedItems.length = above highest
  lastPlacementCorrect: boolean | null;
  phase: 'PLACING' | 'REVEALED' | 'ROUND_SUMMARY' | 'FINISHED';
}

export interface WeakestLinkRoundStat {
  correct: number;
  wrong: number;
  votes: number;
}

export interface WeakestLinkAnsweredQuestionRecord {
  questionId: string;
  promptText: string;
  answerText: string;
  category?: string;
  isCorrect: boolean;
}

export interface WeakestLinkTieBreakerState {
  tiedPlayerIds: string[];
  question: {
    id: string;
    promptText: string;
    correctNumericValue: number;
    unit?: string;
  };
  questionPoolIndex: number;
  guesses: Record<string, number | null>;
  revealed: boolean;
  winnerPlayerId: string | null;
  loserPlayerId: string | null;
}

export interface WeakestLinkFinalState {
  stage: 'INTRO' | 'PLAYER_1' | 'SWITCH' | 'PLAYER_2' | 'REVEAL';
  player1Id: string;
  player2Id: string;
  questions: WeakestLinkQuizData['questions'];
  currentQuestionIndex: number;
  player1Answers: Record<string, boolean>; // questionId -> isCorrect
  player2Answers: Record<string, boolean>; // questionId -> isCorrect
  revealIndex: number;
  winnerPlayerId: string | null;
}

export interface WeakestLinkSessionState {
  mode: 'weakest_link';
  quizId: string;
  quizTitle: string;
  data: WeakestLinkQuizData;
  mediaMap: Record<string, MediaAssetRef>;
  players: SessionPlayer[];
  activePlayerId: string | null;
  roundNumber: number;
  questionsPerRoundPerPlayer: number;
  questionCursor: number;
  orderedQuestions: WeakestLinkQuizData['questions'];
  showQuestionOnCrowd: boolean;
  answerRevealed: boolean;
  roundStats: Record<string, WeakestLinkRoundStat>;
  roundAnswers: Record<string, WeakestLinkAnsweredQuestionRecord[]>;
  votingInspectPlayerId: string | null;
  lastLifeLostPlayerId: string | null;
  tieBreaker: WeakestLinkTieBreakerState | null;
  final: WeakestLinkFinalState | null;
  timer: TimerState | null;
  phase:
    | 'QUESTIONING'
    | 'VOTING'
    | 'TIE_BREAKER'
    | 'FINAL'
    | 'LIFE_LOST'
    | 'FINISHED';
}

export interface Top100CorrectGuess {
  entryId: string;
  rank: number;
  label: string;
  detail?: string;
  pointsAwarded: number;
  playerId: string;
  guessRound: number;
  orderGuessed: number;
}

export interface Top100WrongGuess {
  id: string;
  text: string;
  playerId: string;
  guessRound: number;
}

export interface Top100ListResultEntry {
  playerId: string;
  playerName: string;
  avatar: string;
  color: string;
  listPoints: number;
  hits: number;
  misses: number;
  totalScore: number;
}

export interface Top100ActionFeedback {
  kind: 'hit' | 'miss';
  playerId: string;
  text: string;
  rank: number | null;
  pointsAwarded: number;
}

export interface Top100SessionState {
  mode: 'top_100';
  quizId: string;
  quizTitle: string;
  data: Top100QuizData;
  mediaMap: Record<string, MediaAssetRef>;
  players: SessionPlayer[];
  guessesPerPlayer: number;
  listIndex: number;
  usedFirstGuesserIds: string[];
  firstGuesserPlayerId: string | null;
  activePlayerIndex: number;
  guessRound: number;
  turnsCompletedInCurrentList: number;
  guessedByEntryId: Record<string, Top100CorrectGuess>;
  wrongGuesses: Top100WrongGuess[];
  showWrongGuessesOnCrowd: boolean;
  showDetailsOnCrowd: boolean;
  lastActionFeedback: Top100ActionFeedback | null;
  lastListResults: Top100ListResultEntry[] | null;
  timer: TimerState | null;
  phase: 'PLAYING' | 'LIST_SUMMARY' | 'FINISHED';
}

export type FullGameSession =
  | JeopardySessionState
  | ScaleSessionState
  | WeakestLinkSessionState
  | Top100SessionState;

// ---------------------------------------------------------------------------
// Sanitized Public Game State for Crowd Window (Spoiler-Free!)
// ---------------------------------------------------------------------------

export interface PublicJeopardyState {
  mode: 'jeopardy';
  quizTitle: string;
  players: SessionPlayer[];
  chooserPlayerId: string | null;
  boardIndex: number;
  totalBoards: number;
  boardTitle: string;
  isDoublePoints: boolean;
  phase: 'BOARD' | 'CLUE' | 'BOARD_SUMMARY' | 'FINISHED';
  timer: TimerState | null;
  categories: Array<{
    id: string;
    name: string;
    tiles: Array<{
      id: string;
      points: number;
      played: boolean;
    }>;
  }>;
  activeClue: {
    categoryName: string;
    points: number;
    buzzerPoints: number;
    stage: JeopardyClueStage;
    turnPlayerId: string | null;
    activeBuzzerPlayerId: string | null;
    promptText: string;
    promptMedia: MediaAssetRef | null;
    promptMedia2: MediaAssetRef | null;
    answerRevealed: boolean;
    answerText: string | null;        // null until answerRevealed === true
    answerMedia: MediaAssetRef | null; // null until answerRevealed === true
    attemptedPlayerIds: string[];
    awardedPlayerId: string | null;
  } | null;
}

export interface PublicScalePlacedItem {
  id: string;
  label: string;
  formattedValue: string | null;
  media: MediaAssetRef | null;
  isStartingAnchor?: boolean;
  isNewest?: boolean;
}

export interface PublicScalePoolItem {
  id: string;
  label: string;
  media: MediaAssetRef | null;
}

export interface PublicScaleState {
  mode: 'scale';
  quizTitle: string;
  players: SessionPlayer[];
  activePlayerId: string | null;
  roundIndex: number;
  totalRounds: number;
  roundTitle: string;
  topLabel: string;
  bottomLabel: string;
  showPlacedValues: boolean;
  totalRoundItems: number;
  placedItems: PublicScalePlacedItem[]; // Sorted ascending (0 = left/lowest, last = right/highest)
  poolItems: PublicScalePoolItem[];
  remainingCount: number;
  timer: TimerState | null;
  currentItem: {
    id: string;
    label: string;
    media: MediaAssetRef | null;
    // Only populated in 'REVEALED' phase when showPlacedValues is true!
    formattedValue: string | null;
  } | null;
  candidateSlotIndex: number | null;
  lastPlacementCorrect: boolean | null;
  lastRoundResults: ScaleRoundResultEntry[] | null;
  phase: 'PLACING' | 'REVEALED' | 'ROUND_SUMMARY' | 'FINISHED';
}

export interface PublicWeakestLinkTieBreaker {
  tiedPlayerIds: string[];
  promptText: string;
  unit?: string;
  revealed: boolean;
  correctNumericValue: number | null;
  guesses: Record<
    string,
    {
      guess: number | null;
      diff: number | null;
      isWinner: boolean;
      isLoser: boolean;
    }
  >;
  winnerPlayerId: string | null;
  loserPlayerId: string | null;
}

export interface PublicWeakestLinkFinalState {
  stage: 'INTRO' | 'PLAYER_1' | 'SWITCH' | 'PLAYER_2' | 'REVEAL';
  player1Id: string;
  player2Id: string;
  totalQuestions: number;
  currentQuestionIndex: number;
  currentQuestion: {
    category?: string;
    promptText: string;
    promptMedia: MediaAssetRef | null;
  } | null;
  revealIndex: number;
  revealedQuestions: Array<{
    id: string;
    promptText: string;
    answerText: string;
    category?: string;
    player1Correct: boolean;
    player2Correct: boolean;
  }>;
  player1Score: number;
  player2Score: number;
  winnerPlayerId: string | null;
}

export interface PublicWeakestLinkState {
  mode: 'weakest_link';
  quizTitle: string;
  players: SessionPlayer[];
  activePlayerId: string | null;
  roundNumber: number;
  questionsPerRoundPerPlayer: number;
  phase:
    | 'QUESTIONING'
    | 'VOTING'
    | 'TIE_BREAKER'
    | 'FINAL'
    | 'LIFE_LOST'
    | 'FINISHED';
  timer: TimerState | null;
  roundStats: Record<string, WeakestLinkRoundStat>;
  roundAnswers: Record<string, WeakestLinkAnsweredQuestionRecord[]>;
  votingInspectPlayerId: string | null;
  lastLifeLostPlayerId: string | null;
  tieBreaker: PublicWeakestLinkTieBreaker | null;
  final: PublicWeakestLinkFinalState | null;
  currentQuestion: {
    category?: string;
    promptText: string;
    promptMedia: MediaAssetRef | null;
    answerRevealed: boolean;
    answerText: string | null;
    answerMedia: MediaAssetRef | null;
  } | null;
}

export interface PublicTop100State {
  mode: 'top_100';
  quizTitle: string;
  players: SessionPlayer[];
  activePlayerId: string | null;
  firstGuesserPlayerId: string | null;
  listIndex: number;
  totalLists: number;
  listTitle: string;
  listSubtitle?: string;
  listSize: number;
  reversePoints: boolean;
  guessesPerPlayer: number;
  guessRound: number;
  remainingGuessesByPlayerId: Record<string, number>;
  revealedEntries: Top100CorrectGuess[];
  wrongGuesses: Top100WrongGuess[];
  showWrongGuessesOnCrowd: boolean;
  showDetailsOnCrowd: boolean;
  lastActionFeedback: Top100ActionFeedback | null;
  lastListResults: Top100ListResultEntry[] | null;
  timer: TimerState | null;
  phase: 'PLAYING' | 'LIST_SUMMARY' | 'FINISHED';
}

export type PublicGameState =
  | PublicJeopardyState
  | PublicScaleState
  | PublicWeakestLinkState
  | PublicTop100State;

// ---------------------------------------------------------------------------
// Crowd Window & Media Remote Commands
// ---------------------------------------------------------------------------
export interface CrowdMediaCommand {
  commandId: string;
  type: 'media-play' | 'media-pause' | 'media-restart' | 'media-mute' | 'sfx';
  muted?: boolean;
  sfx?: SfxName;
}

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  isPrimary: boolean;
}

export interface CrowdWindowStatus {
  isOpen: boolean;
  isFullscreen: boolean;
  displayId: number | null;
}

export interface SaveMatchPayload {
  quizId: string | null;
  quizTitle: string;
  gameMode: GameMode;
  players: SessionPlayer[];
}

