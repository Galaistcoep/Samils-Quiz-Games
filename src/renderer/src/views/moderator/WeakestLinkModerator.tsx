import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  HeartCrack,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Swords,
  Trophy,
  Users,
  Vote,
  X
} from 'lucide-react';
import type { SessionPlayer, WeakestLinkSessionState } from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';
import { WeakestLinkRoundAnswerCard } from '../../components/WeakestLinkRoundAnswerCard';
import {
  adjustWeakestLinkVote,
  answerFinalQuestion,
  answerWeakestLinkQuestion,
  cancelWeakestLinkTieBreaker,
  cycleWeakestLinkTieBreakerQuestion,
  deductWeakestLinkLife,
  getTiedHighestVotedPlayerIds,
  nextFinalRevealQuestion,
  revealWeakestLinkTieBreaker,
  setWeakestLinkAnswerRevealed,
  setWeakestLinkShowQuestionOnCrowd,
  setWeakestLinkTieBreakerGuess,
  setWeakestLinkVotingInspectPlayer,
  skipWeakestLinkQuestion,
  startFinalPlayer1,
  startFinalPlayer2,
  startNextWeakestLinkRound,
  startWeakestLinkFinal,
  startWeakestLinkTieBreaker,
  startWeakestLinkVoting
} from '../../engine/weakest-link-engine';
import { useSessionStore } from '../../store/use-session-store';

interface Props {
  session: WeakestLinkSessionState;
}

