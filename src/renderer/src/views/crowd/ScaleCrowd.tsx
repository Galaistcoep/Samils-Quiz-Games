import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  computeScalePoolLayout,
  computeScaleRowLayout
} from '../../engine/scale-layout';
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

  const rootRef = useRef<HTMLDivElement>(null);
  const scaleRowRef = useRef<HTMLDivElement>(null);
  const poolRef = useRef<HTMLDivElement>(null);
  const summaryRowRef = useRef<HTMLDivElement>(null);

  const [viewportBounds, setViewportBounds] = useState(() => {
    const initialW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const initialH = typeof window !== 'undefined' ? window.innerHeight : 720;
    return {
      rootWidth: initialW,
      rootHeight: initialH,
      scaleRowWidth: Math.max(240, initialW - 64),
      poolWidth: Math.max(240, initialW - 64),
      poolHeight: Math.max(120, Math.round(initialH * 0.42)),
      summaryWidth: Math.max(240, initialW - 64)
    };
  });

  useLayoutEffect(() => {
    const updateBounds = () => {
      setViewportBounds((prev) => {
        const nextRootW =
          rootRef.current?.clientWidth ||
          (typeof window !== 'undefined' ? window.innerWidth : prev.rootWidth);
        const nextRootH =
          rootRef.current?.clientHeight ||
          (typeof window !== 'undefined' ? window.innerHeight : prev.rootHeight);
        const nextScaleW = scaleRowRef.current?.clientWidth || prev.scaleRowWidth;
        const nextPoolW = poolRef.current?.clientWidth || prev.poolWidth;
        const nextPoolH = poolRef.current?.clientHeight || prev.poolHeight;
        const nextSummaryW =
          summaryRowRef.current?.clientWidth || prev.summaryWidth;

        if (
          prev.rootWidth === nextRootW &&
          prev.rootHeight === nextRootH &&
          prev.scaleRowWidth === nextScaleW &&
          prev.poolWidth === nextPoolW &&
          prev.poolHeight === nextPoolH &&
          prev.summaryWidth === nextSummaryW
        ) {
          return prev;
        }
        return {
          rootWidth: nextRootW,
          rootHeight: nextRootH,
          scaleRowWidth: nextScaleW,
          poolWidth: nextPoolW,
          poolHeight: nextPoolH,
          summaryWidth: nextSummaryW
        };
      });
    };

    updateBounds();

    const observer = new ResizeObserver(updateBounds);
    if (rootRef.current) observer.observe(rootRef.current);
    if (scaleRowRef.current) observer.observe(scaleRowRef.current);
    if (poolRef.current) observer.observe(poolRef.current);
    if (summaryRowRef.current) observer.observe(summaryRowRef.current);
    window.addEventListener('resize', updateBounds);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateBounds);
    };
  }, [state.phase]);

  const hasCandidateOnScale =
    state.currentItem !== null && state.candidateSlotIndex !== null;

  const rowLabels = useMemo(
    () => [
      ...state.placedItems.map((it) => it.label),
      ...(hasCandidateOnScale && state.currentItem
        ? [state.currentItem.label]
        : [])
    ],
    [state.placedItems, hasCandidateOnScale, state.currentItem]
  );

  const rowLayout = useMemo(
    () =>
      computeScaleRowLayout({
        containerWidth: viewportBounds.scaleRowWidth,
        stageHeight: viewportBounds.rootHeight,
        itemCount: rowLabels.length,
        poolCount: state.poolItems.length,
        labels: rowLabels,
        showValues: state.showPlacedValues
      }),
    [
      viewportBounds.scaleRowWidth,
      viewportBounds.rootHeight,
      rowLabels,
      state.poolItems.length,
      state.showPlacedValues
    ]
  );

  const poolLabels = useMemo(
    () => state.poolItems.map((it) => it.label),
    [state.poolItems]
  );

  const poolLayout = useMemo(
    () =>
      computeScalePoolLayout({
        containerWidth: viewportBounds.poolWidth,
        containerHeight: viewportBounds.poolHeight,
        itemCount: state.poolItems.length,
        labels: poolLabels
      }),
    [
      viewportBounds.poolWidth,
      viewportBounds.poolHeight,
      state.poolItems.length,
      poolLabels
    ]
  );

  const summaryRowLayout = useMemo(
    () =>
      computeScaleRowLayout({
        containerWidth: viewportBounds.summaryWidth,
        stageHeight: viewportBounds.rootHeight,
        itemCount: state.placedItems.length,
        poolCount: 0,
        labels: state.placedItems.map((it) => it.label),
        showValues: true,
        isSummary: true
      }),
    [viewportBounds.summaryWidth, viewportBounds.rootHeight, state.placedItems]
  );

  if (state.phase === 'ROUND_SUMMARY') {
    const awards = state.lastRoundResults ?? [];
    return (
      <div
        ref={rootRef}
        className="flex h-full flex-col items-center justify-between gap-3 p-4 sm:gap-5 sm:p-6"
      >
        <div className="text-center">
          <span className="text-xs font-extrabold uppercase tracking-[0.25em] text-rose-400">
            Runde {state.roundIndex + 1} / {state.totalRounds} abgeschlossen
          </span>
          <h1 className="mt-1 text-[clamp(1.35rem,2.6vw,2.25rem)] font-black uppercase italic leading-tight tracking-wide text-white">
            {state.roundTitle} — Punktevergabe
          </h1>
        </div>

        {/* Completed Horizontal Scale */}
        <div
          ref={summaryRowRef}
          className="flex w-full max-w-[1600px] flex-nowrap items-start justify-center overflow-hidden px-2 py-2"
          style={{ gap: `${summaryRowLayout.gap}px` }}
        >
          {state.placedItems.map((it, idx) => {
            const thumbSize = Math.max(
              20,
              Math.min(
                summaryRowLayout.imageSize,
                summaryRowLayout.cardWidth - 10
              )
            );
            return (
              <div
                key={it.id}
                className="flex shrink-0 flex-col items-center rounded-2xl border border-rose-500/40 bg-slate-900/90 p-1 text-center shadow-lg"
                style={{ width: `${summaryRowLayout.cardWidth}px` }}
              >
                <span
                  className="font-black italic text-rose-400"
                  style={{ fontSize: `${summaryRowLayout.fontSize}px` }}
                >
                  #{idx + 1}
                </span>
                <div
                  className="my-1 flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-rose-500/35 bg-slate-950"
                  style={{
                    width: `${thumbSize}px`,
                    height: `${thumbSize}px`
                  }}
                >
                  {it.media && it.media.mediaType === 'image' ? (
                    <img
                      src={getMediaAssetUrl(it.media.fileName)}
                      alt={it.label}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon
                      className="text-slate-600"
                      style={{
                        width: `${Math.max(12, Math.round(thumbSize * 0.42))}px`,
                        height: `${Math.max(12, Math.round(thumbSize * 0.42))}px`
                      }}
                    />
                  )}
                </div>
                <p
                  className="w-full break-words font-black uppercase leading-tight text-white [overflow-wrap:anywhere]"
                  style={{ fontSize: `${summaryRowLayout.fontSize}px` }}
                >
                  {it.label}
                </p>
                {it.formattedValue !== null && (
                  <span
                    className="mt-0.5 font-black text-rose-400"
                    style={{ fontSize: `${summaryRowLayout.valueFontSize}px` }}
                  >
                    {it.formattedValue}
                  </span>
                )}
              </div>
            );
          })}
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
    <div
      ref={rootRef}
      className="flex h-full flex-col justify-between gap-2 p-3 sm:gap-3 sm:p-4 lg:p-5"
    >
      {/* Top Banner (Screenshot Style) */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-black uppercase italic tracking-wider text-sky-400">
            ⊕ ROUND <span className="text-2xl text-white">{state.roundIndex + 1}</span>
          </span>
        </div>

        <div className="text-center">
          <h1 className="text-[clamp(1.35rem,2.7vw,2.75rem)] font-black uppercase italic leading-none tracking-wider text-white drop-shadow">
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
                className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-black tracking-wider shadow-lg ${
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
          <p className="text-[clamp(0.9rem,1.45vw,1.45rem)] font-black uppercase italic tracking-wide text-rose-300 drop-shadow">
            {state.roundTitle}
          </p>
          <span className="inline-block rounded-lg border border-purple-400/40 bg-purple-950/60 px-3 py-0.5 text-xs font-black uppercase tracking-wider text-purple-200">
            🏁 GAME {state.roundIndex + 1} | {state.totalRounds}
          </span>
        </div>
      </div>

      {/* Horizontal Numbered Axis Bar (1 .. N, low --- high) */}
      <div className="mx-auto w-full max-w-[1600px] px-1 sm:px-3">
        <div className="flex items-center justify-between gap-2">
          <span className="max-w-[24%] shrink-0 text-[clamp(9px,1vw,12px)] font-black uppercase leading-tight tracking-wider text-slate-300">
            low ({state.bottomLabel})
          </span>

          <div className="relative flex flex-1 items-center justify-between py-2">
            {/* Horizontal connecting line */}
            <div className="absolute right-0 left-0 top-1/2 h-0.5 -translate-y-1/2 bg-gradient-to-r from-rose-500/50 via-rose-400 to-rose-500/50" />

            {Array.from({ length: tickCount }).map((_, idx) => (
              <div
                key={`tick-${idx}`}
                className="relative z-10 flex flex-col items-center"
              >
                <span className="mb-1 text-[clamp(10px,1.2vw,15px)] font-black italic text-rose-400 drop-shadow">
                  {idx + 1}
                </span>
                <div className="h-3 w-0.5 bg-rose-400 shadow-[0_0_8px_#fb7185]" />
              </div>
            ))}
          </div>

          <span className="max-w-[24%] shrink-0 text-right text-[clamp(9px,1vw,12px)] font-black uppercase leading-tight tracking-wider text-slate-300">
            high ({state.topLabel})
          </span>
        </div>

        {/* Placed Items & Active Candidate Row directly under the horizontal scale */}
        <div
          ref={scaleRowRef}
          className="mt-1.5 flex w-full flex-nowrap items-start justify-center py-1"
          style={{ gap: `${rowLayout.gap}px` }}
        >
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
                      className="flex shrink-0 flex-col items-center text-center"
                      style={{ width: `${rowLayout.cardWidth}px` }}
                    >
                      <div
                        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 bg-slate-900/95 shadow-xl transition ${
                          state.phase === 'REVEALED'
                            ? state.lastPlacementCorrect
                              ? 'border-emerald-400 shadow-emerald-500/30 ring-2 ring-emerald-400/50'
                              : 'border-rose-500 shadow-rose-500/40 ring-2 ring-rose-500/50'
                            : 'border-amber-400 border-dashed shadow-amber-500/30 ring-2 ring-amber-400/40'
                        }`}
                        style={{
                          width: `${rowLayout.imageSize}px`,
                          height: `${rowLayout.imageSize}px`
                        }}
                      >
                        {state.currentItem.media &&
                        state.currentItem.media.mediaType === 'image' ? (
                          <img
                            src={getMediaAssetUrl(state.currentItem.media.fileName)}
                            alt={state.currentItem.label}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon
                            className="text-amber-300"
                            style={{
                              width: `${rowLayout.iconSize}px`,
                              height: `${rowLayout.iconSize}px`
                            }}
                          />
                        )}
                      </div>
                      <p
                        className="mt-1 w-full break-words font-black uppercase leading-tight tracking-wide text-white [overflow-wrap:anywhere]"
                        style={{ fontSize: `${rowLayout.fontSize}px` }}
                      >
                        {state.currentItem.label}
                      </p>
                      {state.phase === 'REVEALED' ? (
                        <span
                          className={`mt-0.5 inline-flex items-center gap-1 font-black ${
                            state.lastPlacementCorrect
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                          style={{ fontSize: `${rowLayout.valueFontSize}px` }}
                        >
                          {state.lastPlacementCorrect ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                          ) : (
                            <XCircle className="h-3 w-3 shrink-0" />
                          )}
                          {state.currentItem.formattedValue ??
                            (state.lastPlacementCorrect ? 'Richtig' : 'Falsch')}
                        </span>
                      ) : (
                        <span
                          className="mt-0.5 font-black text-amber-300"
                          style={{ fontSize: `${rowLayout.valueFontSize}px` }}
                        >
                          ???
                        </span>
                      )}
                    </motion.div>
                  )}

                  {/* Already Placed Item on the scale */}
                  {placedAfter && (
                    <motion.div
                      layout
                      className="flex shrink-0 flex-col items-center text-center"
                      style={{ width: `${rowLayout.cardWidth}px` }}
                    >
                      <div
                        className="flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-rose-500/60 bg-slate-900/95 shadow-[0_0_20px_rgba(244,63,94,0.25)]"
                        style={{
                          width: `${rowLayout.imageSize}px`,
                          height: `${rowLayout.imageSize}px`
                        }}
                      >
                        {placedAfter.media &&
                        placedAfter.media.mediaType === 'image' ? (
                          <img
                            src={getMediaAssetUrl(placedAfter.media.fileName)}
                            alt={placedAfter.label}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon
                            className="text-rose-400/70"
                            style={{
                              width: `${rowLayout.iconSize}px`,
                              height: `${rowLayout.iconSize}px`
                            }}
                          />
                        )}
                      </div>
                      <p
                        className="mt-1 w-full break-words font-black uppercase leading-tight tracking-wide text-white [overflow-wrap:anywhere]"
                        style={{ fontSize: `${rowLayout.fontSize}px` }}
                      >
                        {placedAfter.label}
                      </p>
                      {placedAfter.formattedValue !== null && (
                        <span
                          className="mt-0.5 font-black text-rose-400"
                          style={{ fontSize: `${rowLayout.valueFontSize}px` }}
                        >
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

      {/* Bottom Pool of Unplaced Options */}
      <div
        ref={poolRef}
        className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 items-center justify-center overflow-hidden px-2 py-1"
      >
        <div
          className="flex flex-wrap items-start justify-center"
          style={{
            gap: `${poolLayout.gapY}px ${poolLayout.gapX}px`,
            maxWidth: `${
              poolLayout.columns * poolLayout.cellWidth +
              Math.max(0, poolLayout.columns - 1) * poolLayout.gapX +
              4
            }px`
          }}
        >
          {state.poolItems.map((item) => {
            const isSelected = state.currentItem?.id === item.id;
            return (
              <motion.div
                key={item.id}
                layout
                className={`flex shrink-0 flex-col items-center text-center transition ${
                  isSelected ? 'z-10 scale-105' : 'opacity-90'
                }`}
                style={{ width: `${poolLayout.cellWidth}px` }}
              >
                <div
                  className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 bg-slate-900/95 shadow-lg ${
                    isSelected
                      ? 'border-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.45)] ring-2 ring-amber-400/50'
                      : 'border-rose-500/45 shadow-[0_0_15px_rgba(244,63,94,0.18)]'
                  }`}
                  style={{
                    width: `${poolLayout.imageSize}px`,
                    height: `${poolLayout.imageSize}px`
                  }}
                >
                  {item.media && item.media.mediaType === 'image' ? (
                    <img
                      src={getMediaAssetUrl(item.media.fileName)}
                      alt={item.label}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon
                      className="text-slate-500"
                      style={{
                        width: `${poolLayout.iconSize}px`,
                        height: `${poolLayout.iconSize}px`
                      }}
                    />
                  )}
                </div>
                <p
                  className={`mt-1 w-full break-words font-black uppercase leading-tight tracking-wide [overflow-wrap:anywhere] ${
                    isSelected ? 'text-amber-300' : 'text-slate-200'
                  }`}
                  style={{ fontSize: `${poolLayout.fontSize}px` }}
                >
                  {item.label}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Bottom Player Bar with Lives & Total Score */}
      <div className="mx-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3">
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
              className={`flex min-w-[145px] items-center justify-between gap-2.5 rounded-2xl border-2 bg-slate-900/90 px-3 py-1.5 transition sm:min-w-[175px] sm:gap-4 sm:px-4 sm:py-2 ${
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

