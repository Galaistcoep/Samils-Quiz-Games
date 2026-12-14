import React from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Layers,
  Play,
  RotateCcw,
  UserCheck,
  X
} from 'lucide-react';
import type { JeopardySessionState } from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';
import {
  cancelJeopardyBuzzerSelection,
  cancelJeopardyClue,
  completeJeopardyClue,
  findJeopardyClue,
  getCurrentJeopardyBoard,
  getJeopardyBuzzerPoints,
  judgeJeopardyAttempt,
  passJeopardyTurnTimeout,
  revealJeopardyAnswer,
  selectJeopardyBuzzerPlayer,
  selectJeopardyClue,
  setJeopardyEffectivePoints,
  startNextJeopardyBoard,
  switchJeopardyBoard,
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
  const currentBoard = getCurrentJeopardyBoard(session);

  if (session.phase === 'BOARD_SUMMARY') {
    const nextBoard = session.data.boards[session.boardIndex + 1];
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-3xl border border-amber-500/40 bg-slate-900 p-8 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
          <Flame className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-extrabold text-white">
          {currentBoard.title} abgeschlossen!
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          Alle Felder des ersten Boards wurden gespielt. Jetzt wartet{' '}
          <strong className="text-amber-300">
            {nextBoard?.title ?? 'das 2. Board (Doppelte Punkte)'}
          </strong>
          !
        </p>

        <button
          onClick={() =>
            updateSession(
              (prev) =>
                prev.mode === 'jeopardy' ? startNextJeopardyBoard(prev) : prev,
              { sfx: 'fanfare' }
            )
          }
          className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-7 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/25 hover:bg-amber-400"
        >
          <Flame className="h-4 w-4" />
          2. Board (Doppelte Punkte) starten
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (session.phase === 'BOARD' || !session.activeClue) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
          {/* Board Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {session.data.boards.map((b, idx) => {
              const isCurrent = idx === session.boardIndex;
              return (
                <button
                  key={b.id}
                  onClick={() =>
                    updateSession((prev) =>
                      prev.mode === 'jeopardy'
                        ? switchJeopardyBoard(prev, idx)
                        : prev
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                    isCurrent
                      ? b.isDoublePoints
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {b.isDoublePoints ? (
                    <Flame className="h-3.5 w-3.5" />
                  ) : (
                    <Layers className="h-3.5 w-3.5" />
                  )}
                  {b.title}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span>Am Zug (Reihenfolge):</span>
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
            Rechtsklick schaltet Feld „gespielt / offen“ um
          </span>
        </div>

        <div
          style={{
            gridTemplateColumns: `repeat(${currentBoard.categories.length}, minmax(135px, 1fr))`
          }}
          className="grid gap-3 overflow-x-auto pb-2"
        >
          {currentBoard.categories.map((cat) => (
            <div key={cat.id} className="space-y-2.5">
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/50 px-3 py-2.5 text-center text-xs font-extrabold uppercase tracking-wider text-indigo-200">
                {cat.name.trim() || '(Ohne Namen)'}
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
                        { sfx: 'reveal' }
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
                      {currentBoard.isDoublePoints && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          2× BOARD
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                      {cl.promptText ||
                        (cl.promptMediaId || cl.promptMedia2Id
                          ? '[Medien-Hinweis]'
                          : '(Noch leer)')}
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
    session.boardIndex,
    session.activeClue.categoryId,
    session.activeClue.clueId
  );
  if (!found) return null;

  const { categoryName, clue } = found;
  const promptMedia = clue.promptMediaId
    ? (session.mediaMap[clue.promptMediaId] ?? null)
    : null;
  const promptMedia2 = clue.promptMedia2Id
    ? (session.mediaMap[clue.promptMedia2Id] ?? null)
    : null;
  const promptMediaList = [promptMedia, promptMedia2].filter(
    (m) => m !== null
  );
  const promptVisuals = promptMediaList.filter((m) => m.mediaType !== 'audio');
  const promptAudios = promptMediaList.filter((m) => m.mediaType === 'audio');
  const answerMedia = clue.answerMediaId
    ? (session.mediaMap[clue.answerMediaId] ?? null)
    : null;

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 md:grid-cols-12">
      {/* Left: Clue & Private Answer */}
      <div className="space-y-4 md:col-span-7">
        <div className="space-y-3.5 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                {currentBoard.title} • {categoryName}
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
              </div>
            </div>

            {session.timer && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 transition-all ${
                  session.timer.remainingSeconds === 0
                    ? 'border-rose-500 bg-rose-950/70 ring-2 ring-rose-500/40 shadow-lg shadow-rose-950/50'
                    : 'border-slate-700 bg-slate-950'
                }`}
              >
                <span
                  className={`font-mono text-lg font-black ${
                    session.timer.remainingSeconds === 0
                      ? 'text-rose-400 animate-pulse'
                      : session.timer.remainingSeconds <= 5
                        ? 'text-rose-400'
                        : 'text-sky-300'
                  }`}
                >
                  {session.timer.remainingSeconds === 0
                    ? '0s (Zeit um!)'
                    : `${session.timer.remainingSeconds}s`}
                </span>
                <button
                  onClick={toggleTimerRunning}
                  className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                  title={session.timer.running ? 'Timer pausieren' : 'Timer starten'}
                >
                  <Play className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => resetTimer()}
                  className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                  title="Timer zurücksetzen"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 sm:p-4">
            <div
              className={
                promptVisuals.length === 1 &&
                promptAudios.length === 0 &&
                Boolean(clue.promptText)
                  ? 'flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'
                  : 'space-y-2.5'
              }
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Hinweis im Publikum:
                </p>
                <p className="mt-1 break-words text-base font-semibold text-white sm:text-lg">
                  {clue.promptText ||
                    (promptMediaList.length > 0
                      ? '(Nur Medien-Hinweis)'
                      : '(Hinweis noch leer)')}
                </p>
              </div>
              {promptMediaList.length > 0 && (
                <div
                  className={
                    promptVisuals.length === 1 &&
                    promptAudios.length === 0 &&
                    Boolean(clue.promptText)
                      ? 'flex shrink-0 justify-center sm:max-w-[46%]'
                      : 'space-y-2'
                  }
                >
                  {promptVisuals.length > 0 && (
                    <div
                      className={
                        promptVisuals.length === 2
                          ? 'grid grid-cols-2 gap-2.5'
                          : 'flex justify-center'
                      }
                    >
                      {promptVisuals.map((asset) => (
                        <StageMediaView
                          key={asset.id}
                          asset={asset}
                          mutedByDefault={crowdOpen}
                          autoPlay={false}
                          compact
                          maxHeightClass="max-h-[clamp(6rem,20vh,12rem)]"
                        />
                      ))}
                    </div>
                  )}
                  {promptAudios.length > 0 && (
                    <div
                      className={
                        promptAudios.length === 2
                          ? 'grid grid-cols-1 gap-2 sm:grid-cols-2'
                          : 'flex justify-center'
                      }
                    >
                      {promptAudios.map((asset) => (
                        <StageMediaView
                          key={asset.id}
                          asset={asset}
                          mutedByDefault={crowdOpen}
                          autoPlay={false}
                          compact
                          slimAudio={promptVisuals.length > 0 || promptAudios.length > 1}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* SECRET ANSWER BOX */}
          <div className="rounded-2xl border-2 border-emerald-500/50 bg-emerald-950/25 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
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

            <div
              className={
                answerMedia && answerMedia.mediaType !== 'audio'
                  ? 'mt-2 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'
                  : 'mt-2 space-y-2.5'
              }
            >
              <div className="min-w-0 flex-1">
                <p className="break-words text-lg font-extrabold text-emerald-100 sm:text-xl">
                  {clue.answerText ||
                    (answerMedia ? '(Nur Medien-Antwort)' : '(Antwort noch leer)')}
                </p>
                {clue.moderatorNotes && (
                  <p className="mt-1.5 break-words text-xs italic text-amber-200/90">
                    Notiz: {clue.moderatorNotes}
                  </p>
                )}
              </div>
              {answerMedia && (
                <div
                  className={
                    answerMedia.mediaType !== 'audio'
                      ? 'flex shrink-0 justify-center sm:max-w-[45%]'
                      : 'flex justify-center'
                  }
                >
                  <StageMediaView
                    asset={answerMedia}
                    mutedByDefault={crowdOpen}
                    autoPlay={false}
                    compact
                    maxHeightClass="max-h-[clamp(5.5rem,18vh,11rem)]"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Turn / Buzzer Flow & Clue Resolution */}
      <div className="space-y-4 md:col-span-5">
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5">
          {(() => {
            const activeClue = session.activeClue;
            const fullPoints = activeClue.effectivePoints;
            const buzzerPoints = getJeopardyBuzzerPoints(fullPoints);
            const isTimerExpired = Boolean(
              session.timer && session.timer.remainingSeconds === 0
            );
            const turnPlayer =
              session.players.find((p) => p.id === activeClue.turnPlayerId) ??
              session.players[0];
            const activeBuzzerPlayer = session.players.find(
              (p) => p.id === activeClue.activeBuzzerPlayerId
            );
            const awardedPlayer = session.players.find(
              (p) => p.id === activeClue.awardedPlayerId
            );
            const eligibleBuzzerPlayers = session.players.filter(
              (p) => !activeClue.attemptedPlayerIds.includes(p.id)
            );

            return (
              <>
                {/* Stage 1: Turn Player Exclusive Attempt */}
                {activeClue.stage === 'TURN_ATTEMPT' && turnPlayer && (
                  <div
                    className={`space-y-3 rounded-2xl border-2 p-4 transition-all ${
                      isTimerExpired
                        ? 'border-rose-500/80 bg-rose-950/25 ring-1 ring-rose-500/40'
                        : 'border-indigo-500/60 bg-indigo-950/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                        <UserCheck className="h-4 w-4" />
                        1. Spieler am Zug (Volle Punkte)
                      </span>
                      <span className="rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-xs font-black text-amber-300">
                        ±{fullPoints} Pkt.
                      </span>
                    </div>

                    {isTimerExpired && (
                      <div className="flex items-center gap-2 rounded-xl border border-rose-500/60 bg-rose-950/70 px-3.5 py-2.5 text-xs font-bold text-rose-200 shadow-md">
                        <Clock className="h-4 w-4 shrink-0 text-rose-400 animate-pulse" />
                        <span>
                          ⏱ Zeit abgelaufen! Letzte-Sekunde-Antwort kann noch gewertet werden, oder starte jetzt die Buzzer-Phase:
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between rounded-xl border border-indigo-400/30 bg-slate-950/80 px-3.5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{turnPlayer.avatar}</span>
                        <div>
                          <p className="text-base font-extrabold text-white">
                            {turnPlayer.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            Aktuell: {turnPlayer.score} Pkt. • Darf als Erstes antworten
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() =>
                          updateSession(
                            (prev) =>
                              prev.mode === 'jeopardy'
                                ? judgeJeopardyAttempt(prev, turnPlayer.id, true)
                                : prev,
                            { sfx: 'correct' }
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500 shadow-md"
                      >
                        <Check className="h-4 w-4" />
                        Richtig (+{fullPoints})
                      </button>

                      <button
                        onClick={() =>
                          updateSession(
                            (prev) =>
                              prev.mode === 'jeopardy'
                                ? judgeJeopardyAttempt(prev, turnPlayer.id, false)
                                : prev,
                            { sfx: 'wrong' }
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-rose-500 shadow-md"
                      >
                        <X className="h-4 w-4" />
                        Falsch ({session.data.settings.deductOnWrong ? `-${fullPoints}` : '0'})
                      </button>
                    </div>

                    <button
                      onClick={() =>
                        updateSession(
                          (prev) =>
                            prev.mode === 'jeopardy'
                              ? passJeopardyTurnTimeout(prev)
                              : prev,
                          { sfx: 'buzzer' }
                        )
                      }
                      className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-black uppercase tracking-wider transition-all shadow-lg ${
                        isTimerExpired
                          ? 'border-2 border-amber-300 bg-amber-500 text-slate-950 shadow-amber-500/30 ring-2 ring-amber-400/50 hover:bg-amber-400'
                          : 'border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                      }`}
                    >
                      <Bell className="h-4 w-4 shrink-0" />
                      {isTimerExpired
                        ? `Buzzer-Phase jetzt starten (${buzzerPoints} Pkt.)`
                        : `Keine Antwort / Passt → Buzzer freigeben (${buzzerPoints} Pkt.)`}
                    </button>
                  </div>
                )}

                {/* Stage 2: Buzzer Open (Half Points) */}
                {activeClue.stage === 'BUZZER_OPEN' && (
                  <div className="space-y-3 rounded-2xl border-2 border-amber-500/60 bg-amber-950/25 p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                        <Bell className="h-4 w-4 animate-bounce" />
                        Buzzer frei! Wer hat gebuzzert?
                      </span>
                      <span className="rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-xs font-black text-amber-300">
                        ½ Punkte: ±{buzzerPoints} Pkt.
                      </span>
                    </div>

                    {eligibleBuzzerPlayers.length === 0 ? (
                      <p className="rounded-xl bg-slate-950/70 p-3 text-center text-xs text-slate-400">
                        Alle Spieler haben es bereits versucht.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs text-slate-300">
                          Klicke auf den Spieler, der physisch zuerst gebuzzert hat:
                        </p>
                        <div className="grid grid-cols-1 gap-2">
                          {session.players.map((p) => {
                            const alreadyTried =
                              activeClue.attemptedPlayerIds.includes(p.id);
                            return (
                              <button
                                key={p.id}
                                disabled={alreadyTried}
                                onClick={() =>
                                  updateSession(
                                    (prev) =>
                                      prev.mode === 'jeopardy'
                                        ? selectJeopardyBuzzerPlayer(prev, p.id)
                                        : prev,
                                    { sfx: 'reveal' }
                                  )
                                }
                                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                                  alreadyTried
                                    ? 'border-rose-500/30 bg-rose-950/20 opacity-50'
                                    : 'border-amber-500/40 bg-slate-950/80 hover:border-amber-400 hover:bg-amber-500/15'
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="text-xl">{p.avatar}</span>
                                  <div>
                                    <p className="text-sm font-bold text-white">
                                      {p.name}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                      {p.score} Pkt.
                                    </p>
                                  </div>
                                </div>
                                {alreadyTried ? (
                                  <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                    Bereits versucht
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-black text-slate-950">
                                    <Bell className="h-3 w-3" />
                                    Hat gebuzzert
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Stage 3: Selected Buzzer Player Answering (Half Points) */}
                {activeClue.stage === 'BUZZER_ATTEMPT' && activeBuzzerPlayer && (
                  <div
                    className={`space-y-3 rounded-2xl border-2 p-4 transition-all ${
                      isTimerExpired
                        ? 'border-rose-500/80 bg-rose-950/25 ring-1 ring-rose-500/40'
                        : 'border-amber-400 bg-amber-950/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                        <Bell className="h-4 w-4" />
                        Buzzer-Antwort (Halbe Punkte)
                      </span>
                      <span className="rounded-lg bg-amber-500/25 px-2.5 py-0.5 text-xs font-black text-amber-200">
                        ±{buzzerPoints} Pkt.
                      </span>
                    </div>

                    {isTimerExpired && (
                      <div className="flex items-center gap-2 rounded-xl border border-rose-500/60 bg-rose-950/70 px-3.5 py-2.5 text-xs font-bold text-rose-200 shadow-md">
                        <Clock className="h-4 w-4 shrink-0 text-rose-400 animate-pulse" />
                        <span>
                          ⏱ Buzzer-Zeit abgelaufen! Letzte-Sekunde-Antwort kann noch gewertet werden:
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between rounded-xl border border-amber-400/40 bg-slate-950/85 px-3.5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{activeBuzzerPlayer.avatar}</span>
                        <div>
                          <p className="text-base font-extrabold text-white">
                            {activeBuzzerPlayer.name} antwortet...
                          </p>
                          <p className="text-xs text-slate-400">
                            Aktuell: {activeBuzzerPlayer.score} Pkt.
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          updateSession((prev) =>
                            prev.mode === 'jeopardy'
                              ? cancelJeopardyBuzzerSelection(prev)
                              : prev
                          )
                        }
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        Andere Wahl
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() =>
                          updateSession(
                            (prev) =>
                              prev.mode === 'jeopardy'
                                ? judgeJeopardyAttempt(
                                    prev,
                                    activeBuzzerPlayer.id,
                                    true
                                  )
                                : prev,
                            { sfx: 'correct' }
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500 shadow-md"
                      >
                        <Check className="h-4 w-4" />
                        Richtig (+{buzzerPoints})
                      </button>

                      <button
                        onClick={() =>
                          updateSession(
                            (prev) =>
                              prev.mode === 'jeopardy'
                                ? judgeJeopardyAttempt(
                                    prev,
                                    activeBuzzerPlayer.id,
                                    false
                                  )
                                : prev,
                            { sfx: 'wrong' }
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-rose-500 shadow-md"
                      >
                        <X className="h-4 w-4" />
                        Falsch ({session.data.settings.deductOnWrong ? `-${buzzerPoints}` : '0'})
                      </button>
                    </div>

                    {isTimerExpired && (
                      <button
                        onClick={() =>
                          updateSession(
                            (prev) =>
                              prev.mode === 'jeopardy'
                                ? passJeopardyTurnTimeout(prev)
                                : prev,
                            { sfx: 'wrong' }
                          )
                        }
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/40 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-900/50"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        Zeit abgelaufen ({session.data.settings.deductOnWrong ? `-${buzzerPoints}` : '0'}) → Buzzer wieder öffnen
                      </button>
                    )}
                  </div>
                )}

                {/* Stage 4: Resolved Banner */}
                {activeClue.stage === 'RESOLVED' && (
                  <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/20 p-4 text-center">
                    {awardedPlayer ? (
                      <p className="text-sm font-bold text-emerald-300">
                        ✅ {awardedPlayer.avatar} {awardedPlayer.name} hat die Frage gelöst!
                      </p>
                    ) : (
                      <p className="text-sm font-bold text-slate-300">
                        Keine richtige Antwort — Frage abgeschlossen.
                      </p>
                    )}
                  </div>
                )}
              </>
            );
          })()}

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
                Niemand buzzert / Antwort im Publikum aufdecken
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
              Feld abschließen &amp; nächster Spieler ist dran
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
