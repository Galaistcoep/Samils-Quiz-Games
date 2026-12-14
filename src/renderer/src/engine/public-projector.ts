import type {
  FullGameSession,
  PublicGameState,
  PublicJeopardyState,
  PublicScaleState,
  PublicTop100State,
  PublicWeakestLinkState
} from '@shared/game-state';
import { formatScaleValue } from '@shared/schema';
import {
  findJeopardyClue,
  getCurrentJeopardyBoard,
  getJeopardyBuzzerPoints
} from './jeopardy-engine';
import { getOrderedScaleRemainingItems } from './scale-engine';
import { getRemainingGuessesByPlayer } from './top100-engine';

/**
 * Converts the Moderator's authoritative session state into a strictly sanitized,
 * spoiler-free PublicGameState for the Crowd Window.
 */
export function toPublicGameState(session: FullGameSession): PublicGameState {
  if (session.mode === 'jeopardy') {
    const playedSet = new Set(session.playedClueIds);
    const currentBoard = getCurrentJeopardyBoard(session);
    let activeClue: PublicJeopardyState['activeClue'] = null;

    if (session.activeClue) {
      const found = findJeopardyClue(
        session.data,
        session.boardIndex,
        session.activeClue.categoryId,
        session.activeClue.clueId
      );
      if (found) {
        const revealed = session.activeClue.answerRevealed;
        activeClue = {
          categoryName: found.categoryName,
          points: session.activeClue.effectivePoints,
          buzzerPoints: getJeopardyBuzzerPoints(
            session.activeClue.effectivePoints
          ),
          stage: session.activeClue.stage,
          turnPlayerId: session.activeClue.turnPlayerId,
          activeBuzzerPlayerId: session.activeClue.activeBuzzerPlayerId,
          promptText: found.clue.promptText,
          promptMedia: found.clue.promptMediaId
            ? (session.mediaMap[found.clue.promptMediaId] ?? null)
            : null,
          promptMedia2: found.clue.promptMedia2Id
            ? (session.mediaMap[found.clue.promptMedia2Id] ?? null)
            : null,
          answerRevealed: revealed,
          answerText: revealed ? found.clue.answerText : null,
          answerMedia:
            revealed && found.clue.answerMediaId
              ? (session.mediaMap[found.clue.answerMediaId] ?? null)
              : null,
          attemptedPlayerIds: session.activeClue.attemptedPlayerIds,
          awardedPlayerId: session.activeClue.awardedPlayerId
        };
      }
    }

    return {
      mode: 'jeopardy',
      quizTitle: session.quizTitle,
      players: session.players,
      chooserPlayerId: session.chooserPlayerId,
      boardIndex: session.boardIndex,
      totalBoards: session.data.boards.length,
      boardTitle: currentBoard.title,
      isDoublePoints: currentBoard.isDoublePoints,
      phase: session.phase,
      timer: session.timer,
      categories: currentBoard.categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        tiles: cat.clues.map((clue) => ({
          id: clue.id,
          points: clue.points,
          played: playedSet.has(clue.id)
        }))
      })),
      activeClue
    };
  }

  if (session.mode === 'scale') {
    const round = session.data.rounds[session.roundIndex];
    const unit = round?.unit;
    const activePlayer = session.players[session.activePlayerIndex] ?? null;
    const isRevealed = session.phase === 'REVEALED';

    const publicState: PublicScaleState = {
      mode: 'scale',
      quizTitle: session.quizTitle,
      players: session.players,
      activePlayerId: activePlayer?.id ?? null,
      roundIndex: session.roundIndex,
      totalRounds: session.data.rounds.length,
      roundTitle: round?.title?.trim() || '',
      topLabel: round?.topLabel?.trim() || 'Höher',
      bottomLabel: round?.bottomLabel?.trim() || 'Tiefer',
      showPlacedValues: session.showPlacedValues,
      totalRoundItems: round?.items.length ?? session.placedItems.length,
      placedItems: session.placedItems.map((item) => {
        const isStarter = Boolean(item.isStartingAnchor);
        const shouldShowValue = isStarter || session.showPlacedValues;
        return {
          id: item.id,
          label: item.label,
          formattedValue: shouldShowValue
            ? formatScaleValue(item, unit)
            : null,
          media: item.mediaId ? (session.mediaMap[item.mediaId] ?? null) : null,
          isStartingAnchor: isStarter
        };
      }),
      poolItems: getOrderedScaleRemainingItems(session).map((item) => ({
        id: item.id,
        label: item.label,
        media: item.mediaId ? (session.mediaMap[item.mediaId] ?? null) : null
      })),
      remainingCount: session.remainingItems.length,
      currentItem: session.currentItem
        ? {
            id: session.currentItem.id,
            label: session.currentItem.label,
            media: session.currentItem.mediaId
              ? (session.mediaMap[session.currentItem.mediaId] ?? null)
              : null,
            formattedValue:
              isRevealed &&
              session.lastPlacementCorrect &&
              session.showPlacedValues
                ? formatScaleValue(session.currentItem, unit)
                : null
          }
        : null,
      candidateSlotIndex: session.candidateSlotIndex,
      lastPlacementCorrect: session.lastPlacementCorrect,
      lastRoundResults: session.lastRoundResults,
      timer: session.timer,
      phase: session.phase
    };

    return publicState;
  }

  if (session.mode === 'top_100') {
    const list = session.data.lists[session.listIndex];
    const activePlayer = session.players[session.activePlayerIndex] ?? null;
    const revealedEntries = Object.values(session.guessedByEntryId)
      .sort((a, b) => a.rank - b.rank)
      .map((entry) =>
        session.showDetailsOnCrowd ? entry : { ...entry, detail: undefined }
      );

    const publicTop100: PublicTop100State = {
      mode: 'top_100',
      quizTitle: session.quizTitle,
      players: session.players,
      activePlayerId: activePlayer?.id ?? null,
      firstGuesserPlayerId: session.firstGuesserPlayerId,
      listIndex: session.listIndex,
      totalLists: session.data.lists.length,
      listTitle: list?.title ?? '',
      listSubtitle: list?.subtitle,
      listSize: list?.items.length ?? 0,
      reversePoints: Boolean(list?.reversePoints),
      guessesPerPlayer: session.guessesPerPlayer,
      guessRound: session.guessRound,
      remainingGuessesByPlayerId: getRemainingGuessesByPlayer(session),
      revealedEntries,
      wrongGuesses: session.showWrongGuessesOnCrowd
        ? session.wrongGuesses
        : [],
      showWrongGuessesOnCrowd: session.showWrongGuessesOnCrowd,
      showDetailsOnCrowd: session.showDetailsOnCrowd,
      lastActionFeedback: session.lastActionFeedback,
      lastListResults: session.lastListResults,
      timer: session.timer,
      phase: session.phase
    };

    return publicTop100;
  }

  // weakest_link
  const currentRaw =
    session.orderedQuestions[session.questionCursor] ?? null;

  const showPrompt =
    session.phase === 'QUESTIONING' &&
    session.showQuestionOnCrowd &&
    Boolean(currentRaw);

  const publicWeakest: PublicWeakestLinkState = {
    mode: 'weakest_link',
    quizTitle: session.quizTitle,
    players: session.players,
    activePlayerId: session.activePlayerId,
    roundNumber: session.roundNumber,
    questionsPerRoundPerPlayer:
      session.questionsPerRoundPerPlayer ??
      session.data.settings?.questionsPerRoundPerPlayer ??
      3,
    phase: session.phase,
    timer: session.timer,
    roundStats: session.roundStats,
    roundAnswers: session.phase === 'VOTING' ? (session.roundAnswers ?? {}) : {},
    votingInspectPlayerId:
      session.phase === 'VOTING' ? (session.votingInspectPlayerId ?? null) : null,
    lastLifeLostPlayerId: session.lastLifeLostPlayerId,
    tieBreaker: session.tieBreaker
      ? {
          tiedPlayerIds: session.tieBreaker.tiedPlayerIds,
          promptText: session.tieBreaker.question.promptText,
          unit: session.tieBreaker.question.unit,
          revealed: session.tieBreaker.revealed,
          correctNumericValue: session.tieBreaker.revealed
            ? session.tieBreaker.question.correctNumericValue
            : null,
          guesses: Object.fromEntries(
            session.tieBreaker.tiedPlayerIds.map((pid) => {
              const g = session.tieBreaker?.guesses[pid] ?? null;
              const isRev = session.tieBreaker?.revealed ?? false;
              const diff =
                isRev && g !== null && !isNaN(g)
                  ? Math.abs(g - session.tieBreaker!.question.correctNumericValue)
                  : null;
              return [
                pid,
                {
                  guess: g,
                  diff,
                  isWinner: isRev && session.tieBreaker?.winnerPlayerId === pid,
                  isLoser: isRev && session.tieBreaker?.loserPlayerId === pid
                }
              ];
            })
          ),
          winnerPlayerId: session.tieBreaker.winnerPlayerId,
          loserPlayerId: session.tieBreaker.loserPlayerId
        }
      : null,
    final: session.final
      ? (() => {
          const fn = session.final;
          const currQ = fn.questions[fn.currentQuestionIndex];
          const isPlayerTurn =
            fn.stage === 'PLAYER_1' || fn.stage === 'PLAYER_2';

          const revealedQuestions =
            fn.stage === 'REVEAL'
              ? fn.questions.slice(0, fn.revealIndex + 1).map((q) => ({
                  id: q.id,
                  promptText: q.promptText,
                  answerText: q.answerText,
                  category: q.category,
                  player1Correct: Boolean(fn.player1Answers[q.id]),
                  player2Correct: Boolean(fn.player2Answers[q.id])
                }))
              : [];

          const player1Score =
            fn.stage === 'REVEAL'
              ? fn.questions
                  .slice(0, fn.revealIndex + 1)
                  .filter((q) => fn.player1Answers[q.id]).length
              : 0;

          const player2Score =
            fn.stage === 'REVEAL'
              ? fn.questions
                  .slice(0, fn.revealIndex + 1)
                  .filter((q) => fn.player2Answers[q.id]).length
              : 0;

          return {
            stage: fn.stage,
            player1Id: fn.player1Id,
            player2Id: fn.player2Id,
            totalQuestions: fn.questions.length,
            currentQuestionIndex: fn.currentQuestionIndex,
            currentQuestion:
              isPlayerTurn && currQ
                ? {
                    category: currQ.category,
                    promptText: currQ.promptText,
                    promptMedia: currQ.promptMediaId
                      ? (session.mediaMap[currQ.promptMediaId] ?? null)
                      : null
                  }
                : null,
            revealIndex: fn.revealIndex,
            revealedQuestions,
            player1Score,
            player2Score,
            winnerPlayerId:
              fn.stage === 'REVEAL' &&
              fn.revealIndex >= fn.questions.length - 1
                ? fn.winnerPlayerId
                : null
          };
        })()
      : null,
    currentQuestion:
      showPrompt && currentRaw
        ? {
            category: currentRaw.category,
            promptText: currentRaw.promptText,
            promptMedia: currentRaw.promptMediaId
              ? (session.mediaMap[currentRaw.promptMediaId] ?? null)
              : null,
            answerRevealed: session.answerRevealed,
            answerText: session.answerRevealed ? currentRaw.answerText : null,
            answerMedia:
              session.answerRevealed && currentRaw.answerMediaId
                ? (session.mediaMap[currentRaw.answerMediaId] ?? null)
                : null
          }
        : null
  };

  return publicWeakest;
}

