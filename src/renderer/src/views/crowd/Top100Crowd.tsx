import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ListOrdered, Sparkles, Trophy, XCircle } from 'lucide-react';
import type { PublicTop100State } from '@shared/game-state';
import { computeTop100GridLayout } from '../../engine/top100-layout';

interface Props {
  state: PublicTop100State;
}

export const Top100Crowd: React.FC<Props> = ({ state }) => {
  const gridAreaRef = useRef<HTMLDivElement | null>(null);
  const gridContentRef = useRef<HTMLDivElement | null>(null);

  const [bounds, setBounds] = useState<{ width: number; height: number }>(() => ({
    width:
      typeof window !== 'undefined'
        ? Math.max(320, window.innerWidth - 48)
        : 1200,
    height:
      typeof window !== 'undefined'
        ? Math.max(200, window.innerHeight - 220)
        : 520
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

  const layoutSignature = useMemo(
    () =>
      `${bounds.width}x${bounds.height}:${String(state.showDetailsOnCrowd)}:${state.revealedEntries
        .map((e) => `${e.rank}:${e.label.length}:${e.detail?.length ?? 0}`)
        .join('|')}`,
    [bounds.width, bounds.height, state.showDetailsOnCrowd, state.revealedEntries]
  );

  const [fitState, setFitState] = useState<{ signature: string; step: number }>(
    { signature: '', step: 0 }
  );
  const effectiveFitStep =
    fitState.signature === layoutSignature ? fitState.step : 0;

  const layout = useMemo(
    () =>
      computeTop100GridLayout({
        containerWidth: bounds.width,
        containerHeight: bounds.height,
        entries: state.revealedEntries,
        tightnessLevel: effectiveFitStep
      }),
    [bounds.width, bounds.height, state.revealedEntries, effectiveFitStep]
  );

  useLayoutEffect(() => {
    if (state.phase !== 'PLAYING' || state.revealedEntries.length === 0) return;
    const areaEl = gridAreaRef.current;
    const contentEl = gridContentRef.current;
    if (!areaEl || !contentEl) return;

    const hasOverflow =
      contentEl.scrollHeight > areaEl.clientHeight + 2 ||
      contentEl.scrollWidth > areaEl.clientWidth + 2;

    if (hasOverflow && effectiveFitStep < 8) {
      setFitState({ signature: layoutSignature, step: effectiveFitStep + 1 });
    }
  }, [
    state.phase,
    state.revealedEntries.length,
    layout,
    layoutSignature,
    effectiveFitStep
  ]);

  const playerLookup = useMemo(
    () => Object.fromEntries(state.players.map((p) => [p.id, p])),
    [state.players]
  );
  const activePlayer = state.activePlayerId
    ? (playerLookup[state.activePlayerId] ?? null)
    : null;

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
  const compactWrongs = state.wrongGuesses.length > 14;

  return (
    <div className="flex h-full w-full flex-col gap-3 overflow-hidden p-5">
      {/* Top Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/85 px-5 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-amber-300">
              <ListOrdered className="h-3.5 w-3.5" />
              LISTE {state.listIndex + 1}/{state.totalLists}
            </span>
            <span className="rounded-lg bg-indigo-500/20 px-2.5 py-0.5 text-indigo-300">
              TIPP-RUNDE {state.guessRound}/{state.guessesPerPlayer}
            </span>
            <span
              className={`rounded-lg px-2.5 py-0.5 ${
                state.reversePoints
                  ? 'bg-purple-500/20 text-purple-300'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {state.reversePoints
                ? `#1 = 1 Pkt. • #${state.listSize} = ${state.listSize} Pkt.`
                : `#1 = ${state.listSize} Pkt. • #${state.listSize} = 1 Pkt.`}
            </span>
            <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-slate-300">
              {state.revealedEntries.length}/{state.listSize} aufgedeckt
            </span>
          </div>
          <h1 className="mt-1 truncate text-2xl font-black tracking-tight text-white">
            {state.listTitle}
          </h1>
          {state.listSubtitle && (
            <p className="truncate text-xs text-slate-400">
              {state.listSubtitle}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {state.lastActionFeedback && (
            <div
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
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
              className="flex items-center gap-2.5 rounded-2xl border-2 px-4 py-2"
            >
              <span className="text-2xl">{activePlayer.avatar}</span>
              <div className="text-left leading-tight">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Am Zug
                </p>
                <p className="text-sm font-black text-white">
                  {activePlayer.name}
                </p>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Dynamic Growing List Stage */}
      <div
        ref={gridAreaRef}
        className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40 p-1"
      >
        {state.revealedEntries.length === 0 ? (
          <div className="max-w-lg px-6 text-center">
            <ListOrdered className="mx-auto mb-3 h-14 w-14 text-amber-400/60" />
            <h2 className="text-2xl font-black text-white">
              Die Liste ist noch leer
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Mit jedem richtigen Tipp füllt sich die Top-{state.listSize}-Liste
              automatisch nach Platzierung.
            </p>
          </div>
        ) : (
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
            {state.revealedEntries.map((entry) => {
              const guesser = playerLookup[entry.playerId];
              const isNewest = entry.orderGuessed === maxOrder;
              const rankColor =
                entry.rank === 1
                  ? 'bg-amber-400 text-slate-950'
                  : entry.rank === 2
                    ? 'bg-slate-200 text-slate-950'
                    : entry.rank === 3
                      ? 'bg-amber-700 text-white'
                      : 'bg-slate-800 text-amber-300';

              return (
                <motion.div
                  key={entry.entryId}
                  initial={isNewest ? { scale: 0.9, opacity: 0 } : false}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.25 }}
                  style={{
                    paddingLeft: `${layout.padX}px`,
                    paddingRight: `${layout.padX}px`,
                    paddingTop: `${layout.padY}px`,
                    paddingBottom: `${layout.padY}px`,
                    borderColor: isNewest
                      ? '#fbbf24'
                      : guesser?.color
                        ? `${guesser.color}55`
                        : undefined
                  }}
                  className={`flex min-h-0 items-center justify-between gap-1.5 overflow-hidden rounded-xl border ${
                    isNewest
                      ? 'bg-amber-500/15 shadow-lg shadow-amber-500/15'
                      : 'border-slate-800 bg-slate-950/85'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <span
                      style={{ fontSize: `${layout.rankFontSize}px` }}
                      className={`shrink-0 rounded-md px-1.5 py-0.5 font-black leading-none ${rankColor}`}
                    >
                      #{entry.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        style={{ fontSize: `${layout.labelFontSize}px` }}
                        className={`font-bold leading-tight text-white ${
                          layout.singleLineLabel
                            ? 'truncate'
                            : 'line-clamp-2 break-words'
                        }`}
                      >
                        {entry.label}
                      </p>
                      {state.showDetailsOnCrowd && layout.showDetail && entry.detail && (
                        <p
                          style={{ fontSize: `${layout.metaFontSize}px` }}
                          className="truncate leading-tight text-slate-400"
                        >
                          {entry.detail}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {layout.showAvatar && guesser && (
                      <span
                        style={{ fontSize: `${layout.metaFontSize}px` }}
                        title={guesser.name}
                      >
                        {guesser.avatar}
                      </span>
                    )}
                    <span
                      style={{ fontSize: `${layout.metaFontSize}px` }}
                      className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-black leading-none text-emerald-300"
                    >
                      +{entry.pointsAwarded}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Optional Bounded Wrong Guesses Bar */}
      {state.showWrongGuessesOnCrowd && state.wrongGuesses.length > 0 && (
        <div className="max-h-[16vh] shrink-0 overflow-hidden rounded-2xl border border-rose-500/35 bg-rose-950/35 px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5 overflow-hidden">
            <span className="mr-1 inline-flex shrink-0 items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-rose-300">
              <XCircle className="h-3.5 w-3.5" />
              Fehlversuche ({state.wrongGuesses.length}):
            </span>
            {state.wrongGuesses.map((miss) => {
              const p = playerLookup[miss.playerId];
              return (
                <span
                  key={miss.id}
                  className={`inline-flex max-w-[200px] items-center gap-1 truncate rounded-lg border border-rose-500/30 bg-rose-950/60 px-2 py-0.5 font-semibold text-rose-100 ${
                    compactWrongs ? 'text-[10px]' : 'text-xs'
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

      {/* Bottom Player Scoreboard */}
      <footer className="flex shrink-0 items-center justify-center gap-2.5 overflow-hidden">
        {state.players.map((p) => {
          const isTurn = p.id === state.activePlayerId;
          const rem = state.remainingGuessesByPlayerId[p.id] ?? 0;
          return (
            <div
              key={p.id}
              style={{
                borderColor: isTurn ? p.color : undefined
              }}
              className={`flex min-w-0 flex-1 max-w-[260px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 transition ${
                isTurn
                  ? 'bg-slate-800/95 shadow-lg'
                  : 'border-slate-800 bg-slate-900/75 opacity-85'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 text-xl">{p.avatar}</span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-white">
                    {p.name}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {rem}/{state.guessesPerPlayer} Tipps
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-sm font-black text-amber-300">
                {p.score} Pkt.
              </span>
            </div>
          );
        })}
      </footer>
    </div>
  );
};
