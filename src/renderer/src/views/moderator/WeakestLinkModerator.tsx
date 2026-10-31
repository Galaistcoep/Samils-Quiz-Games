import React, { useEffect } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  HeartCrack,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Vote,
  X
} from 'lucide-react';
import type { WeakestLinkSessionState } from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';
import {
  adjustWeakestLinkVote,
  answerWeakestLinkQuestion,
  deductWeakestLinkLife,
  setWeakestLinkAnswerRevealed,
  setWeakestLinkShowQuestionOnCrowd,
  skipWeakestLinkQuestion,
  startNextWeakestLinkRound,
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

  // Rapid-fire keyboard shortcuts for Moderator
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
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
  }, [session.phase, updateSession]);

  const survivors = session.players.filter((p) => !p.eliminated && p.lives > 0);
  const activePlayer = session.players.find((p) => p.id === session.activePlayerId);
  const currentQ = session.orderedQuestions[session.questionCursor] ?? null;
  const qMedia = currentQ?.promptMediaId
    ? (session.mediaMap[currentQ.promptMediaId] ?? null)
    : null;

  if (session.phase === 'VOTING') {
    const sortedSurvivors = [...survivors].sort((a, b) => {
      const wa = session.roundStats[a.id]?.wrong ?? 0;
      const wb = session.roundStats[b.id]?.wrong ?? 0;
      return wb - wa;
    });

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
            Optional Stimmen mitzählen oder direkt beim gewählten Spieler ein Leben abziehen:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {sortedSurvivors.map((p) => {
            const st = session.roundStats[p.id] ?? { correct: 0, wrong: 0, votes: 0 };
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{p.avatar}</span>
                    <div>
                      <p className="text-base font-extrabold text-white">{p.name}</p>
                      <p className="text-xs text-rose-400">
                        {'❤️'.repeat(p.lives)} ({p.lives} Leben)
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-base font-black text-rose-400">
                      ❌ {st.wrong} falsch
                    </p>
                    <p className="text-xs text-emerald-400">✓ {st.correct} richtig</p>
                  </div>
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
            : `Runde ${session.roundNumber + 1} starten`}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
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
          <span className="text-xs text-slate-400">
            Frage {(session.questionCursor % Math.max(1, session.orderedQuestions.length)) + 1}{' '}
            / {session.orderedQuestions.length}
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
                  Jetzt an der Reihe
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
              <p className="mt-0.5 text-xs text-slate-400">
                ❌ <strong className="text-rose-400">{st.wrong}</strong> • ✓{' '}
                <strong className="text-emerald-400">{st.correct}</strong>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

