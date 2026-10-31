import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { CrowdMediaCommand, PublicScaleState } from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';

interface Props {
  state: PublicScaleState;
  incomingCommand: CrowdMediaCommand | null;
}

export const ScaleCrowd: React.FC<Props> = ({ state, incomingCommand }) => {
  const activePlayer = state.players.find((p) => p.id === state.activePlayerId);
  const topSlotIdx = state.placedItems.length;

  return (
    <div className="flex h-full flex-col justify-between gap-5 p-7">
      {/* Header */}
      <div className="text-center">
        <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-400">
          Höher oder Tiefer • Skala {state.roundIndex + 1} / {state.totalRounds}
        </span>
        <h1 className="mt-1 text-3xl font-black text-white lg:text-4xl">
          {state.roundTitle}
        </h1>
      </div>

      {/* Main Split Stage */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-8 overflow-hidden lg:grid-cols-12">
        {/* Left: Candidate Item Card */}
        <div className="flex flex-col items-center justify-center gap-5 lg:col-span-5">
          {activePlayer && state.currentItem && (
            <div className="inline-flex items-center gap-3 rounded-2xl border border-indigo-400/40 bg-indigo-950/40 px-5 py-2.5">
              <span className="text-2xl">{activePlayer.avatar}</span>
              <span className="text-base font-extrabold text-indigo-100">
                {activePlayer.name} ordnet ein…
              </span>
            </div>
          )}

          {state.currentItem ? (
            <motion.div
              key={state.currentItem.id}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="w-full rounded-3xl border-2 border-slate-700 bg-slate-900/95 p-7 text-center shadow-2xl space-y-5"
            >
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Einzuordnende Option ({state.remainingCount} übrig)
              </p>
              <h2 className="text-3xl font-black text-white">
                {state.currentItem.label}
              </h2>

              {state.currentItem.media && (
                <StageMediaView
                  asset={state.currentItem.media}
                  isCrowdStage
                  incomingCommand={incomingCommand}
                  maxHeightClass="max-h-[30vh]"
                />
              )}

              {state.phase === 'REVEALED' && state.currentItem.formattedValue && (
                <motion.div
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className={`rounded-2xl border-2 p-4 ${
                    state.lastPlacementCorrect
                      ? 'border-emerald-400 bg-emerald-950/50 text-emerald-100'
                      : 'border-rose-400 bg-rose-950/50 text-rose-100'
                  }`}
                >
                  <div className="flex items-center justify-center gap-2 text-sm font-black uppercase">
                    {state.lastPlacementCorrect ? (
                      <>
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                        Richtig eingeordnet!
                      </>
                    ) : (
                      <>
                        <XCircle className="h-5 w-5 text-rose-400" />
                        Falsch eingeordnet!
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-3xl font-black">
                    {state.currentItem.formattedValue}
                  </p>
                </motion.div>
              )}
            </motion.div>
          ) : (
            <div className="rounded-3xl border border-emerald-500/30 bg-slate-900/80 p-8 text-center">
              <p className="text-2xl font-black text-emerald-300">
                Skala vollständig aufgelöst!
              </p>
            </div>
          )}
        </div>

        {/* Right: Visual Scale */}
        <div className="flex h-full flex-col justify-center overflow-y-auto lg:col-span-7">
          <div className="space-y-2 rounded-3xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl">
            <div className="rounded-xl bg-emerald-500/20 py-2 text-center text-sm font-black uppercase tracking-widest text-emerald-300">
              ▲ {state.topLabel}
            </div>

            <div className="space-y-2 py-1">
              {Array.from({ length: state.placedItems.length + 1 }).map(
                (_, visualIdx) => {
                  const slotIdx = topSlotIdx - visualIdx;
                  const itemBelow =
                    slotIdx > 0 ? state.placedItems[slotIdx - 1] : null;
                  const isCandidateHere =
                    state.candidateSlotIndex === slotIdx && state.currentItem;

                  return (
                    <React.Fragment key={`crowd-slot-${slotIdx}`}>
                      {isCandidateHere ? (
                        <motion.div
                          layout
                          initial={{ scale: 0.95, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className={`flex items-center justify-between rounded-2xl border-2 px-5 py-3 font-extrabold shadow-lg ${
                            state.phase === 'REVEALED'
                              ? state.lastPlacementCorrect
                                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                                : 'border-rose-400 bg-rose-500/25 text-rose-100'
                              : 'border-amber-400 border-dashed bg-amber-500/20 text-amber-100'
                          }`}
                        >
                          <span className="text-lg">
                            👉 {state.currentItem?.label}
                          </span>
                          <span className="text-lg font-black">
                            {state.currentItem?.formattedValue ?? '???'}
                          </span>
                        </motion.div>
                      ) : (
                        state.phase === 'PLACING' && (
                          <div className="flex items-center justify-center rounded-lg border border-dashed border-slate-800/90 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            Position #{visualIdx + 1}
                          </div>
                        )
                      )}

                      {itemBelow && (
                        <motion.div
                          layout
                          className="flex items-center justify-between rounded-2xl border border-slate-700/90 bg-slate-950/90 px-5 py-3 shadow"
                        >
                          <span className="text-lg font-bold text-white">
                            {itemBelow.label}
                          </span>
                          <span className="rounded-xl bg-emerald-500/15 px-3.5 py-1 text-base font-black text-emerald-300">
                            {itemBelow.formattedValue}
                          </span>
                        </motion.div>
                      )}
                    </React.Fragment>
                  );
                }
              )}
            </div>

            <div className="rounded-xl bg-sky-500/20 py-2 text-center text-sm font-black uppercase tracking-widest text-sky-300">
              ▼ {state.bottomLabel}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scoreboard */}
      <div className="mx-auto flex flex-wrap items-center justify-center gap-4">
        {state.players.map((p) => {
          const isTurn = p.id === state.activePlayerId;
          return (
            <div
              key={p.id}
              style={{ borderColor: isTurn ? p.color : 'rgba(51,65,85,0.8)' }}
              className={`flex min-w-[180px] items-center justify-between gap-4 rounded-2xl border-2 bg-slate-900/90 px-5 py-2.5 ${
                isTurn ? 'scale-105 shadow-lg' : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{p.avatar}</span>
                <span className="text-base font-extrabold text-white">{p.name}</span>
              </div>
              <span className="text-xl font-black text-emerald-300">{p.score}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

