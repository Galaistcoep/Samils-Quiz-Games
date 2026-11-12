import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  Image as ImageIcon,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  Trophy,
  XCircle
} from 'lucide-react';
import type { ScaleSessionState } from '@shared/game-state';
import { formatScaleValue, getMediaAssetUrl } from '@shared/schema';
import { StageMediaView } from '../../components/media/StageMediaView';
import {
  advanceScaleTurn,
  getOrderedScaleRemainingItems,
  getValidScaleSlotIndices,
  isValidScaleSlot,
  passScaleTurnTimeout,
  reshuffleScaleCrowdOrder,
  revealScalePlacement,
  selectScaleCandidateSlot,
  selectScalePoolItem,
  startNextScaleRound,
  toggleScaleCrowdOrder,
  toggleScaleShowValues
} from '../../engine/scale-engine';
import { useSessionStore } from '../../store/use-session-store';

interface Props {
  session: ScaleSessionState;
}

export const ScaleModerator: React.FC<Props> = ({ session }) => {
  const updateSession = useSessionStore((s) => s.updateSession);
  const adjustPlayerLives = useSessionStore((s) => s.adjustPlayerLives);
  const toggleTimerRunning = useSessionStore((s) => s.toggleTimerRunning);
  const resetTimer = useSessionStore((s) => s.resetTimer);
  const crowdOpen = useSessionStore((s) => s.crowdStatus.isOpen);

  const round = session.data.rounds[session.roundIndex];
  const activePlayer = session.players[session.activePlayerIndex];

  if (!round) return null;

  if (session.phase === 'ROUND_SUMMARY') {
    const awards = session.lastRoundResults ?? [];
    return (
      <div className="mx-auto mt-6 max-w-2xl rounded-3xl border border-emerald-500/30 bg-slate-900 p-8 text-center shadow-2xl">
        <Sparkles className="mx-auto mb-3 h-12 w-12 text-emerald-400" />
        <h2 className="text-2xl font-extrabold text-white">
          Skala „{round.title}“ abgeschlossen!
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Punktevergabe dieser Runde (Gewinner erhalten {session.players.length} Punkte):
        </p>

        {awards.length > 0 && (
          <div className="mt-5 space-y-2 text-left">
            {[...awards]
              .sort((a, b) => b.pointsAwarded - a.pointsAwarded)
              .map((entry) => {
                const currentTotal =
                  session.players.find((p) => p.id === entry.playerId)?.score ??
                  entry.pointsAwarded;
                return (
                  <div
                    key={entry.playerId}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{entry.avatar}</span>
                      <div>
                        <p className="text-sm font-bold text-white">
                          {entry.playerName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {entry.survived
                            ? 'Überlebt (Noch Leben übrig)'
                            : entry.eliminatedCycle
                              ? `Ausgeschieden in Durchgang ${entry.eliminatedCycle}`
                              : 'Letzte(r) im Spiel'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-black text-emerald-300">
                        <Trophy className="h-3.5 w-3.5" />+{entry.pointsAwarded} Pkt.
                      </span>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Gesamt: {currentTotal} Pkt.
                      </p>
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        <button
          onClick={() =>
            updateSession(
              (prev) => (prev.mode === 'scale' ? startNextScaleRound(prev) : prev),
              { sfx: 'reveal' }
            )
          }
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-500"
        >
          Nächste Skala starten (Leben zurücksetzen)
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const currentItem = session.currentItem;
  const itemMedia =
    currentItem?.mediaId ? (session.mediaMap[currentItem.mediaId] ?? null) : null;
  const validSlots = currentItem
    ? getValidScaleSlotIndices(session.placedItems, currentItem)
    : [];

  const handleReveal = (): void => {
    if (!currentItem || session.candidateSlotIndex === null) return;
    const willBeCorrect = isValidScaleSlot(
      session.placedItems,
      currentItem,
      session.candidateSlotIndex
    );
    updateSession(
      (prev) => (prev.mode === 'scale' ? revealScalePlacement(prev) : prev),
      { sfx: willBeCorrect ? 'correct' : 'lifeLost' }
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Top Bar: Turn, Value Visibility Toggle & Player Lives Management */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Skala {session.roundIndex + 1}/{session.data.rounds.length} • Durchgang{' '}
              {session.turnCycle} • Noch {session.remainingItems.length} Optionen im Pool
            </span>
            <h2 className="text-lg font-extrabold text-white">{round.title}</h2>
          </div>

          <button
            type="button"
            onClick={() =>
              updateSession(
                (prev) =>
                  prev.mode === 'scale' ? toggleScaleShowValues(prev) : prev,
                { recordUndo: false }
              )
            }
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
              session.showPlacedValues
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
            }`}
            title="Schaltet um, ob die Zahlenwerte im Publikums-Fenster angezeigt werden (Start-Anker bleibt immer sichtbar)"
          >
            {session.showPlacedValues ? (
              <>
                <Eye className="h-4 w-4 text-emerald-400" />
                Werte im Publikum: SICHTBAR
              </>
            ) : (
              <>
                <EyeOff className="h-4 w-4 text-amber-400" />
                Werte im Publikum: VERDECKT (nur Start-Anker)
              </>
            )}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'scale' ? toggleScaleCrowdOrder(prev) : prev,
                  { recordUndo: false }
                )
              }
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                session.randomizeCrowdOrder
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
              title="Schaltet um, ob Optionen im Publikum zufällig gemischt oder in Erstell-Reihenfolge angezeigt werden"
            >
              {session.randomizeCrowdOrder ? (
                <>
                  <Shuffle className="h-4 w-4 text-sky-400" />
                  Pool: GEMISCHT
                </>
              ) : (
                <>
                  <ListOrdered className="h-4 w-4 text-slate-400" />
                  Pool: ORIGINAL
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                updateSession(
                  (prev) =>
                    prev.mode === 'scale' ? reshuffleScaleCrowdOrder(prev) : prev,
                  { recordUndo: false }
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-extrabold text-sky-300 transition hover:border-sky-500/50 hover:bg-sky-500/15"
              title="Publikums-Pool jetzt neu durchmischen"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Neu mischen
            </button>
          </div>

          {session.timer && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 shadow-inner">
              <Timer className="h-4 w-4 text-amber-400" />
              <span
                className={`text-sm font-black tabular-nums ${
                  session.timer.remainingSeconds === 0
                    ? 'animate-pulse text-rose-400'
                    : session.timer.remainingSeconds <= 5
                      ? 'text-amber-300'
                      : 'text-white'
                }`}
              >
                {session.timer.remainingSeconds}s
                {session.timer.remainingSeconds === 0 && ' (Zeit um!)'}
              </span>
              <button
                type="button"
                onClick={toggleTimerRunning}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  session.timer.running
                    ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                    : 'bg-emerald-600 text-white hover:bg-emerald-500'
                }`}
                title={
                  session.timer.running
                    ? 'Timer pausieren'
                    : 'Timer manuell für diesen Zug starten'
                }
              >
                {session.timer.running ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Start
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => resetTimer()}
                className="rounded-lg bg-slate-800 p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
                title="Timer zurücksetzen"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Players & Moderator Life Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {session.players.map((p, idx) => {
            const isTurn = idx === session.activePlayerIndex;
            return (
              <div
                key={p.id}
                onClick={() => {
                  if (!p.eliminated && session.phase === 'PLACING') {
                    updateSession(
                      (prev) =>
                        prev.mode === 'scale'
                          ? { ...prev, activePlayerIndex: idx }
                          : prev,
                      { recordUndo: false }
                    );
                  }
                }}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-1.5 transition ${
                  p.eliminated
                    ? 'border-rose-900/40 bg-rose-950/20 opacity-55'
                    : isTurn
                      ? 'border-emerald-400 bg-emerald-950/40 ring-2 ring-emerald-400/30'
                      : 'border-slate-700 bg-slate-950/80 hover:border-slate-500'
                }`}
              >
                <span className="text-lg">{p.avatar}</span>
                <div>
                  <p className="text-xs font-bold text-white">
                    {p.name}{' '}
                    <span className="text-[10px] text-amber-300">
                      ({p.score} Pkt.)
                    </span>
                  </p>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-bold text-rose-400">
                      {p.lives} ❤️
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adjustPlayerLives(p.id, -1);
                      }}
                      title="1 Leben abziehen"
                      className="rounded bg-slate-800 px-1.5 text-[10px] font-bold text-rose-300 hover:bg-slate-700"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adjustPlayerLives(p.id, 1);
                      }}
                      title="1 Leben zurückgeben"
                      className="rounded bg-slate-800 px-1.5 text-[10px] font-bold text-emerald-300 hover:bg-slate-700"
                    >
                      +1 ❤️
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Horizontal Scale Preview & Slot Selector (Left = Low -> Right = High) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="rounded-lg bg-sky-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-sky-300">
            ◀ LOW: {round.bottomLabel}
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            2. Horizontale Skala — Position für „{currentItem?.label ?? '—'}“ wählen
          </span>
          <span className="rounded-lg bg-emerald-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            HIGH: {round.topLabel} ▶
          </span>
        </div>

        <div className="flex items-stretch gap-2 overflow-x-auto py-3">
          {Array.from({ length: session.placedItems.length + 1 }).map(
            (_, slotIndex) => {
              const itemAfterSlot =
                slotIndex < session.placedItems.length
                  ? session.placedItems[slotIndex]
                  : null;
              const itemAfterMedia = itemAfterSlot?.mediaId
                ? (session.mediaMap[itemAfterSlot.mediaId] ?? null)
                : null;
              const isSelected = session.candidateSlotIndex === slotIndex;
              const isSecretlyValid = validSlots.includes(slotIndex);

              return (
                <React.Fragment key={`h-slot-${slotIndex}`}>
                  {/* Slot Button between placed items */}
                  <button
                    type="button"
                    disabled={session.phase !== 'PLACING' || !currentItem}
                    onClick={() =>
                      updateSession(
                        (prev) =>
                          prev.mode === 'scale'
                            ? selectScaleCandidateSlot(prev, slotIndex)
                            : prev,
                        { recordUndo: false }
                      )
                    }
                    className={`flex min-w-[92px] shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed px-3 py-3 text-center transition ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500/25 text-amber-100 shadow-lg shadow-amber-500/20'
                        : isSecretlyValid
                          ? 'border-emerald-500/50 bg-emerald-950/25 text-emerald-300 hover:border-emerald-400'
                          : 'border-slate-700 bg-slate-950/50 text-slate-400 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    <span className="text-[11px] font-black uppercase">
                      Slot #{slotIndex + 1}
                    </span>
                    {isSelected && currentItem && (
                      <span className="mt-1 break-words text-[11px] font-bold leading-tight text-amber-200 [overflow-wrap:anywhere]">
                        👉 {currentItem.label}
                      </span>
                    )}
                    {isSecretlyValid && (
                      <span className="mt-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-emerald-300">
                        ✓ Korrekt
                      </span>
                    )}
                  </button>

                  {/* Placed Item Card */}
                  {itemAfterSlot && (
                    <div className="flex w-32 shrink-0 flex-col items-center justify-between rounded-2xl border-2 border-rose-500/40 bg-slate-950 p-2.5 text-center shadow-md sm:w-36">
                      <span className="text-[10px] font-bold uppercase text-slate-500">
                        Pos. {slotIndex + 1}
                      </span>
                      <div className="my-1.5 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
                        {itemAfterMedia && itemAfterMedia.mediaType === 'image' ? (
                          <img
                            src={getMediaAssetUrl(itemAfterMedia.fileName)}
                            alt={itemAfterSlot.label}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-6 w-6 text-slate-600" />
                        )}
                      </div>
                      <p className="w-full break-words text-xs font-extrabold uppercase leading-tight text-white [overflow-wrap:anywhere]">
                        {itemAfterSlot.label}
                      </p>
                      <span className="mt-1 rounded-lg bg-rose-500/20 px-2 py-0.5 text-xs font-black text-rose-300">
                        {formatScaleValue(itemAfterSlot, round.unit)}
                      </span>
                    </div>
                  )}
                </React.Fragment>
              );
            }
          )}
        </div>
      </div>

      {/* Bottom Split: Left = Option Pool to choose from, Right = Selected Option & Secret Value */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Option Pool */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              1. Freistehende Optionen ({session.remainingItems.length}) — Spieler wählt eine Option:
            </h3>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2.5">
            {getOrderedScaleRemainingItems(session).map((it) => {
              const isCurrent = currentItem?.id === it.id;
              const media = it.mediaId ? (session.mediaMap[it.mediaId] ?? null) : null;
              return (
                <button
                  key={it.id}
                  type="button"
                  disabled={session.phase !== 'PLACING'}
                  onClick={() =>
                    updateSession(
                      (prev) =>
                        prev.mode === 'scale'
                          ? selectScalePoolItem(prev, it.id)
                          : prev,
                      { recordUndo: false }
                    )
                  }
                  className={`flex flex-col items-center rounded-2xl border-2 p-2.5 text-center transition ${
                    isCurrent
                      ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/30'
                      : 'border-slate-800 bg-slate-950/80 hover:border-rose-500/50 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
                    {media && media.mediaType === 'image' ? (
                      <img
                        src={getMediaAssetUrl(media.fileName)}
                        alt={it.label}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-slate-600" />
                    )}
                  </div>
                  <span className="mt-1.5 w-full break-words text-xs font-extrabold uppercase leading-tight text-white [overflow-wrap:anywhere]">
                    {it.label}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-emerald-400/80">
                    🔒 {formatScaleValue(it, round.unit)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Option Control & Reveal */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4 lg:col-span-5">
          {activePlayer && (
            <div className="flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-950/30 px-4 py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{activePlayer.avatar}</span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                    Aktuell am Zug
                  </p>
                  <p className="text-sm font-extrabold text-white">
                    {activePlayer.name}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-400">
                <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
                {activePlayer.lives} Leben
              </div>
            </div>
          )}

          {currentItem && (
            <>
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-950 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Gewählte Option:
                  </p>
                  <p className="mt-0.5 break-words text-lg font-black uppercase leading-tight text-white [overflow-wrap:anywhere]">
                    {currentItem.label}
                  </p>
                  <p className="mt-1 text-xs font-bold text-emerald-400">
                    🔒 Wahrer Wert: {formatScaleValue(currentItem, round.unit)}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Korrekter Slot:{' '}
                    {validSlots.map((idx) => `Slot #${idx + 1}`).join(', ')}
                  </p>
                </div>
                {itemMedia &&
                  (itemMedia.mediaType === 'image' ? (
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
                      <img
                        src={getMediaAssetUrl(itemMedia.fileName)}
                        alt={currentItem.label}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-20 shrink-0">
                      <StageMediaView
                        asset={itemMedia}
                        mutedByDefault={crowdOpen}
                        autoPlay={false}
                        maxHeightClass="max-h-20"
                      />
                    </div>
                  ))}
              </div>

              {session.phase === 'PLACING' ? (
                <div className="space-y-2">
                  <button
                    disabled={session.candidateSlotIndex === null}
                    onClick={handleReveal}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Eye className="h-4 w-4" />
                    {session.candidateSlotIndex === null
                      ? 'Oben auf der Skala erst einen Slot wählen…'
                      : `Slot #${session.candidateSlotIndex + 1} jetzt einloggen & auflösen!`}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateSession(
                        (prev) =>
                          prev.mode === 'scale'
                            ? passScaleTurnTimeout(prev)
                            : prev,
                        { sfx: 'lifeLost' }
                      )
                    }
                    className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      session.timer?.remainingSeconds === 0
                        ? 'border-rose-500 bg-rose-600/30 text-rose-200 ring-2 ring-rose-500/50 hover:bg-rose-600/40'
                        : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-rose-500/50 hover:bg-rose-950/30 hover:text-rose-200'
                    }`}
                    title="Spieler hat keine Antwort abgegeben oder Zeit ist abgelaufen. 1 Leben wird abgezogen, keine geheimen Werte werden verraten, Zug wechselt."
                  >
                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                    Keine Antwort / Zeit abgelaufen (1 Leben abziehen & Weiter)
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div
                    className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold ${
                      session.lastPlacementCorrect
                        ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                        : 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {session.lastPlacementCorrect ? (
                      <>
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                        <span>
                          Richtig eingeordnet! {activePlayer?.name} behält alle Leben.
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
                        <span>
                          Falsch! {activePlayer?.name} verliert 1 Leben ❤️ (Option geht
                          zurück in den Pool).
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    onClick={() =>
                      updateSession(
                        (prev) => (prev.mode === 'scale' ? advanceScaleTurn(prev) : prev),
                        { sfx: 'reveal' }
                      )
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 text-sm font-extrabold text-white hover:bg-indigo-500"
                  >
                    Nächster Zug / Weiter
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}

          {!currentItem && session.phase === 'PLACING' && (
            <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950 p-4 text-center">
              <p className="text-xs font-medium text-slate-400">
                Wähle links im Pool eine freistehende Option für{' '}
                {activePlayer?.name ?? 'den Spieler'} aus.
              </p>
              <button
                type="button"
                onClick={() =>
                  updateSession(
                    (prev) =>
                      prev.mode === 'scale'
                        ? passScaleTurnTimeout(prev)
                        : prev,
                    { sfx: 'lifeLost' }
                  )
                }
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  session.timer?.remainingSeconds === 0
                    ? 'border-rose-500 bg-rose-600/30 text-rose-200 ring-2 ring-rose-500/50 hover:bg-rose-600/40'
                    : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-rose-500/50 hover:bg-rose-950/30 hover:text-rose-200'
                }`}
                title="Spieler hat keine Antwort abgegeben oder Zeit ist abgelaufen. 1 Leben wird abgezogen, keine Auflösung auf der Skala, Zug wechselt zum nächsten Spieler."
              >
                <AlertTriangle className="h-4 w-4 text-rose-400" />
                Keine Antwort / Zeit abgelaufen (1 Leben abziehen & Weiter)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

