import React from 'react';
import { ArrowRight, CheckCircle2, Eye, Sparkles, XCircle } from 'lucide-react';
import type { ScaleSessionState } from '@shared/game-state';
import { formatScaleValue } from '@shared/schema';
import { StageMediaView } from '../../components/media/StageMediaView';
import {
  advanceScaleTurn,
  getValidScaleSlotIndices,
  isValidScaleSlot,
  revealScalePlacement,
  selectScaleCandidateSlot,
  startNextScaleRound
} from '../../engine/scale-engine';
import { useSessionStore } from '../../store/use-session-store';

interface Props {
  session: ScaleSessionState;
}

export const ScaleModerator: React.FC<Props> = ({ session }) => {
  const updateSession = useSessionStore((s) => s.updateSession);
  const crowdOpen = useSessionStore((s) => s.crowdStatus.isOpen);

  const round = session.data.rounds[session.roundIndex];
  const activePlayer = session.players[session.activePlayerIndex];

  if (!round) return null;

  if (session.phase === 'ROUND_SUMMARY') {
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-3xl border border-emerald-500/30 bg-slate-900 p-8 text-center">
        <Sparkles className="mx-auto mb-3 h-12 w-12 text-emerald-400" />
        <h2 className="text-xl font-extrabold text-white">
          Skala „{round.title}“ abgeschlossen!
        </h2>
        <p className="mt-2 text-xs text-slate-400">
          Alle Optionen dieser Runde liegen sortiert auf der Skala.
        </p>
        <button
          onClick={() =>
            updateSession(
              (prev) => (prev.mode === 'scale' ? startNextScaleRound(prev) : prev),
              { sfx: 'reveal' }
            )
          }
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-500"
        >
          Nächste Skala starten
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

  // Visual slots from TOP (index = placedItems.length) down to BOTTOM (index = 0)
  const topSlotIdx = session.placedItems.length;

  const handleReveal = (): void => {
    if (!currentItem || session.candidateSlotIndex === null) return;
    const willBeCorrect = isValidScaleSlot(
      session.placedItems,
      currentItem,
      session.candidateSlotIndex
    );
    updateSession(
      (prev) => (prev.mode === 'scale' ? revealScalePlacement(prev) : prev),
      { sfx: willBeCorrect ? 'correct' : 'wrong' }
    );
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Current Option & Secret Value */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Skala {session.roundIndex + 1}/{session.data.rounds.length} • Noch{' '}
              {session.remainingItems.length + (currentItem ? 1 : 0)} Optionen
            </span>
          </div>

          <h2 className="text-lg font-extrabold text-white">{round.title}</h2>

          {activePlayer && (
            <div className="flex items-center gap-3 rounded-xl border border-indigo-500/30 bg-indigo-950/30 px-4 py-2.5">
              <span className="text-2xl">{activePlayer.avatar}</span>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-indigo-300">
                  Aktuell am Zug
                </p>
                <p className="text-sm font-bold text-white">
                  {activePlayer.name} ({activePlayer.score} Pkt.)
                </p>
              </div>
            </div>
          )}

          {currentItem && (
            <>
              <div className="rounded-2xl border border-slate-700 bg-slate-950 p-4">
                <p className="text-xs uppercase text-slate-500">
                  Einzuordnende Option:
                </p>
                <p className="mt-1 text-xl font-black text-white">
                  {currentItem.label}
                </p>
                {itemMedia && (
                  <div className="mt-3">
                    <StageMediaView
                      asset={itemMedia}
                      mutedByDefault={crowdOpen}
                      autoPlay={false}
                      maxHeightClass="max-h-40"
                    />
                  </div>
                )}
              </div>

              {/* Secret Moderator Value */}
              <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-950/25 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  🔒 Geheimer Wahrer Wert (nur Moderator)
                </p>
                <p className="mt-1 text-2xl font-black text-emerald-200">
                  {formatScaleValue(currentItem, round.unit)}
                </p>
                <p className="mt-1 text-xs text-emerald-300/80">
                  Gültige Position(en):{' '}
                  {validSlots.map((idx) => `Position #${topSlotIdx - idx + 1}`).join(', ')}
                </p>
              </div>

              {session.phase === 'PLACING' ? (
                <button
                  disabled={session.candidateSlotIndex === null}
                  onClick={handleReveal}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Eye className="h-4 w-4" />
                  {session.candidateSlotIndex === null
                    ? 'Rechts erst eine Position auf der Skala wählen…'
                    : 'Einordnung jetzt auflösen!'}
                </button>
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
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                        Richtig eingeordnet! (+1 Punkt für {activePlayer?.name})
                      </>
                    ) : (
                      <>
                        <XCircle className="h-5 w-5 text-rose-400" />
                        Leider falsch! Option wird automatisch richtig einsortiert.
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
                    Nächste Option / Weiter
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right: Interactive Scale with Clickable Slots */}
      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2.5">
          <div className="rounded-xl bg-emerald-500/15 px-4 py-2 text-center text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            ▲ {round.topLabel}
          </div>

          {/* Render from Top (highest index) down to Bottom (0) */}
          {Array.from({ length: session.placedItems.length + 1 }).map((_, visualIdx) => {
            const slotIndex = topSlotIdx - visualIdx;
            const itemBelowSlot =
              slotIndex > 0 ? session.placedItems[slotIndex - 1] : null;
            const isSelected = session.candidateSlotIndex === slotIndex;
            const isSecretlyValid = validSlots.includes(slotIndex);

            return (
              <React.Fragment key={`slot-${slotIndex}`}>
                <button
                  type="button"
                  disabled={session.phase !== 'PLACING'}
                  onClick={() =>
                    updateSession(
                      (prev) =>
                        prev.mode === 'scale'
                          ? selectScaleCandidateSlot(prev, slotIndex)
                          : prev,
                      { recordUndo: false }
                    )
                  }
                  className={`flex w-full items-center justify-between rounded-xl border-2 border-dashed px-4 py-2 text-xs font-bold transition ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : isSecretlyValid
                        ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300/80 hover:border-emerald-400'
                        : 'border-slate-700/80 bg-slate-950/40 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                  }`}
                >
                  <span>
                    Position #{visualIdx + 1}{' '}
                    {isSelected && `← Auswahl: „${currentItem?.label}“`}
                  </span>
                  {isSecretlyValid && (
                    <span className="text-[10px] uppercase text-emerald-400">
                      ✓ Korrekter Slot
                    </span>
                  )}
                </button>

                {itemBelowSlot && (
                  <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5">
                    <span className="text-sm font-bold text-white">
                      {itemBelowSlot.label}
                    </span>
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-extrabold text-emerald-300">
                      {formatScaleValue(itemBelowSlot, round.unit)}
                    </span>
                  </div>
                )}
              </React.Fragment>
            );
          })}

          <div className="rounded-xl bg-sky-500/15 px-4 py-2 text-center text-xs font-extrabold uppercase tracking-wider text-sky-300">
            ▼ {round.bottomLabel}
          </div>
        </div>
      </div>
    </div>
  );
};

