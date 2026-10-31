import React from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  Play,
  RotateCcw,
  Sparkles,
  X
} from 'lucide-react';
import type { JeopardySessionState } from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';
import {
  cancelJeopardyClue,
  completeJeopardyClue,
  findJeopardyClue,
  judgeJeopardyAttempt,
  revealJeopardyAnswer,
  selectJeopardyClue,
  setJeopardyEffectivePoints,
  toggleJeopardyTilePlayed
} from '../../engine/jeopardy-engine';
import { useSessionStore } from '../../store/use-session-store';

interface Props {
  session: JeopardySessionState;
}

export const JeopardyModerator: React.FC<Props> = ({ session }) => {
  const updateSession = useSessionStore((s) => s.updateSession);
  const crowdOpen = useSessionStore((s) => s.crowdStatus.isOpen);
  const toggleTimerRunning = useSessionStore((s) => s.toggleTimerRunning);
  const resetTimer = useSessionStore((s) => s.resetTimer);

  const playedSet = new Set(session.playedClueIds);

  if (session.phase === 'BOARD' || !session.activeClue) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span>Aktuelle Board-Auswahl bei:</span>
            <div className="flex flex-wrap gap-1.5">
              {session.players.map((p) => (
                <button
                  key={p.id}
                  onClick={() =>
                    updateSession((prev) =>
                      prev.mode === 'jeopardy'
                        ? { ...prev, chooserPlayerId: p.id }
                        : prev
                    )
                  }
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    session.chooserPlayerId === p.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {p.avatar} {p.name}
                </button>
              ))}
            </div>
          </div>

          <span className="text-xs text-slate-500">
            Tipp: Rechtsklick auf ein Feld schaltet „gespielt / offen“ um
          </span>
        </div>

        <div
          style={{
            gridTemplateColumns: `repeat(${session.data.categories.length}, minmax(170px, 1fr))`
          }}
          className="grid gap-3 overflow-x-auto pb-2"
        >
          {session.data.categories.map((cat) => (
            <div key={cat.id} className="space-y-2.5">
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/50 px-3 py-2.5 text-center text-xs font-extrabold uppercase tracking-wider text-indigo-200">
                {cat.name}
              </div>

              {cat.clues.map((cl) => {
                const isPlayed = playedSet.has(cl.id);
                return (
                  <button
                    key={cl.id}
                    onClick={() =>
                      updateSession(
                        (prev) =>
                          prev.mode === 'jeopardy'
                            ? selectJeopardyClue(prev, cat.id, cl.id)
                            : prev,
                        { sfx: cl.isBonus ? 'fanfare' : 'reveal' }
                      )
                    }
                    onContextMenu={(e) => {
                      e.preventDefault();
                      updateSession((prev) =>
                        prev.mode === 'jeopardy'
                          ? toggleJeopardyTilePlayed(prev, cl.id)
                          : prev
                      );
                    }}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      isPlayed
                        ? 'border-slate-800/70 bg-slate-900/30 opacity-45 hover:opacity-75'
                        : 'border-slate-700/80 bg-slate-900/90 hover:border-indigo-400 hover:bg-indigo-950/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-black text-amber-300">
                        {cl.points}
                      </span>
                      {cl.isBonus && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          <Sparkles className="h-3 w-3" />
                          2× BONUS
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                      {cl.promptText || '[Medien-Hinweis]'}
                    </p>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Active Clue View
  const found = findJeopardyClue(
    session.data,
    session.activeClue.categoryId,
    session.activeClue.clueId
  );
  if (!found) return null;

  const { categoryName, clue } = found;
  const promptMedia = clue.promptMediaId
    ? (session.mediaMap[clue.promptMediaId] ?? null)
    : null;
  const answerMedia = clue.answerMediaId
    ? (session.mediaMap[clue.answerMediaId] ?? null)
    : null;

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Clue & Private Answer */}
      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                {categoryName}
              </span>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-xs text-slate-400">Punktwert:</span>
                <input
                  type="number"
                  step={50}
                  value={session.activeClue.effectivePoints}
                  onChange={(e) =>
                    updateSession(
                      (prev) =>
                        prev.mode === 'jeopardy'
                          ? setJeopardyEffectivePoints(
                              prev,
                              Number(e.target.value) || 0
                            )
                          : prev,
                      { recordUndo: false }
                    )
                  }
                  className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm font-black text-amber-300"
                />
                {clue.isBonus && (
                  <span className="rounded-lg bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                    Bonus-Feld aktiv!
                  </span>
                )}
              </div>
            </div>

            {session.timer && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5">
                <span
                  className={`font-mono text-lg font-black ${
                    session.timer.remainingSeconds <= 5
                      ? 'text-rose-400'
                      : 'text-sky-300'
                  }`}
                >
                  {session.timer.remainingSeconds}s
                </span>
                <button
                  onClick={toggleTimerRunning}
                  className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                >
                  <Play className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => resetTimer()}
                  className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Hinweis im Publikum:
            </p>
            <p className="mt-1 text-lg font-semibold text-white">
              {clue.promptText || '(Nur Medien-Hinweis)'}
            </p>
            {promptMedia && (
              <div className="mt-3">
                <StageMediaView
                  asset={promptMedia}
                  mutedByDefault={crowdOpen}
                  autoPlay={false}
                  maxHeightClass="max-h-48"
                />
              </div>
            )}
          </div>

          {/* SECRET ANSWER BOX */}
          <div className="rounded-2xl border-2 border-emerald-500/50 bg-emerald-950/25 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                🔒 Geheime richtige Antwort
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  session.activeClue.answerRevealed
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {session.activeClue.answerRevealed
                  ? 'Im Publikum sichtbar'
                  : 'Im Publikum noch verdeckt'}
              </span>
            </div>
            <p className="mt-2 text-xl font-extrabold text-emerald-100">
              {clue.answerText}
            </p>
            {clue.moderatorNotes && (
              <p className="mt-2 text-xs italic text-amber-200/90">
                Notiz: {clue.moderatorNotes}
              </p>
            )}
            {answerMedia && (
              <div className="mt-3">
                <StageMediaView
                  asset={answerMedia}
                  mutedByDefault={crowdOpen}
                  autoPlay={false}
                  maxHeightClass="max-h-36"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Player Scoring & Clue Resolution */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Spieler-Antwort werten ({session.activeClue.effectivePoints} Punkte)
          </h3>

          <div className="space-y-2">
            {session.players.map((p) => {
              const attempted = session.activeClue?.attemptedPlayerIds.includes(p.id);
              const awarded = session.activeClue?.awardedPlayerId === p.id;

              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                    awarded
                      ? 'border-emerald-500 bg-emerald-500/15'
                      : attempted
                        ? 'border-rose-500/40 bg-rose-950/20 opacity-75'
                        : 'border-slate-800 bg-slate-950/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">{p.avatar}</span>
                    <div>
                      <p className="text-sm font-bold text-white">{p.name}</p>
                      <p className="text-[11px] text-slate-400">{p.score} Pkt.</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={Boolean(session.activeClue?.awardedPlayerId)}
                      onClick={() =>
                        updateSession(
                          (prev) =>
                            prev.mode === 'jeopardy'
                              ? judgeJeopardyAttempt(prev, p.id, true)
                              : prev,
                          { sfx: 'correct' }
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-35"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Richtig
                    </button>

                    <button
                      disabled={
                        attempted || Boolean(session.activeClue?.awardedPlayerId)
                      }
                      onClick={() =>
                        updateSession(
                          (prev) =>
                            prev.mode === 'jeopardy'
                              ? judgeJeopardyAttempt(prev, p.id, false)
                              : prev,
                          { sfx: 'wrong' }
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600/80 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-35"
                    >
                      <X className="h-3.5 w-3.5" />
                      Falsch
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-4">
            {!session.activeClue.answerRevealed && (
              <button
                onClick={() =>
                  updateSession(
                    (prev) =>
                      prev.mode === 'jeopardy' ? revealJeopardyAnswer(prev) : prev,
                    { sfx: 'reveal' }
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/50 bg-indigo-600/25 py-2.5 text-xs font-bold text-indigo-200 hover:bg-indigo-600/40"
              >
                <Eye className="h-4 w-4" />
                Antwort im Publikum aufdecken
              </button>
            )}

            <button
              onClick={() =>
                updateSession((prev) =>
                  prev.mode === 'jeopardy' ? completeJeopardyClue(prev) : prev
                )
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-500"
            >
              <CheckCircle2 className="h-4 w-4" />
              Feld abschließen &amp; zurück zum Board
            </button>

            <button
              onClick={() =>
                updateSession((prev) =>
                  prev.mode === 'jeopardy' ? cancelJeopardyClue(prev) : prev
                )
              }
              className="w-full rounded-xl py-2 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              Abbrechen (Feld offen lassen)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

