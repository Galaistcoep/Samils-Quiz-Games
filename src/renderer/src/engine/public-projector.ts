import type {
  FullGameSession,
  PublicGameState,
  PublicJeopardyState,
  PublicScaleState,
  PublicWeakestLinkState
} from '@shared/game-state';
import { formatScaleValue } from '@shared/schema';
import { findJeopardyClue } from './jeopardy-engine';

/**
 * Converts the Moderator's authoritative session state into a strictly sanitized,
 * spoiler-free PublicGameState for the Crowd Window.
 */
export function toPublicGameState(session: FullGameSession): PublicGameState {
  if (session.mode === 'jeopardy') {
    const playedSet = new Set(session.playedClueIds);
    let activeClue: PublicJeopardyState['activeClue'] = null;

    if (session.activeClue) {
      const found = findJeopardyClue(
        session.data,
        session.activeClue.categoryId,
        session.activeClue.clueId
      );
      if (found) {
        const revealed = session.activeClue.answerRevealed;
        activeClue = {
          categoryName: found.categoryName,
          points: session.activeClue.effectivePoints,
          isBonus: Boolean(found.clue.isBonus),
          bonusRevealed: session.activeClue.bonusRevealed,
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
      phase: session.phase,
      timer: session.timer,
      categories: session.data.categories.map((cat) => ({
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
      placedItems: session.placedItems.map((item) => ({
        id: item.id,
        label: item.label,
        formattedValue: formatScaleValue(item, unit),
        media: item.mediaId ? (session.mediaMap[item.mediaId] ?? null) : null
      })),
      remainingCount:
        session.remainingItems.length + (session.currentItem ? 1 : 0),
      currentItem: session.currentItem
        ? {
            id: session.currentItem.id,
            label: session.currentItem.label,
            media: session.currentItem.mediaId
              ? (session.mediaMap[session.currentItem.mediaId] ?? null)
              : null,
            formattedValue: isRevealed
              ? formatScaleValue(session.currentItem, unit)
              : null
          }
        : null,
      candidateSlotIndex: session.candidateSlotIndex,
      lastPlacementCorrect: session.lastPlacementCorrect,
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

