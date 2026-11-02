import type {
  FullGameSession,
  PublicGameState,
  PublicJeopardyState,
  PublicScaleState,
  PublicWeakestLinkState
} from '@shared/game-state';
import { formatScaleValue } from '@shared/schema';
import {
  findJeopardyClue,
  getCurrentJeopardyBoard,
  getJeopardyBuzzerPoints
} from './jeopardy-engine';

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
      roundTitle: round?.title ?? '',
      topLabel: round?.topLabel ?? 'Höher',
      bottomLabel: round?.bottomLabel ?? 'Tiefer',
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
      poolItems: session.remainingItems.map((item) => ({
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
      phase: session.phase
    };

    return publicState;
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
    phase: session.phase,
    timer: session.timer,
    roundStats: session.roundStats,
    lastLifeLostPlayerId: session.lastLifeLostPlayerId,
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

