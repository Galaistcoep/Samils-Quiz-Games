import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Heart, Image as ImageIcon, Timer, Trophy, XCircle } from 'lucide-react';
import type { CrowdMediaCommand, PublicScaleState } from '@shared/game-state';
import { getMediaAssetUrl } from '@shared/schema';

interface Props {
  state: PublicScaleState;
  incomingCommand: CrowdMediaCommand | null;
}

export const ScaleCrowd: React.FC<Props> = ({ state }) => {
  const activePlayer = state.players.find((p) => p.id === state.activePlayerId);
  const tickCount = Math.max(2, state.totalRoundItems || state.placedItems.length);

  if (state.phase === 'ROUND_SUMMARY') {
    const awards = state.lastRoundResults ?? [];
    return (
      <div className="flex h-full flex-col items-center justify-between gap-6 p-7">
        <div className="text-center">
          <span className="text-xs font-extrabold uppercase tracking-[0.25em] text-rose-400">
            Runde {state.roundIndex + 1} / {state.totalRounds} abgeschlossen
          </span>
          <h1 className="mt-1 text-4xl font-black uppercase italic tracking-wide text-white">
            {state.roundTitle} — Punktevergabe
          </h1>
        </div>

        {/* Completed Horizontal Scale */}
        <div className="flex w-full max-w-7xl items-center justify-center gap-3 overflow-x-auto py-4">
          {state.placedItems.map((it, idx) => (
            <div
              key={it.id}
              className="flex w-36 shrink-0 flex-col items-center rounded-2xl border-2 border-rose-500/50 bg-slate-900/90 p-3 text-center shadow-lg"
            >
              <span className="text-xs font-black italic text-rose-400">
                #{idx + 1}
              </span>
              {it.media && it.media.mediaType === 'image' ? (
                <img
                  src={getMediaAssetUrl(it.media.fileName)}
                  alt={it.label}
                  className="my-1.5 h-16 w-16 rounded-xl object-contain"
                />
              ) : (
                <div className="my-1.5 flex h-14 w-14 items-center justify-center rounded-xl bg-slate-950 text-slate-600">
                  <ImageIcon className="h-6 w-6" />
                </div>
              )}
              <p className="line-clamp-2 text-xs font-black uppercase text-white">
                {it.label}
              </p>
              {it.formattedValue !== null && (
                <span className="mt-1 text-sm font-black text-rose-400">
                  {it.formattedValue}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Round Awards */}
        <div className="grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2">
          {[...awards]
            .sort((a, b) => b.pointsAwarded - a.pointsAwarded)
            .map((entry) => {
              const totalScore =
                state.players.find((p) => p.id === entry.playerId)?.score ??
                entry.pointsAwarded;
              return (
                <motion.div
                  key={entry.playerId}
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="flex items-center justify-between rounded-2xl border-2 border-emerald-500/40 bg-slate-900/95 px-5 py-3.5 shadow-xl"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{entry.avatar}</span>
                    <div>
                      <p className="text-lg font-extrabold text-white">
                        {entry.playerName}
                      </p>
                      <p className="text-xs text-slate-400">
                        {entry.survived
                          ? 'Überlebt!'
                          : entry.eliminatedCycle
                            ? `Ausgeschieden in Durchgang ${entry.eliminatedCycle}`
                            : 'Letzte(r) im Spiel'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-1 text-base font-black text-emerald-300">
                      <Trophy className="h-4 w-4" />+{entry.pointsAwarded} Pkt.
                    </span>
                    <p className="mt-0.5 text-xs font-bold text-amber-300">
                      Gesamt: {totalScore} Pkt.
                    </p>
                  </div>
                </motion.div>
              );
            })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between gap-4 p-6">
      {/* Top Banner (Screenshot Style) */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-black uppercase italic tracking-wider text-sky-400">
            ⊕ ROUND <span className="text-2xl text-white">{state.roundIndex + 1}</span>
          </span>
        </div>

        <div className="text-center">
          <h1 className="text-4xl font-black uppercase italic tracking-wider text-white drop-shadow lg:text-5xl">
            <span className="text-emerald-400">‹</span> HIGHER OR LOWER{' '}
            <span className="text-emerald-400">›</span>
          </h1>
          {activePlayer && (
            <p className="mt-1 text-xs font-extrabold uppercase tracking-widest text-indigo-300">
              Am Zug: {activePlayer.avatar} {activePlayer.name} ({activePlayer.lives} ❤️)
            </p>
          )}
          {state.timer &&
            (state.timer.running ||
              state.timer.remainingSeconds === 0 ||
              state.timer.remainingSeconds < state.timer.totalSeconds) && (
              <div
                className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-black tracking-wider shadow-lg ${
                  state.timer.remainingSeconds === 0
                    ? 'animate-pulse border-rose-500 bg-rose-500/25 text-rose-300'
                    : state.timer.remainingSeconds <= 5
                      ? 'border-amber-400 bg-amber-500/25 text-amber-300'
                      : 'border-slate-700 bg-slate-900/90 text-amber-200'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                <span>
                  {state.timer.remainingSeconds === 0
                    ? 'ZEIT ABGELAUFEN!'
                    : `ZEIT: ${state.timer.remainingSeconds}s`}
                </span>
              </div>
            )}
        </div>

        <div className="text-right">
          <p className="text-xl font-black uppercase italic tracking-wide text-rose-300 drop-shadow lg:text-2xl">
            {state.roundTitle}
          </p>
          <span className="inline-block rounded-lg border border-purple-400/40 bg-purple-950/60 px-3 py-0.5 text-xs font-black uppercase tracking-wider text-purple-200">
            🏁 GAME {state.roundIndex + 1} | {state.totalRounds}
          </span>
        </div>
      </div>

      {/* Horizontal Numbered Axis Bar (1 .. N, low --- high) */}
      <div className="mx-auto w-full max-w-7xl px-4">
        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 text-xs font-black uppercase tracking-wider text-slate-300">
            low ({state.bottomLabel})
          </span>

          <div className="relative flex flex-1 items-center justify-between py-3">
            {/* Horizontal connecting line */}
            <div className="absolute right-0 left-0 top-1/2 h-0.5 -translate-y-1/2 bg-gradient-to-r from-rose-500/50 via-rose-400 to-rose-500/50" />

            {Array.from({ length: tickCount }).map((_, idx) => (
              <div
                key={`tick-${idx}`}
                className="relative z-10 flex flex-col items-center"
              >
                <span className="mb-1.5 text-sm font-black italic text-rose-400 drop-shadow lg:text-base">
                  {idx + 1}
                </span>
                <div className="h-3.5 w-0.5 bg-rose-400 shadow-[0_0_8px_#fb7185]" />
              </div>
            ))}
          </div>

          <span className="shrink-0 text-xs font-black uppercase tracking-wider text-slate-300">
            high ({state.topLabel})
          </span>
        </div>

        {/* Placed Items & Active Candidate Row directly under the horizontal scale */}
        <div className="mt-2 flex min-h-[168px] flex-wrap items-start justify-center gap-3 py-2">
          {Array.from({ length: state.placedItems.length + 1 }).map(
            (_, slotIdx) => {
              const placedAfter =
                slotIdx < state.placedItems.length
                  ? state.placedItems[slotIdx]
                  : null;
              const isCandidateAtThisSlot =
                state.candidateSlotIndex === slotIdx && state.currentItem;

              return (
                <React.Fragment key={`scale-row-${slotIdx}`}>
                  {/* Candidate Item placed onto the scale */}
                  {isCandidateAtThisSlot && state.currentItem && (
                    <motion.div
                      layout
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="flex flex-col items-center text-center"
                    >
                      <div
                        className={`flex h-24 w-24 items-center justify-center rounded-2xl border-2 bg-slate-900/95 p-2 shadow-xl transition lg:h-28 lg:w-28 ${
                          state.phase === 'REVEALED'
                            ? state.lastPlacementCorrect
                              ? 'border-emerald-400 shadow-emerald-500/30 ring-2 ring-emerald-400/50'
                              : 'border-rose-500 shadow-rose-500/40 ring-2 ring-rose-500/50'
                            : 'border-amber-400 border-dashed shadow-amber-500/30 ring-2 ring-amber-400/40'
                        }`}
                      >
                        {state.currentItem.media &&
                        state.currentItem.media.mediaType === 'image' ? (
                          <img
                            src={getMediaAssetUrl(state.currentItem.media.fileName)}
                            alt={state.currentItem.label}
                            className="h-full w-full rounded-xl object-contain"
                          />
                        ) : (
                          <ImageIcon className="h-10 w-10 text-amber-300" />
                        )}
                      </div>
                      <p className="mt-1.5 max-w-[120px] truncate text-xs font-black uppercase tracking-wide text-white">
                        {state.currentItem.label}
                      </p>
                      {state.phase === 'REVEALED' ? (
                        <span
                          className={`mt-0.5 inline-flex items-center gap-1 text-xs font-black ${
                            state.lastPlacementCorrect
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {state.lastPlacementCorrect ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          {state.currentItem.formattedValue ??
                            (state.lastPlacementCorrect ? 'Richtig' : 'Falsch')}
                        </span>
                      ) : (
                        <span className="mt-0.5 text-xs font-black text-amber-300">
                          ???
                        </span>
                      )}
                    </motion.div>
                  )}

                  {/* Already Placed Item on the scale */}
                  {placedAfter && (
                    <motion.div
                      layout
                      className="flex flex-col items-center text-center"
                    >
                      <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-rose-500/60 bg-slate-900/95 p-2 shadow-[0_0_20px_rgba(244,63,94,0.25)] lg:h-28 lg:w-28">
                        {placedAfter.media &&
                        placedAfter.media.mediaType === 'image' ? (
                          <img
                            src={getMediaAssetUrl(placedAfter.media.fileName)}
                            alt={placedAfter.label}
                            className="h-full w-full rounded-xl object-contain"
                          />
                        ) : (
                          <ImageIcon className="h-10 w-10 text-rose-400/70" />
                        )}
                      </div>
                      <p className="mt-1.5 max-w-[120px] truncate text-xs font-black uppercase tracking-wide text-white">
                        {placedAfter.label}
                      </p>
                      {placedAfter.formattedValue !== null && (
                        <span className="mt-0.5 text-xs font-black text-rose-400">
                          {placedAfter.formattedValue}
                        </span>
                      )}
                    </motion.div>
                  )}
                </React.Fragment>
              );
            }
          )}
        </div>
      </div>

      {/* Bottom Pool of Unplaced Options (2 Rows of Image Cards like Screenshot) */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center overflow-y-auto px-4">
        <div className="flex flex-wrap items-center justify-center gap-4">
          {state.poolItems.map((item) => {
            const isSelected = state.currentItem?.id === item.id;
            return (
              <motion.div
                key={item.id}
                layout
                className={`flex flex-col items-center text-center transition ${
                  isSelected ? 'scale-110' : 'opacity-90'
                }`}
              >
                <div
                  className={`flex h-20 w-20 items-center justify-center rounded-2xl border-2 bg-slate-900/95 p-2 shadow-lg lg:h-24 lg:w-24 ${
                    isSelected
                      ? 'border-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.45)] ring-2 ring-amber-400/50'
                      : 'border-rose-500/45 shadow-[0_0_15px_rgba(244,63,94,0.18)]'
                  }`}
                >
                  {item.media && item.media.mediaType === 'image' ? (
                    <img
                      src={getMediaAssetUrl(item.media.fileName)}
                      alt={item.label}
                      className="h-full w-full rounded-xl object-contain"
                    />
                  ) : (
                    <ImageIcon className="h-8 w-8 text-slate-500" />
                  )}
                </div>
                <p
                  className={`mt-1.5 max-w-[110px] truncate text-[11px] font-black uppercase tracking-wide ${
                    isSelected ? 'text-amber-300' : 'text-slate-200'
                  }`}
                >
                  {item.label}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Bottom Player Bar with Lives & Total Score */}
      <div className="mx-auto flex flex-wrap items-center justify-center gap-3">
        {state.players.map((p) => {
          const isTurn = p.id === state.activePlayerId && !p.eliminated;
          return (
            <div
              key={p.id}
              style={{
                borderColor: p.eliminated
                  ? 'rgba(136,19,55,0.5)'
                  : isTurn
                    ? p.color
                    : 'rgba(51,65,85,0.8)'
              }}
              className={`flex min-w-[200px] items-center justify-between gap-4 rounded-2xl border-2 bg-slate-900/90 px-4 py-2.5 transition ${
                p.eliminated
                  ? 'opacity-45 grayscale'
                  : isTurn
                    ? 'scale-105 shadow-lg ring-2 ring-white/20'
                    : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{p.avatar}</span>
                <div>
                  <p className="text-sm font-extrabold text-white">{p.name}</p>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: p.maxLives }).map((_, i) => (
                      <Heart
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < p.lives
                            ? 'fill-rose-500 text-rose-500'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <span className="text-lg font-black text-emerald-300">
                {p.score} Pkt.
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

