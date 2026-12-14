import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ListOrdered, Sparkles, Trophy, XCircle } from 'lucide-react';
import type { PublicTop100State } from '@shared/game-state';
import {
  computeTop100BoardLayout,
  computeTop100SlotTypography,
  type Top100BoardLayout
} from '../../engine/top100-layout';

interface Props {
  state: PublicTop100State;
}

interface SlotTextProps {
  label: string;
  detail?: string;
  availableTextWidth: number;
  layout: Top100BoardLayout;
}

const Top100SlotText: React.FC<SlotTextProps> = ({
  label,
  detail,
  availableTextWidth,
  layout
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cleanDetail = detail?.trim() ?? '';

  const baseTypo = useMemo(
    () =>
      computeTop100SlotTypography({
        label,
        detail: cleanDetail || undefined,
        availableTextWidth,
        rowHeight: layout.rowHeight,
        padY: layout.padY,
        baseLabelFontSize: layout.baseLabelFontSize,
        baseDetailFontSize: layout.baseDetailFontSize,
        stackedMode: layout.stackedMode
      }),
    [
      label,
      cleanDetail,
      availableTextWidth,
      layout.rowHeight,
      layout.padY,
      layout.baseLabelFontSize,
      layout.baseDetailFontSize,
      layout.stackedMode
    ]
  );

  const slotSignature = `${label}|${cleanDetail}|${availableTextWidth}|${layout.rowHeight}|${baseTypo.labelFontSize}|${String(baseTypo.useTwoLines)}`;
  const [shrinkState, setShrinkState] = useState<{ sig: string; step: number }>(
    { sig: '', step: 0 }
  );
  const effectiveShrink =
    shrinkState.sig === slotSignature ? shrinkState.step : 0;

  const labelFontSize = Math.max(6, baseTypo.labelFontSize - effectiveShrink * 0.5);
  const detailFontSize = Math.max(
    5.5,
    baseTypo.detailFontSize - effectiveShrink * 0.5
  );

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || effectiveShrink >= 10) return;

    const overflows =
      el.scrollWidth > el.clientWidth + 1 ||
      el.scrollHeight > el.clientHeight + 1;

    if (overflows) {
      setShrinkState({ sig: slotSignature, step: effectiveShrink + 1 });
    }
  }, [slotSignature, effectiveShrink, labelFontSize, detailFontSize]);

  if (baseTypo.useTwoLines && cleanDetail) {
    return (
      <div
        ref={containerRef}
        className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden"
      >
        <p
          style={{ fontSize: `${labelFontSize}px`, lineHeight: 1.12 }}
          className="break-words font-bold text-white"
        >
          {label}
        </p>
        <p
          style={{ fontSize: `${detailFontSize}px`, lineHeight: 1.12 }}
          className="break-words font-medium text-sky-200/85"
        >
          {cleanDetail}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex min-w-0 flex-1 items-baseline gap-1 overflow-hidden whitespace-nowrap"
    >
      <span
        style={{ fontSize: `${labelFontSize}px`, lineHeight: 1.15 }}
        className="font-bold text-white"
      >
        {label}
      </span>
      {cleanDetail && (
        <span
          style={{ fontSize: `${detailFontSize}px`, lineHeight: 1.15 }}
          className="font-medium text-sky-200/85"
        >
          · {cleanDetail}
        </span>
      )}
    </div>
  );
};