export const WeakestLinkModerator: React.FC<Props> = ({ session }) => {
  const updateSession = useSessionStore((s) => s.updateSession);
  const crowdOpen = useSessionStore((s) => s.crowdStatus.isOpen);
  const toggleTimerRunning = useSessionStore((s) => s.toggleTimerRunning);
  const resetTimer = useSessionStore((s) => s.resetTimer);
  const [moderatorInspectPlayerId, setModeratorInspectPlayerId] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (session.phase !== 'VOTING') {
      setModeratorInspectPlayerId(null);
    }
  }, [session.phase, session.roundNumber]);

  // Rapid-fire keyboard shortcuts for Moderator
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (session.phase === 'VOTING' && e.key === 'Escape') {
        if (moderatorInspectPlayerId || session.votingInspectPlayerId) {
          e.preventDefault();
          setModeratorInspectPlayerId(null);
          updateSession(
            (prev) =>
              prev.mode === 'weakest_link'
                ? setWeakestLinkVotingInspectPlayer(prev, null)
                : prev,
            { recordUndo: false }
          );
          return;
        }
      }

      if (session.phase === 'FINAL' && session.final) {
        if (
          session.final.stage !== 'PLAYER_1' &&
          session.final.stage !== 'PLAYER_2'
        ) {
          return;
        }

        if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          updateSession(
            (prev) =>
              prev.mode === 'weakest_link'
                ? answerFinalQuestion(prev, true)
                : prev,
            { sfx: 'correct' }
          );
        } else if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          updateSession(
            (prev) =>
              prev.mode === 'weakest_link'
                ? answerFinalQuestion(prev, false)
                : prev,
            { sfx: 'wrong' }
          );
        }
        return;
      }

      if (session.phase !== 'QUESTIONING') return;

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        updateSession(
          (prev) =>
            prev.mode === 'weakest_link'
              ? answerWeakestLinkQuestion(prev, true)
              : prev,
          { sfx: 'correct' }
        );
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        updateSession(
          (prev) =>
            prev.mode === 'weakest_link'
              ? answerWeakestLinkQuestion(prev, false)
              : prev,
          { sfx: 'wrong' }
        );
      } else if (e.key === ' ') {
        e.preventDefault();
        updateSession(
          (prev) =>
            prev.mode === 'weakest_link'
              ? setWeakestLinkAnswerRevealed(prev, !prev.answerRevealed)
              : prev,
          { recordUndo: false }
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    session.phase,
    session.final?.stage,
    session.votingInspectPlayerId,
    moderatorInspectPlayerId,
    updateSession
  ]);

  const survivors = session.players.filter((p) => !p.eliminated && p.lives > 0);
  const activePlayer = session.players.find((p) => p.id === session.activePlayerId);
  const currentQ = session.orderedQuestions[session.questionCursor] ?? null;
  const qMedia = currentQ?.promptMediaId
    ? (session.mediaMap[currentQ.promptMediaId] ?? null)
    : null;

  const targetQuestionsPerPlayer =
    session.questionsPerRoundPerPlayer ??
    session.data.settings?.questionsPerRoundPerPlayer ??
    3;
  const activeStat = activePlayer
    ? (session.roundStats[activePlayer.id] ?? { correct: 0, wrong: 0, votes: 0 })
    : null;
  const activeAnswered = activeStat ? activeStat.correct + activeStat.wrong : 0;
  const activeQuestionNumber = Math.min(
    targetQuestionsPerPlayer,
    activeAnswered + 1
  );
  const totalRequiredInRound = survivors.length * targetQuestionsPerPlayer;
  const totalAnsweredInRound = survivors.reduce(
    (sum, p) =>
      sum +
      (session.roundStats[p.id]?.correct ?? 0) +
      (session.roundStats[p.id]?.wrong ?? 0),
    0
  );

  if (session.phase === 'TIE_BREAKER' && session.tieBreaker) {
    const tb = session.tieBreaker;
    const tiedPlayers = tb.tiedPlayerIds
      .map((id) => session.players.find((p) => p.id === id))
      .filter((p): p is SessionPlayer => Boolean(p));

    return (
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Banner */}
        <div className="rounded-2xl border-2 border-amber-500/40 bg-amber-950/20 p-5 text-center">
          <span className="inline-block rounded-lg bg-amber-500/20 px-3 py-1 text-xs font-black uppercase tracking-wider text-amber-300">
            ⚔️ Stichfrage bei Stimmengleichstand • Schätzfrage
          </span>
          <h2 className="mt-2 text-2xl font-black text-white">
            {tb.question.promptText}
          </h2>
          <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-1 text-xs font-bold text-emerald-300">
            <span>🔒 Richtiger Wert (nur Moderator):</span>
            <span className="text-sm font-black text-white">
              {tb.question.correctNumericValue} {tb.question.unit}
            </span>
          </div>
          <div className="mt-3 flex justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? cycleWeakestLinkTieBreakerQuestion(prev)
                      : prev,
                  { recordUndo: false }
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
              Andere Schätzfrage ziehen
            </button>
            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? cancelWeakestLinkTieBreaker(prev)
                      : prev,
                  { recordUndo: false }
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white"
            >
              Abbrechen / Zurück zur Abstimmung
            </button>
          </div>
        </div>

        {/* Player Guess Input Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {tiedPlayers.map((p) => {
            const currentGuess = tb.guesses[p.id];
            const isWinner = tb.revealed && tb.winnerPlayerId === p.id;
            const isLoser = tb.revealed && tb.loserPlayerId === p.id;
            const diff =
              tb.revealed && currentGuess !== null && !isNaN(currentGuess)
                ? Math.abs(currentGuess - tb.question.correctNumericValue)
                : null;

            return (
              <div
                key={p.id}
                className={`flex flex-col justify-between rounded-2xl border-2 p-5 transition ${
                  isWinner
                    ? 'border-emerald-500 bg-emerald-950/25 ring-2 ring-emerald-500/30'
                    : isLoser
                      ? 'border-rose-500 bg-rose-950/25 ring-2 ring-rose-500/30'
                      : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{p.avatar}</span>
                    <div>
                      <h3 className="text-lg font-black text-white">{p.name}</h3>
                      <p className="text-xs text-rose-400">
                        {'❤️'.repeat(p.lives)} ({p.lives} Leben)
                      </p>
                    </div>
                  </div>
                  {isWinner && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300">
                      🏆 Näher dran (Gewinner)
                    </span>
                  )}
                  {isLoser && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 px-3 py-1 text-xs font-black text-rose-300">
                      ❌ Weiter weg (Verliert)
                    </span>
                  )}
                </div>

                <div className="mt-4 space-y-2">
                  <label className="block text-xs font-bold text-slate-400">
                    Schätzung für {p.name} ({tb.question.unit || 'Zahl'}):
                  </label>
                  <input
                    type="number"
                    value={currentGuess ?? ''}
                    disabled={tb.revealed}
                    onChange={(e) => {
                      const val =
                        e.target.value === '' ? null : Number(e.target.value);
                      updateSession(
                        (prev) =>
                          prev.mode === 'weakest_link'
                            ? setWeakestLinkTieBreakerGuess(prev, p.id, val)
                            : prev,
                        { recordUndo: false }
                      );
                    }}
                    placeholder={`Tipp in ${tb.question.unit || 'Zahl'} eingeben...`}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base font-black text-white"
                  />
                  {diff !== null && (
                    <p className="text-xs font-bold text-slate-300">
                      Differenz zum wahren Wert ({tb.question.correctNumericValue}{' '}
                      {tb.question.unit}):{' '}
                      <span className="font-mono text-sm font-black text-amber-300">
                        {diff} {tb.question.unit}
                      </span>
                    </p>
                  )}
                </div>

                {isLoser && (
                  <button
                    type="button"
                    onClick={() => {
                      const willEliminate = p.lives <= 1;
                      updateSession(
                        (prev) =>
                          prev.mode === 'weakest_link'
                            ? deductWeakestLinkLife(prev, p.id)
                            : prev,
                        { sfx: willEliminate ? 'lifeLost' : 'wrong' }
                      );
                    }}
                    className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-3 text-xs font-black text-white hover:bg-rose-500"
                  >
                    <HeartCrack className="h-4 w-4" />
                    1 Leben bei {p.name} abziehen (-1 ❤️)
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Button: Reveal or Re-tie */}
        {!tb.revealed ? (
          <button
            type="button"
            onClick={() =>
              updateSession(
                (prev) =>
                  prev.mode === 'weakest_link'
                    ? revealWeakestLinkTieBreaker(prev)
                    : prev,
                { sfx: 'reveal' }
              )
            }
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-base font-black text-white shadow-xl shadow-emerald-600/25 hover:bg-emerald-500"
          >
            <Eye className="h-5 w-5" />
            Schätzungen auflösen &amp; Gewinner ermitteln!
          </button>
        ) : tb.loserPlayerId === null && tb.winnerPlayerId === null ? (
          <div className="space-y-2 rounded-2xl border border-amber-500/50 bg-amber-950/30 p-4 text-center">
            <p className="text-sm font-black text-amber-200">
              ⚖️ Exakter Gleichstand bei den Schätzungen! Beide lagen gleich nah
              am Wert.
            </p>
            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? cycleWeakestLinkTieBreakerQuestion(prev)
                      : prev,
                  { sfx: 'reveal' }
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <RefreshCw className="h-4 w-4" />
              Neue Schätzfrage für Stichwahl ziehen
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  if (session.phase === 'VOTING') {
    const sortedSurvivors = [...survivors].sort((a, b) => {
      const wa = session.roundStats[a.id]?.wrong ?? 0;
      const wb = session.roundStats[b.id]?.wrong ?? 0;
      return wb - wa;
    });

    const tiedPlayerIds = getTiedHighestVotedPlayerIds(
      session.players,
      session.roundStats
    );
    const maxVotes = Math.max(
      ...survivors.map((p) => session.roundStats[p.id]?.votes ?? 0)
    );
    const hasTie = tiedPlayerIds.length >= 2 && maxVotes > 0;

    const resolvedInspectPlayerId =
      moderatorInspectPlayerId ?? session.votingInspectPlayerId ?? null;
    const inspectedPlayer = resolvedInspectPlayerId
      ? (sortedSurvivors.find((sp) => sp.id === resolvedInspectPlayerId) ??
        session.players.find((sp) => sp.id === resolvedInspectPlayerId) ??
        null)
      : null;
    const inspectedRecords = inspectedPlayer
      ? (session.roundAnswers?.[inspectedPlayer.id] ?? [])
      : [];
    const inspectedStat = inspectedPlayer
      ? (session.roundStats[inspectedPlayer.id] ?? {
          correct: 0,
          wrong: 0,
          votes: 0
        })
      : null;
    const isInspectShownOnCrowd =
      inspectedPlayer !== null &&
      session.votingInspectPlayerId === inspectedPlayer.id;

    const openVotingInspect = (
      playerId: string,
      showOnCrowd?: boolean
    ): void => {
      const shouldShowCrowd =
        showOnCrowd ??
        (inspectedPlayer === null
          ? true
          : session.votingInspectPlayerId !== null);
      setModeratorInspectPlayerId(playerId);
      if (shouldShowCrowd) {
        updateSession(
          (prev) =>
            prev.mode === 'weakest_link'
              ? setWeakestLinkVotingInspectPlayer(prev, playerId)
              : prev,
          { recordUndo: false }
        );
      }
    };

    const closeVotingInspect = (): void => {
      setModeratorInspectPlayerId(null);
      if (session.votingInspectPlayerId !== null) {
        updateSession(
          (prev) =>
            prev.mode === 'weakest_link'
              ? setWeakestLinkVotingInspectPlayer(prev, null)
              : prev,
          { recordUndo: false }
        );
      }
    };

    const toggleCrowdInspectVisibility = (playerId: string): void => {
      updateSession(
        (prev) =>
          prev.mode === 'weakest_link'
            ? setWeakestLinkVotingInspectPlayer(
                prev,
                prev.votingInspectPlayerId === playerId ? null : playerId
              )
            : prev,
        { recordUndo: false }
      );
    };

    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/20 p-5 text-center">
          <span className="text-xs font-extrabold uppercase tracking-wider text-rose-400">
            Runde {session.roundNumber} beendet • Abstimmung
          </span>
          <h2 className="mt-1 text-2xl font-extrabold text-white">
            Wer hatte die schlechtesten Antworten?
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Klicke auf einen Spielernamen, um seine Fragen &amp; Antworten dieser
            Runde im Detail anzuzeigen. Optional Stimmen mitzählen oder direkt
            ein Leben abziehen:
          </p>
        </div>

        {hasTie ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-500/50 bg-amber-950/30 p-4 shadow-lg">
            <div className="flex items-center gap-3">
              <span className="text-2xl">⚖️</span>
              <div>
                <p className="text-sm font-black text-amber-200">
                  Stimmengleichstand! ({maxVotes} Stimmen)
                </p>
                <p className="text-xs text-amber-300/80">
                  {tiedPlayerIds
                    .map((id) => session.players.find((p) => p.id === id)?.name)
                    .filter(Boolean)
                    .join(' und ')}{' '}
                  haben gleich viele Höchststimmen.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? startWeakestLinkTieBreaker(prev, tiedPlayerIds)
                      : prev,
                  { sfx: 'reveal' }
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/25 hover:bg-amber-400"
            >
              <Swords className="h-4 w-4" />
              Stichfrage (Schätzfrage) starten!
            </button>
          </div>
        ) : (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? startWeakestLinkTieBreaker(prev)
                      : prev,
                  { sfx: 'reveal' }
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <Swords className="h-4 w-4 text-amber-400" />
              Manuelle Stichfrage starten
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {sortedSurvivors.map((p) => {
            const st = session.roundStats[p.id] ?? { correct: 0, wrong: 0, votes: 0 };
            const isInspected = inspectedPlayer?.id === p.id;
            return (
              <div
                key={p.id}
                className={`flex flex-col justify-between gap-4 rounded-2xl border bg-slate-900/90 p-5 transition ${
                  isInspected
                    ? 'border-indigo-400 ring-2 ring-indigo-500/30'
                    : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openVotingInspect(p.id)}
                    title="Fragen & Antworten dieser Runde anzeigen"
                    className="group -m-1.5 flex items-center gap-3 rounded-xl p-1.5 text-left transition hover:bg-slate-800/80"
                  >
                    <span className="text-3xl">{p.avatar}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-base font-extrabold text-white underline-offset-4 group-hover:text-indigo-300 group-hover:underline">
                          {p.name}
                        </p>
                        <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-300 opacity-80 transition group-hover:bg-indigo-500/30 group-hover:opacity-100">
                          Fragen
                        </span>
                      </div>
                      <p className="text-xs text-rose-400">
                        {'❤️'.repeat(p.lives)} ({p.lives} Leben)
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openVotingInspect(p.id)}
                    title="Fragen & Antworten dieser Runde anzeigen"
                    className="-m-1.5 rounded-xl p-1.5 text-right transition hover:bg-slate-800/80"
                  >
                    <p className="text-base font-black text-rose-400">
                      ❌ {st.wrong} falsch
                    </p>
                    <p className="text-xs text-emerald-400">✓ {st.correct} richtig</p>
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-400">Stimmen:</span>
                    <button
                      onClick={() =>
                        updateSession(
                          (prev) =>
                            prev.mode === 'weakest_link'
                              ? adjustWeakestLinkVote(prev, p.id, -1)
                              : prev,
                          { recordUndo: false }
                        )
                      }
                      className="h-7 w-7 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                    >
                      -
                    </button>
                    <span className="w-7 text-center text-sm font-black text-amber-300">
                      {st.votes}
                    </span>
                    <button
                      onClick={() =>
                        updateSession(
                          (prev) =>
                            prev.mode === 'weakest_link'
                              ? adjustWeakestLinkVote(prev, p.id, 1)
                              : prev,
                          { recordUndo: false }
                        )
                      }
                      className="h-7 w-7 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                    >
                      +
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      const willEliminate = p.lives <= 1;
                      updateSession(
                        (prev) =>
                          prev.mode === 'weakest_link'
                            ? deductWeakestLinkLife(prev, p.id)
                            : prev,
                        { sfx: willEliminate ? 'eliminated' : 'lifeLost' }
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-500"
                  >
                    <HeartCrack className="h-4 w-4" />
                    Leben abziehen (-1 ❤️)
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {inspectedPlayer && inspectedStat && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Rundenantworten von ${inspectedPlayer.name}`}
            onClick={closeVotingInspect}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/60 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{inspectedPlayer.avatar}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-extrabold text-white">
                        {inspectedPlayer.name}
                      </h3>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300">
                        Runde {session.roundNumber}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      <span className="font-bold text-emerald-400">
                        ✓ {inspectedStat.correct} richtig
                      </span>
                      {' · '}
                      <span className="font-bold text-rose-400">
                        ✗ {inspectedStat.wrong} falsch
                      </span>
                      {' · '}
                      <span>{'❤️'.repeat(inspectedPlayer.lives)}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      toggleCrowdInspectVisibility(inspectedPlayer.id)
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      isInspectShownOnCrowd
                        ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                        : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {isInspectShownOnCrowd ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Auf Publikum-Screen
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Im Publikum zeigen
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={closeVotingInspect}
                    aria-label="Popup schließen"
                    className="rounded-xl border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {sortedSurvivors.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 bg-slate-900/90 px-5 py-2.5">
                  {sortedSurvivors.map((sp) => {
                    const sStat = session.roundStats[sp.id] ?? {
                      correct: 0,
                      wrong: 0,
                      votes: 0
                    };
                    const active = sp.id === inspectedPlayer.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => openVotingInspect(sp.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                          active
                            ? 'border-indigo-400 bg-indigo-500/25 text-white'
                            : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        <span>{sp.avatar}</span>
                        <span>{sp.name}</span>
                        <span className="text-[10px] text-rose-400">
                          {sStat.wrong}✗
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="max-h-[60vh] space-y-2.5 overflow-y-auto p-5">
                {inspectedRecords.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 py-8 text-center text-sm text-slate-400">
                    In dieser Runde wurden für {inspectedPlayer.name} noch keine
                    beantworteten Fragen erfasst.
                  </div>
                ) : (
                  inspectedRecords.map((rec, idx) => (
                    <WeakestLinkRoundAnswerCard
                      key={`${rec.questionId}-${idx}`}
                      record={rec}
                      index={idx}
                      density="comfortable"
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (session.phase === 'LIFE_LOST') {
    const victim = session.players.find(
      (p) => p.id === session.lastLifeLostPlayerId
    );
    const remainingSurvivors = session.players.filter(
      (p) => !p.eliminated && p.lives > 0
    );

    return (
      <div className="mx-auto mt-10 max-w-xl rounded-3xl border border-rose-500/40 bg-slate-900 p-8 text-center shadow-2xl">
        <div className="text-5xl">{victim?.avatar ?? '💔'}</div>
        <h2 className="mt-3 text-2xl font-black text-white">
          {victim?.name} verliert ein Leben!
        </h2>
        <p className="mt-2 text-base font-bold text-rose-400">
          {victim?.eliminated
            ? '💀 Keine Leben mehr übrig — FLIEGT RAUS!'
            : `Noch ${victim?.lives} ❤️ übrig`}
        </p>

        <button
          onClick={() =>
            updateSession(
              (prev) =>
                prev.mode === 'weakest_link'
                  ? startNextWeakestLinkRound(prev)
                  : prev,
              {
                sfx: remainingSurvivors.length <= 1 ? 'fanfare' : 'reveal'
              }
            )
          }
          className="mt-7 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-extrabold text-white hover:bg-indigo-500"
        >
          {remainingSurvivors.length <= 1
            ? '🏆 Sieger küren!'
            : remainingSurvivors.length === 2
              ? '⚔️ 1-gegen-1 FINALE STARTEN!'
              : `Runde ${session.roundNumber + 1} starten`}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (session.phase === 'FINAL' && session.final) {
    const fn = session.final;
    const p1 = session.players.find((p) => p.id === fn.player1Id);
    const p2 = session.players.find((p) => p.id === fn.player2Id);
    const currQ = fn.questions[fn.currentQuestionIndex] ?? null;
    const qMedia = currQ?.promptMediaId
      ? (session.mediaMap[currQ.promptMediaId] ?? null)
      : null;

    if (fn.stage === 'INTRO') {
      return (
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="rounded-3xl border-2 border-amber-500/50 bg-amber-950/20 p-8 text-center shadow-2xl">
            <span className="inline-block rounded-xl bg-amber-500/20 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-amber-300">
              ⚔️ 1-gegen-1 FINALE SHOWDOWN
            </span>
            <h2 className="mt-3 text-3xl font-black text-white">
              Das große Finale: {p1?.name} vs. {p2?.name}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Nur noch zwei Finalisten sind im Rennen um den Gesamtsieg!
            </p>

            <div className="mt-8 flex items-center justify-center gap-8">
              <div className="flex flex-col items-center">
                <span className="text-6xl">{p1?.avatar ?? '👤'}</span>
                <span className="mt-2 text-xl font-black text-white">{p1?.name}</span>
                <span className="text-xs text-rose-400">{'❤️'.repeat(p1?.lives ?? 1)}</span>
              </div>
              <span className="text-3xl font-black text-amber-400">VS</span>
              <div className="flex flex-col items-center">
                <span className="text-6xl">{p2?.avatar ?? '👤'}</span>
                <span className="mt-2 text-xl font-black text-white">{p2?.name}</span>
                <span className="text-xs text-rose-400">{'❤️'.repeat(p2?.lives ?? 1)}</span>
              </div>
            </div>

            <div className="mt-8 rounded-2xl border border-slate-700 bg-slate-900/90 p-5 text-left text-sm text-slate-200 space-y-2">
              <p className="font-bold text-amber-300">📋 Ablauf für den Moderator:</p>
              <ul className="list-inside list-disc space-y-1 text-xs text-slate-300">
                <li>
                  <strong>{p2?.name}</strong> verlässt kurz den Raum (oder setzt lärmdämmende Kopfhörer auf).
                </li>
                <li>
                  <strong>{p1?.name}</strong> beantwortet {fn.questions.length} Finalfragen hintereinander.
                </li>
                <li>
                  Danach wechseln die beiden Spieler: <strong>{p1?.name}</strong> verlässt den Raum, <strong>{p2?.name}</strong> kommt zurück und bekommt dieselben {fn.questions.length} Fragen gestellt!
                </li>
                <li>
                  Zum Schluss werden beide Ergebnisse <strong>Frage für Frage</strong> gemeinsam vor allen aufgedeckt.
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? startFinalPlayer1(prev)
                      : prev,
                  { sfx: 'reveal' }
                )
              }
              className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-8 py-4 text-base font-black text-white shadow-xl shadow-emerald-600/30 hover:bg-emerald-500"
            >
              <Play className="h-5 w-5" />
              1. Durchgang starten: {p1?.name} antwortet!
            </button>
          </div>
        </div>
      );
    }

    if (fn.stage === 'PLAYER_1' || fn.stage === 'PLAYER_2') {
      const activeFPlayer = fn.stage === 'PLAYER_1' ? p1 : p2;
      const turnNumber = fn.stage === 'PLAYER_1' ? '1/2' : '2/2';
      const playerAnswers =
        fn.stage === 'PLAYER_1' ? fn.player1Answers : fn.player2Answers;

      return (
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/90 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{activeFPlayer?.avatar ?? '👤'}</span>
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-rose-400">
                  Finale • Durchgang {turnNumber}
                </span>
                <h2 className="text-xl font-black text-white">
                  {activeFPlayer?.name} antwortet
                </h2>
              </div>
            </div>

            <div className="text-right">
              <span className="rounded-xl bg-indigo-500/20 px-3.5 py-1.5 text-sm font-black text-indigo-300">
                Frage {fn.currentQuestionIndex + 1} von {fn.questions.length}
              </span>
            </div>
          </div>

          {/* Question card */}
          {currQ && (
            <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 space-y-5 shadow-xl">
              <div className="space-y-3">
                {currQ.category && (
                  <span className="inline-block rounded-lg bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                    {currQ.category}
                  </span>
                )}
                <p className="text-2xl font-extrabold leading-snug text-white">
                  {currQ.promptText}
                </p>
                {qMedia && (
                  <StageMediaView
                    asset={qMedia}
                    mutedByDefault={crowdOpen}
                    autoPlay={false}
                    maxHeightClass="max-h-44"
                  />
                )}
              </div>

              {/* Secret Answer */}
              <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-950/25 p-4">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  🔒 Richtige Antwort (nur Moderator sichtbar)
                </span>
                <p className="mt-1 text-xl font-black text-emerald-100">
                  {currQ.answerText}
                </p>
              </div>

              {/* Judge Buttons */}
              <div className="grid grid-cols-2 gap-4 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    updateSession(
                      (prev) =>
                        prev.mode === 'weakest_link'
                          ? answerFinalQuestion(prev, true)
                          : prev,
                      { sfx: 'correct' }
                    )
                  }
                  className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-base font-black text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500"
                >
                  <Check className="h-5 w-5" />
                  RICHTIG (Taste R)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateSession(
                      (prev) =>
                        prev.mode === 'weakest_link'
                          ? answerFinalQuestion(prev, false)
                          : prev,
                      { sfx: 'wrong' }
                    )
                  }
                  className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 py-4 text-base font-black text-white shadow-lg shadow-rose-600/20 hover:bg-rose-500"
                >
                  <X className="h-5 w-5" />
                  FALSCH (Taste F)
                </button>
              </div>
            </div>
          )}

          {/* Progress list */}
          <div className="flex items-center justify-center gap-2">
            {fn.questions.map((q, idx) => {
              const answered = playerAnswers[q.id] !== undefined;
              const isCorrect = playerAnswers[q.id] === true;
              const isCurrent = idx === fn.currentQuestionIndex;

              return (
                <div
                  key={q.id}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl text-xs font-black transition ${
                    isCurrent
                      ? 'border-2 border-indigo-400 bg-indigo-950/60 text-white'
                      : answered
                        ? isCorrect
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                        : 'border border-slate-800 bg-slate-900 text-slate-500'
                  }`}
                >
                  {answered ? (isCorrect ? '✓' : '✗') : idx + 1}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (fn.stage === 'SWITCH') {
      return (
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="rounded-3xl border-2 border-sky-500/50 bg-sky-950/20 p-8 text-center shadow-2xl">
            <span className="inline-block rounded-xl bg-sky-500/20 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-sky-300">
              🔄 SPIELERWECHSEL
            </span>
            <h2 className="mt-3 text-3xl font-black text-white">
              {p1?.name} ist fertig! Nun kommt {p2?.name}!
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Der erste Durchgang ist abgeschlossen. Jetzt wird getauscht!
            </p>

            <div className="mt-6 rounded-2xl border border-slate-700 bg-slate-900/90 p-5 text-left text-sm text-slate-200 space-y-2">
              <p className="font-bold text-sky-300">📋 Nächste Schritte:</p>
              <ul className="list-inside list-disc space-y-1 text-xs text-slate-300">
                <li>
                  <strong>{p1?.name}</strong> verlässt nun den Raum (oder setzt Kopfhörer auf).
                </li>
                <li>
                  <strong>{p2?.name}</strong> betritt den Raum und setzt sich auf den Stuhl.
                </li>
                <li>
                  <strong>{p2?.name}</strong> bekommt nun exakt dieselben {fn.questions.length} Fragen gestellt.
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? startFinalPlayer2(prev)
                      : prev,
                  { sfx: 'reveal' }
                )
              }
              className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-sky-600 px-8 py-4 text-base font-black text-white shadow-xl shadow-sky-600/30 hover:bg-sky-500"
            >
              <Play className="h-5 w-5" />
              2. Durchgang starten: {p2?.name} antwortet!
            </button>
          </div>
        </div>
      );
    }

    if (fn.stage === 'REVEAL') {
      const revealedCount = fn.revealIndex + 1;
      const allRevealed = fn.revealIndex >= fn.questions.length - 1;

      const p1RevealedCorrect = fn.questions
        .slice(0, revealedCount)
        .filter((q) => fn.player1Answers[q.id]).length;
      const p2RevealedCorrect = fn.questions
        .slice(0, revealedCount)
        .filter((q) => fn.player2Answers[q.id]).length;

      const winner = session.players.find((p) => p.id === fn.winnerPlayerId);

      return (
        <div className="mx-auto max-w-5xl space-y-5">
          {/* Header & Score comparison */}
          <div className="rounded-3xl border-2 border-indigo-500/40 bg-indigo-950/20 p-6 text-center shadow-2xl">
            <span className="inline-block rounded-xl bg-indigo-500/20 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-indigo-300">
              🏆 FINALE: FRAGE-FÜR-FRAGE ENTSCHEIDUNG
            </span>
            <h2 className="mt-2 text-2xl font-black text-white">
              Beide Spieler sind wieder im Raum!
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Löse die Fragen nacheinander auf, um die Spannung zu maximieren:
            </p>

            <div className="mt-6 grid grid-cols-2 gap-4">
              <div
                className={`rounded-2xl border-2 p-4 transition ${
                  allRevealed && fn.winnerPlayerId === p1?.id
                    ? 'border-emerald-400 bg-emerald-950/40 ring-2 ring-emerald-400/40'
                    : 'border-slate-800 bg-slate-900/80'
                }`}
              >
                <div className="text-4xl">{p1?.avatar ?? '👤'}</div>
                <h3 className="mt-2 text-lg font-black text-white">{p1?.name}</h3>
                <p className="text-3xl font-black text-emerald-400">
                  {p1RevealedCorrect}{' '}
                  <span className="text-base font-bold text-slate-400">
                    / {fn.questions.length}
                  </span>
                </p>
                {allRevealed && fn.winnerPlayerId === p1?.id && (
                  <span className="mt-2 inline-block rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300">
                    👑 GEWINNER!
                  </span>
                )}
              </div>

              <div
                className={`rounded-2xl border-2 p-4 transition ${
                  allRevealed && fn.winnerPlayerId === p2?.id
                    ? 'border-emerald-400 bg-emerald-950/40 ring-2 ring-emerald-400/40'
                    : 'border-slate-800 bg-slate-900/80'
                }`}
              >
                <div className="text-4xl">{p2?.avatar ?? '👤'}</div>
                <h3 className="mt-2 text-lg font-black text-white">{p2?.name}</h3>
                <p className="text-3xl font-black text-emerald-400">
                  {p2RevealedCorrect}{' '}
                  <span className="text-base font-bold text-slate-400">
                    / {fn.questions.length}
                  </span>
                </p>
                {allRevealed && fn.winnerPlayerId === p2?.id && (
                  <span className="mt-2 inline-block rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300">
                    👑 GEWINNER!
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Reveal Next Question Button */}
          {!allRevealed ? (
            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? nextFinalRevealQuestion(prev)
                      : prev,
                  { sfx: 'reveal' }
                )
              }
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-4 text-base font-black text-white shadow-xl shadow-indigo-600/25 hover:bg-indigo-500"
            >
              <Eye className="h-5 w-5" />
              Nächste Frage auflösen (Frage {fn.revealIndex + 2} von {fn.questions.length})
            </button>
          ) : winner ? (
            <div className="rounded-2xl border-2 border-emerald-500/60 bg-emerald-950/40 p-5 text-center shadow-xl">
              <span className="text-4xl">👑</span>
              <h3 className="mt-1 text-2xl font-black text-white">
                {winner.name} GEWINNT DAS MATCH!
              </h3>
              <p className="mt-1 text-xs text-emerald-300">
                Herzlichen Glückwunsch! Alle Fragen wurden erfolgreich ausgewertet.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-amber-500/60 bg-amber-950/40 p-5 text-center shadow-xl space-y-3">
              <span className="text-4xl">⚖️</span>
              <h3 className="mt-1 text-2xl font-black text-white">
                Unentschieden im Finale! ({p1RevealedCorrect} zu {p2RevealedCorrect})
              </h3>
              <p className="mt-1 text-xs text-amber-200">
                Beide Finalisten haben die gleiche Punktzahl erreicht.
              </p>
              <button
                type="button"
                onClick={() =>
                  updateSession(
                    (prev) =>
                      prev.mode === 'weakest_link'
                        ? startWeakestLinkTieBreaker(prev, [fn.player1Id, fn.player2Id])
                        : prev,
                    { sfx: 'reveal' }
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/25 hover:bg-amber-400"
              >
                <Swords className="h-4 w-4" />
                Stichfrage (Schätzfrage) starten!
              </button>
            </div>
          )}

          {/* List of revealed questions */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {fn.questions.slice(0, revealedCount).map((q, idx) => {
              const playerResults = [
                {
                  key: 'p1',
                  name: p1?.name ?? 'Spieler 1',
                  correct: Boolean(fn.player1Answers[q.id])
                },
                {
                  key: 'p2',
                  name: p2?.name ?? 'Spieler 2',
                  correct: Boolean(fn.player2Answers[q.id])
                }
              ];

              return (
                <div
                  key={q.id}
                  className="flex min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="shrink-0 rounded-lg bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-300">
                        Frage {idx + 1}
                      </span>
                      {q.category && (
                        <span className="min-w-0 truncate text-xs font-semibold text-indigo-300">
                          {q.category}
                        </span>
                      )}
                    </div>
                    <p className="break-words text-base font-extrabold text-white [overflow-wrap:anywhere]">
                      {q.promptText}
                    </p>
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-3 py-1.5 text-xs font-bold text-emerald-300">
                      <span className="break-words [overflow-wrap:anywhere]">
                        Antwort: {q.answerText}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {playerResults.map((res) => (
                      <div
                        key={res.key}
                        className={`flex min-w-0 items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                          res.correct
                            ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                            : 'border-rose-500/40 bg-rose-950/60 text-rose-300'
                        }`}
                      >
                        <span className="min-w-0 truncate">{res.name}</span>
                        <span className="shrink-0">
                          {res.correct ? '✓ Richtig' : '✗ Falsch'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
  }

  // QUESTIONING phase
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Round & Timer Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-rose-500/20 px-3 py-1 text-xs font-extrabold uppercase text-rose-300">
            Runde {session.roundNumber}
          </span>
          <span className="text-xs font-bold text-slate-300">
            Frage {Math.min(totalRequiredInRound, totalAnsweredInRound + 1)} von{' '}
            {totalRequiredInRound}{' '}
            <span className="text-slate-400">
              ({targetQuestionsPerPlayer} pro Spieler)
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {session.timer && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1">
              <span
                className={`font-mono text-base font-black ${
                  session.timer.remainingSeconds <= 10
                    ? 'text-rose-400'
                    : 'text-sky-300'
                }`}
              >
                {session.timer.remainingSeconds}s
              </span>
              <button
                onClick={toggleTimerRunning}
                className="rounded bg-slate-800 p-1 text-slate-200 hover:bg-slate-700"
                title="Runden-Timer Start/Pause"
              >
                {session.timer.running ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                onClick={() => resetTimer()}
                className="rounded bg-slate-800 p-1 text-slate-200 hover:bg-slate-700"
                title="Timer zurücksetzen"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            onClick={() =>
              updateSession(
                (prev) =>
                  prev.mode === 'weakest_link'
                    ? setWeakestLinkShowQuestionOnCrowd(
                        prev,
                        !prev.showQuestionOnCrowd
                      )
                    : prev,
                { recordUndo: false }
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            {session.showQuestionOnCrowd ? (
              <>
                <Eye className="h-3.5 w-3.5 text-emerald-400" />
                Frage im Publikum sichtbar
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                Frage im Publikum ausgeblendet
              </>
            )}
          </button>

          <button
            onClick={() =>
              updateSession(
                (prev) =>
                  prev.mode === 'weakest_link' ? startWeakestLinkVoting(prev) : prev,
                { sfx: 'buzzer' }
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <Vote className="h-4 w-4" />
            Runde beenden &amp; Abstimmung
          </button>
        </div>
      </div>

      {/* Active Player & Question Card */}
      {activePlayer && currentQ && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3.5">
              <span
                style={{
                  backgroundColor: `${activePlayer.color}25`,
                  borderColor: activePlayer.color
                }}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-2xl"
              >
                {activePlayer.avatar}
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-rose-400">
                  Frage {activeQuestionNumber} von {targetQuestionsPerPlayer}
                </p>
                <h2 className="text-xl font-black text-white">
                  {activePlayer.name}
                </h2>
              </div>
            </div>

            <div className="text-right">
              <p className="text-sm">{'❤️'.repeat(activePlayer.lives)}</p>
              <p className="text-xs text-slate-400">
                Diese Runde: ❌ {session.roundStats[activePlayer.id]?.wrong ?? 0} | ✓{' '}
                {session.roundStats[activePlayer.id]?.correct ?? 0}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {currentQ.category && (
              <span className="inline-block rounded-lg bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                {currentQ.category}
              </span>
            )}
            <p className="text-2xl font-extrabold leading-snug text-white">
              {currentQ.promptText}
            </p>
            {qMedia && (
              <StageMediaView
                asset={qMedia}
                mutedByDefault={crowdOpen}
                autoPlay={false}
                maxHeightClass="max-h-44"
              />
            )}
          </div>

          {/* Secret Answer */}
          <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-950/25 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                🔒 Richtige Antwort
              </span>
              <button
                onClick={() =>
                  updateSession(
                    (prev) =>
                      prev.mode === 'weakest_link'
                        ? setWeakestLinkAnswerRevealed(prev, !prev.answerRevealed)
                        : prev,
                    { recordUndo: false }
                  )
                }
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-slate-700"
              >
                {session.answerRevealed
                  ? 'Im Publikum wieder verbergen'
                  : 'Antwort kurz im Publikum einblenden (Leertaste)'}
              </button>
            </div>
            <p className="mt-1.5 text-xl font-black text-emerald-100">
              {currentQ.answerText}
            </p>
          </div>

          {/* Big Rapid-Fire Judge Buttons */}
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-12">
            <button
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? answerWeakestLinkQuestion(prev, true)
                      : prev,
                  { sfx: 'correct' }
                )
              }
              className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-base font-black text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 sm:col-span-5"
            >
              <Check className="h-5 w-5" />
              RICHTIG (Taste R)
            </button>

            <button
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'weakest_link'
                      ? answerWeakestLinkQuestion(prev, false)
                      : prev,
                  { sfx: 'wrong' }
                )
              }
              className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 py-4 text-base font-black text-white shadow-lg shadow-rose-600/20 hover:bg-rose-500 sm:col-span-5"
            >
              <X className="h-5 w-5" />
              FALSCH (Taste F)
            </button>

            <button
              onClick={() =>
                updateSession((prev) =>
                  prev.mode === 'weakest_link'
                    ? skipWeakestLinkQuestion(prev)
                    : prev
                )
              }
              className="flex items-center justify-center gap-1 rounded-2xl border border-slate-700 bg-slate-800 py-4 text-xs font-bold text-slate-300 hover:bg-slate-700 sm:col-span-2"
              title="Frage überspringen (selber Spieler bleibt dran)"
            >
              <SkipForward className="h-4 w-4" />
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Player Row Overview */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {session.players.map((p) => {
          const st = session.roundStats[p.id] ?? { correct: 0, wrong: 0, votes: 0 };
          const isCurrent = p.id === session.activePlayerId;
          return (
            <div
              key={p.id}
              onClick={() => {
                if (!p.eliminated) {
                  updateSession(
                    (prev) =>
                      prev.mode === 'weakest_link'
                        ? { ...prev, activePlayerId: p.id }
                        : prev,
                    { recordUndo: false }
                  );
                }
              }}
              className={`cursor-pointer rounded-2xl border p-3 transition ${
                p.eliminated
                  ? 'border-slate-800 bg-slate-950/40 opacity-40'
                  : isCurrent
                    ? 'border-rose-400 bg-rose-950/30 ring-2 ring-rose-500/40'
                    : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xl">{p.avatar}</span>
                <span className="text-xs">
                  {p.eliminated ? '💀 RAUS' : '❤️'.repeat(p.lives)}
                </span>
              </div>
              <p className="mt-1 truncate text-sm font-bold text-white">{p.name}</p>
              <div className="mt-0.5 flex items-center justify-between text-xs text-slate-400">
                <span>
                  ❌ <strong className="text-rose-400">{st.wrong}</strong> • ✓{' '}
                  <strong className="text-emerald-400">{st.correct}</strong>
                </span>
                {!p.eliminated && (
                  <span className="font-semibold text-rose-300">
                    {st.correct + st.wrong}/{targetQuestionsPerPlayer}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