export const Top100Crowd: React.FC<Props> = ({ state }) => {
  const gridAreaRef = useRef<HTMLDivElement | null>(null);
  const gridContentRef = useRef<HTMLDivElement | null>(null);

  const [bounds, setBounds] = useState<{ width: number; height: number }>(() => ({
    width:
      typeof window !== 'undefined'
        ? Math.max(320, window.innerWidth - 32)
        : 1240,
    height:
      typeof window !== 'undefined'
        ? Math.max(200, window.innerHeight - 160)
        : 560
  }));

  useLayoutEffect(() => {
    if (state.phase !== 'PLAYING') return;

    const updateBounds = () => {
      const el = gridAreaRef.current;
      if (!el) return;
      const nextW = el.clientWidth;
      const nextH = el.clientHeight;
      if (nextW <= 0 || nextH <= 0) return;
      setBounds((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH }
      );
    };

    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    if (gridAreaRef.current) observer.observe(gridAreaRef.current);
    window.addEventListener('resize', updateBounds);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateBounds);
    };
  }, [state.phase, state.showWrongGuessesOnCrowd, state.wrongGuesses.length]);

  const totalSlots = Math.max(1, state.listSize);
  const hasVisibleDetails =
    state.showDetailsOnCrowd &&
    state.revealedEntries.some((e) => Boolean(e.detail?.trim()));

  const layoutSignature = `${bounds.width}x${bounds.height}:${totalSlots}:${String(hasVisibleDetails)}`;
  const [fitState, setFitState] = useState<{ signature: string; step: number }>(
    { signature: '', step: 0 }
  );
  const effectiveFitStep =
    fitState.signature === layoutSignature ? fitState.step : 0;

  const layout = useMemo(
    () =>
      computeTop100BoardLayout({
        containerWidth: bounds.width,
        containerHeight: bounds.height,
        totalSlots,
        hasDetails: hasVisibleDetails,
        tightnessLevel: effectiveFitStep
      }),
    [
      bounds.width,
      bounds.height,
      totalSlots,
      hasVisibleDetails,
      effectiveFitStep
    ]
  );

  useLayoutEffect(() => {
    if (state.phase !== 'PLAYING') return;
    const areaEl = gridAreaRef.current;
    const contentEl = gridContentRef.current;
    if (!areaEl || !contentEl) return;

    const hasOverflow =
      contentEl.scrollHeight > areaEl.clientHeight + 2 ||
      contentEl.scrollWidth > areaEl.clientWidth + 2;

    if (hasOverflow && effectiveFitStep < 8) {
      setFitState({ signature: layoutSignature, step: effectiveFitStep + 1 });
    }
  }, [state.phase, layout, layoutSignature, effectiveFitStep]);

  const playerLookup = useMemo(
    () => Object.fromEntries(state.players.map((p) => [p.id, p])),
    [state.players]
  );
  const activePlayer = state.activePlayerId
    ? (playerLookup[state.activePlayerId] ?? null)
    : null;

  const revealedByRank = useMemo(
    () => new Map(state.revealedEntries.map((e) => [e.rank, e])),
    [state.revealedEntries]
  );

  if (state.phase === 'LIST_SUMMARY') {
    const results = state.lastListResults ?? [];
    return (
      <div className="flex h-full flex-col items-center justify-center overflow-hidden p-8 text-center">
        <Sparkles className="mb-3 h-14 w-14 text-amber-400" />
        <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-amber-300">
          Liste {state.listIndex + 1} / {state.totalLists} abgeschlossen
        </p>
        <h1 className="mt-1 text-4xl font-black text-white">
          {state.listTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {state.revealedEntries.length} von {state.listSize} Plätzen aufgedeckt
        </p>

        <div className="mt-6 w-full max-w-2xl space-y-2.5 text-left">
          {results.map((entry, idx) => (
            <div
              key={entry.playerId}
              className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/85 px-5 py-3.5"
            >
              <div className="flex items-center gap-3.5">
                <span className="w-7 text-lg font-black text-amber-400">
                  #{idx + 1}
                </span>
                <span className="text-2xl">{entry.avatar}</span>
                <div>
                  <p className="text-base font-extrabold text-white">
                    {entry.playerName}
                  </p>
                  <p className="text-xs text-slate-400">
                    ✓ {entry.hits} Treffer • ✗ {entry.misses} Fehlversuche
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1 rounded-xl bg-amber-500/20 px-3 py-1 text-sm font-black text-amber-300">
                  <Trophy className="h-4 w-4" />+{entry.listPoints} Pkt.
                </span>
                <p className="mt-0.5 text-xs text-slate-400">
                  Gesamt: {entry.totalScore} Pkt.
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const maxOrder = state.revealedEntries.reduce(
    (acc, item) => Math.max(acc, item.orderGuessed),
    0
  );
  const compactWrongs = state.wrongGuesses.length > 12;
  const densePlayers = state.players.length >= 6;
  const availableTextWidth = Math.max(
    40,
    layout.cellWidth -
      layout.padX * 2 -
      layout.rankBadgeWidth -
      layout.avatarSize -
      14
  );

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden p-3">
      {/* Compact Top Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-900/85 px-4 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-amber-300">
                <ListOrdered className="h-3 w-3" />
                LISTE {state.listIndex + 1}/{state.totalLists}
              </span>
              <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-indigo-300">
                RUNDE {state.guessRound}/{state.guessesPerPlayer}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 ${
                  state.reversePoints
                    ? 'bg-purple-500/20 text-purple-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {state.reversePoints
                  ? `#1 = 1 Pkt. • #${state.listSize} = ${state.listSize} Pkt.`
                  : `#1 = ${state.listSize} Pkt. • #${state.listSize} = 1 Pkt.`}
              </span>
              <span className="rounded-md bg-slate-800 px-2 py-0.5 text-slate-300">
                {state.revealedEntries.length}/{state.listSize} aufgedeckt
              </span>
            </div>
            <div className="mt-0.5 flex items-baseline gap-2.5">
              <h1 className="truncate text-lg font-black tracking-tight text-white">
                {state.listTitle}
              </h1>
              {state.listSubtitle && (
                <span className="hidden truncate text-xs text-slate-400 md:inline">
                  {state.listSubtitle}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {state.lastActionFeedback && (
            <div
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                state.lastActionFeedback.kind === 'hit'
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
              }`}
            >
              {state.lastActionFeedback.kind === 'hit'
                ? `✓ #${state.lastActionFeedback.rank} ${state.lastActionFeedback.text} (+${state.lastActionFeedback.pointsAwarded} Pkt.)`
                : `✗ ${state.lastActionFeedback.text} (0 Pkt.)`}
            </div>
          )}

          {activePlayer && (
            <div
              style={{
                borderColor: activePlayer.color,
                backgroundColor: `${activePlayer.color}20`
              }}
              className="flex items-center gap-2 rounded-xl border-2 px-3 py-1"
            >
              <span className="text-xl">{activePlayer.avatar}</span>
              <div className="text-left leading-tight">
                <p className="text-[9px] font-bold uppercase tracking-wider text-amber-300">
                  Am Zug
                </p>
                <p className="text-xs font-black text-white">
                  {activePlayer.name}
                </p>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Fixed #1-#N Equal-Slot Column-Major Board */}
      <div
        ref={gridAreaRef}
        className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40 p-0.5"
      >
        <div
          ref={gridContentRef}
          style={{
            display: 'grid',
            gridAutoFlow: 'column',
            gridTemplateColumns: `repeat(${layout.columns}, ${layout.cellWidth}px)`,
            gridTemplateRows: `repeat(${layout.rows}, ${layout.rowHeight}px)`,
            columnGap: `${layout.gapX}px`,
            rowGap: `${layout.gapY}px`
          }}
        >
          {Array.from({ length: totalSlots }, (_, idx) => {
            const rank = idx + 1;
            const entry = revealedByRank.get(rank);

            if (!entry) {
              return (
                <div
                  key={`slot-${rank}`}
                  style={{
                    paddingLeft: `${layout.padX}px`,
                    paddingRight: `${layout.padX}px`,
                    paddingTop: `${layout.padY}px`,
                    paddingBottom: `${layout.padY}px`
                  }}
                  className="flex min-h-0 items-center gap-1.5 overflow-hidden rounded-lg border border-slate-800/65 bg-slate-950/45"
                >
                  <span
                    style={{
                      width: `${layout.rankBadgeWidth}px`,
                      fontSize: `${layout.rankFontSize}px`
                    }}
                    className="shrink-0 text-center font-bold leading-none text-slate-600"
                  >
                    #{rank}
                  </span>
                  <div className="h-[1px] flex-1 bg-slate-800/75" />
                </div>
              );
            }

            const guesser = playerLookup[entry.playerId];
            const isNewest = entry.orderGuessed === maxOrder;
            const rankColor =
              rank === 1
                ? 'bg-amber-400 text-slate-950'
                : rank === 2
                  ? 'bg-slate-200 text-slate-950'
                  : rank === 3
                    ? 'bg-amber-700 text-white'
                    : 'bg-slate-800 text-amber-300';

            const accentColor = guesser?.color ?? '#38bdf8';

            return (
              <motion.div
                key={entry.entryId}
                initial={isNewest ? { scale: 0.94, opacity: 0.4 } : false}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.2 }}
                style={{
                  paddingLeft: `${layout.padX}px`,
                  paddingRight: `${layout.padX}px`,
                  paddingTop: `${layout.padY}px`,
                  paddingBottom: `${layout.padY}px`,
                  borderColor: isNewest ? '#fbbf24' : `${accentColor}88`,
                  backgroundColor: isNewest
                    ? 'rgba(245, 158, 11, 0.16)'
                    : `${accentColor}12`,
                  boxShadow: isNewest
                    ? '0 0 12px rgba(251, 191, 36, 0.22)'
                    : `inset 3px 0 0 ${accentColor}`
                }}
                className="flex min-h-0 items-center justify-between gap-1.5 overflow-hidden rounded-lg border"
              >
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span
                    style={{
                      width: `${layout.rankBadgeWidth}px`,
                      fontSize: `${layout.rankFontSize}px`
                    }}
                    className={`shrink-0 rounded py-0.5 text-center font-black leading-none ${rankColor}`}
                  >
                    #{rank}
                  </span>

                  <Top100SlotText
                    label={entry.label.trim() || `(Platz #${rank} – leer)`}
                    detail={state.showDetailsOnCrowd ? entry.detail : undefined}
                    availableTextWidth={availableTextWidth}
                    layout={layout}
                  />
                </div>

                {guesser && (
                  <span
                    style={{
                      fontSize: `${layout.avatarSize}px`,
                      lineHeight: 1
                    }}
                    className="shrink-0"
                    title={guesser.name}
                  >
                    {guesser.avatar}
                  </span>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Slim Compact Bottom Wrong-Guesses Strip */}
      {state.showWrongGuessesOnCrowd && state.wrongGuesses.length > 0 && (
        <div className="max-h-[11vh] shrink-0 overflow-hidden rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-1 overflow-hidden">
            <span className="mr-1 inline-flex shrink-0 items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
              <XCircle className="h-3 w-3" />
              Fehlversuche ({state.wrongGuesses.length}):
            </span>
            {state.wrongGuesses.map((miss) => {
              const p = playerLookup[miss.playerId];
              return (
                <span
                  key={miss.id}
                  className={`inline-flex max-w-[180px] items-center gap-1 truncate rounded-md border border-rose-500/30 bg-rose-950/60 px-1.5 py-0.5 font-semibold text-rose-100 ${
                    compactWrongs ? 'text-[10px]' : 'text-[11px]'
                  }`}
                >
                  <span>{p?.avatar ?? '✗'}</span>
                  <span className="truncate">{miss.text}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Adaptive Player Scoreboard */}
      <footer className="flex shrink-0 items-center justify-center gap-1.5 overflow-hidden">
        {state.players.map((p) => {
          const isTurn = p.id === state.activePlayerId;
          const rem = state.remainingGuessesByPlayerId[p.id] ?? 0;
          return (
            <div
              key={p.id}
              style={{
                borderColor: isTurn ? p.color : undefined
              }}
              className={`flex min-w-0 flex-1 max-w-[260px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 transition ${
                isTurn
                  ? 'bg-slate-800/95 shadow-lg'
                  : 'border-slate-800 bg-slate-900/75 opacity-85'
              }`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className={densePlayers ? 'shrink-0 text-base' : 'shrink-0 text-lg'}>
                  {p.avatar}
                </span>
                <div className="min-w-0 leading-tight">
                  <p
                    className={`truncate font-extrabold text-white ${
                      densePlayers ? 'text-[11px]' : 'text-xs'
                    }`}
                  >
                    {p.name}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {rem}/{state.guessesPerPlayer} Tipps
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 font-black text-amber-300 ${
                  densePlayers ? 'text-xs' : 'text-sm'
                }`}
              >
                {p.score} Pkt.
              </span>
            </div>
          );
        })}
      </footer>
    </div>
  );
};
