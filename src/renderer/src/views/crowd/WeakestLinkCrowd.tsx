import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import type {
  CrowdMediaCommand,
  PublicWeakestLinkState
} from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';
import {
  WeakestLinkRoundAnswerCard,
  type WeakestLinkRoundAnswerCardDensity
} from '../../components/WeakestLinkRoundAnswerCard';
import { computeWeakestLinkFinalRevealLayout } from '../../engine/weakest-link-final-layout';

interface Props {
  state: PublicWeakestLinkState;
  incomingCommand: CrowdMediaCommand | null;
}

export const WeakestLinkCrowd: React.FC<Props> = ({ state, incomingCommand }) => {
  const activePlayer = state.players.find((p) => p.id === state.activePlayerId);
  const victim = state.players.find((p) => p.id === state.lastLifeLostPlayerId);

  const activeStat = activePlayer ? state.roundStats[activePlayer.id] : null;
  const activeAnswered = activeStat ? activeStat.correct + activeStat.wrong : 0;
  const targetPerPlayer = state.questionsPerRoundPerPlayer ?? 3;
  const activeQNum = Math.min(targetPerPlayer, activeAnswered + 1);

  const isFinalReveal =
    state.phase === 'FINAL' && state.final?.stage === 'REVEAL';
  const fnFinal = state.phase === 'FINAL' ? state.final : null;
  const finalP1 = fnFinal
    ? state.players.find((p) => p.id === fnFinal.player1Id)
    : undefined;
  const finalP2 = fnFinal
    ? state.players.find((p) => p.id === fnFinal.player2Id)
    : undefined;
  const revealedQuestions = useMemo(
    () => (isFinalReveal && fnFinal ? fnFinal.revealedQuestions : []),
    [isFinalReveal, fnFinal]
  );

  const revealGridAreaRef = useRef<HTMLDivElement | null>(null);
  const revealGridContentRef = useRef<HTMLDivElement | null>(null);
  const [revealBounds, setRevealBounds] = useState<{
    width: number;
    height: number;
  }>(() => ({
    width:
      typeof window !== 'undefined'
        ? Math.max(320, window.innerWidth - 48)
        : 1200,
    height:
      typeof window !== 'undefined'
        ? Math.max(200, window.innerHeight - 190)
        : 500
  }));

  useLayoutEffect(() => {
    if (!isFinalReveal) return;

    const updateBounds = () => {
      const el = revealGridAreaRef.current;
      if (!el) return;
      const nextW = el.clientWidth;
      const nextH = el.clientHeight;
      if (nextW <= 0 || nextH <= 0) return;

      setRevealBounds((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH }
      );
    };

    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    if (revealGridAreaRef.current) observer.observe(revealGridAreaRef.current);
    window.addEventListener('resize', updateBounds);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateBounds);
    };
  }, [isFinalReveal]);

  const revealSignature = useMemo(
    () =>
      `${revealBounds.width}x${revealBounds.height}:${finalP1?.name ?? ''}:${finalP2?.name ?? ''}:${revealedQuestions
        .map((q) => `${q.id}:${q.promptText.length}:${q.answerText.length}`)
        .join('|')}`,
    [
      revealBounds.width,
      revealBounds.height,
      finalP1?.name,
      finalP2?.name,
      revealedQuestions
    ]
  );

  const [fitState, setFitState] = useState<{ signature: string; step: number }>(
    { signature: '', step: 0 }
  );
  const effectiveFitStep =
    fitState.signature === revealSignature ? fitState.step : 0;

  const revealLayout = useMemo(
    () =>
      computeWeakestLinkFinalRevealLayout({
        containerWidth: revealBounds.width,
        containerHeight: revealBounds.height,
        questions: revealedQuestions,
        player1Name: finalP1?.name,
        player2Name: finalP2?.name,
        tightnessLevel: effectiveFitStep
      }),
    [
      revealBounds.width,
      revealBounds.height,
      revealedQuestions,
      finalP1?.name,
      finalP2?.name,
      effectiveFitStep
    ]
  );

  useLayoutEffect(() => {
    if (!isFinalReveal) return;
    const areaEl = revealGridAreaRef.current;
    const contentEl = revealGridContentRef.current;
    if (!areaEl || !contentEl) return;

    let hasOverflow =
      contentEl.scrollHeight > areaEl.clientHeight + 2 ||
      contentEl.scrollWidth > areaEl.clientWidth + 2;

    if (!hasOverflow) {
      const cards = contentEl.querySelectorAll<HTMLElement>(
        '[data-final-reveal-card="true"], [data-final-reveal-card-body="true"]'
      );
      for (const el of cards) {
        if (
          el.scrollHeight > el.clientHeight + 2 ||
          el.scrollWidth > el.clientWidth + 2
        ) {
          hasOverflow = true;
          break;
        }
      }
    }

    if (hasOverflow && effectiveFitStep < 8) {
      setFitState({ signature: revealSignature, step: effectiveFitStep + 1 });
    }
  }, [isFinalReveal, revealLayout, revealSignature, effectiveFitStep]);

  const [localVotingInspectId, setLocalVotingInspectId] = useState<string | null>(
    null
  );
  useEffect(() => {
    setLocalVotingInspectId(null);
  }, [state.phase, state.roundNumber, state.votingInspectPlayerId]);

  const activeVotingInspectId =
    state.phase === 'VOTING'
      ? (state.votingInspectPlayerId ?? localVotingInspectId)
      : null;
  const inspectedVotingPlayer = activeVotingInspectId
    ? (state.players.find((p) => p.id === activeVotingInspectId) ?? null)
    : null;
  const inspectedVotingRecords = useMemo(
    () =>
      inspectedVotingPlayer
        ? (state.roundAnswers?.[inspectedVotingPlayer.id] ?? [])
        : [],
    [inspectedVotingPlayer, state.roundAnswers]
  );

  const votingPopupBodyRef = useRef<HTMLDivElement | null>(null);
  const votingInspectSignature = useMemo(
    () =>
      `${inspectedVotingPlayer?.id ?? ''}:${inspectedVotingRecords
        .map((r) => `${r.questionId}:${r.promptText.length}:${r.answerText.length}`)
        .join('|')}`,
    [inspectedVotingPlayer?.id, inspectedVotingRecords]
  );
  const [votingFitState, setVotingFitState] = useState<{
    signature: string;
    step: number;
  }>({ signature: '', step: 0 });
  const effectiveVotingFitStep =
    votingFitState.signature === votingInspectSignature
      ? votingFitState.step
      : 0;

  const votingPopupLayout = useMemo(() => {
    const count = inspectedVotingRecords.length;
    const baseCols = count <= 3 ? 1 : count <= 6 ? 2 : count <= 12 ? 3 : 4;
    const cols =
      effectiveVotingFitStep === 0
        ? baseCols
        : effectiveVotingFitStep === 1
          ? Math.min(4, Math.max(2, baseCols, count <= 1 ? 1 : 2))
          : effectiveVotingFitStep === 2
            ? Math.min(4, Math.max(3, baseCols, Math.min(count, 3)))
            : count >= 4
              ? 4
              : Math.max(1, Math.min(3, count));

    const maxWidthClass =
      cols === 1
        ? 'max-w-2xl'
        : cols === 2
          ? 'max-w-4xl'
          : cols === 3
            ? 'max-w-6xl'
            : 'max-w-[95vw]';

    const gridColsClass =
      cols === 1
        ? 'grid-cols-1'
        : cols === 2
          ? 'grid-cols-2'
          : cols === 3
            ? 'grid-cols-3'
            : 'grid-cols-4';

    const density: WeakestLinkRoundAnswerCardDensity =
      effectiveVotingFitStep >= 3 || count >= 13
        ? 'dense'
        : effectiveVotingFitStep >= 1 || count >= 7
          ? 'compact'
          : 'comfortable';

    const clampLines = effectiveVotingFitStep >= 4 ? 2 : null;
    return { maxWidthClass, gridColsClass, density, clampLines };
  }, [inspectedVotingRecords.length, effectiveVotingFitStep]);

  useLayoutEffect(() => {
    if (!inspectedVotingPlayer || inspectedVotingRecords.length === 0) return;
    const el = votingPopupBodyRef.current;
    if (!el) return;

    if (
      (el.scrollHeight > el.clientHeight + 2 ||
        el.scrollWidth > el.clientWidth + 2) &&
      effectiveVotingFitStep < 4
    ) {
      setVotingFitState({
        signature: votingInspectSignature,
        step: effectiveVotingFitStep + 1
      });
    }
  }, [
    inspectedVotingPlayer,
    inspectedVotingRecords.length,
    votingPopupLayout,
    votingInspectSignature,
    effectiveVotingFitStep
  ]);

  return (
    <div
      className={`flex h-full flex-col justify-between ${
        isFinalReveal
          ? 'gap-2.5 overflow-hidden p-4 sm:gap-3.5 sm:p-5'
          : 'gap-6 p-7'
      }`}
    >
      {/* Top Round & Timer Banner */}
      <div
        className={`mx-auto flex w-full shrink-0 items-center justify-between gap-3 ${
          isFinalReveal ? 'max-w-[1760px]' : 'max-w-6xl'
        }`}
      >
        <span className="rounded-xl bg-rose-500/20 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-rose-300 sm:text-sm">
          {state.phase === 'FINAL'
            ? 'Der Dümmste fliegt • 1-GEGEN-1 FINALE'
            : `Der Dümmste fliegt • Runde ${state.roundNumber}`}
        </span>

        {isFinalReveal && fnFinal && (
          <span className="rounded-xl border border-amber-400/30 bg-amber-500/15 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-amber-300 sm:px-4 sm:py-1.5 sm:text-sm">
            Frage {fnFinal.revealedQuestions.length} von {fnFinal.totalQuestions} aufgedeckt
          </span>
        )}

        {state.timer && state.phase === 'QUESTIONING' && (
          <span
            className={`rounded-2xl border-2 px-5 py-1.5 font-mono text-2xl font-black ${
              state.timer.remainingSeconds <= 10
                ? 'border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse'
                : 'border-sky-500/40 bg-slate-900/90 text-sky-300'
            }`}
          >
            ⏱ {state.timer.remainingSeconds}s
          </span>
        )}
      </div>

      {/* Center Stage */}
      <div
        className={
          isFinalReveal
            ? 'mx-auto flex min-h-0 w-full max-w-[1760px] flex-1 flex-col overflow-hidden'
            : 'flex min-h-0 flex-1 items-center justify-center'
        }
      >
        {state.phase === 'FINAL' && state.final ? (
          (() => {
            const fn = state.final;
            const p1 = state.players.find((p) => p.id === fn.player1Id);
            const p2 = state.players.find((p) => p.id === fn.player2Id);
            const winner = state.players.find((p) => p.id === fn.winnerPlayerId);

            if (fn.stage === 'INTRO') {
              return (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-full max-w-5xl space-y-8 text-center"
                >
                  <div>
                    <span className="inline-block rounded-2xl bg-amber-500/20 px-6 py-2 text-sm font-black uppercase tracking-[0.25em] text-amber-300 animate-pulse">
                      ⚔️ DAS GROSSE 1-GEGEN-1 FINALE ⚔️
                    </span>
                    <h1 className="mt-4 text-4xl font-black text-white lg:text-6xl">
                      Der ultimative Showdown!
                    </h1>
                    <p className="mt-2 text-lg text-slate-300">
                      Nur noch zwei Spieler kämpfen um den Gesamtsieg!
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-8 lg:gap-16">
                    {/* Player 1 Card */}
                    <div
                      style={{ borderColor: p1?.color ?? '#f43f5e' }}
                      className="flex w-64 flex-col items-center rounded-3xl border-4 bg-slate-900/90 p-8 shadow-2xl ring-4 ring-rose-500/20"
                    >
                      <div className="text-8xl">{p1?.avatar ?? '👤'}</div>
                      <h2 className="mt-4 text-3xl font-black text-white">{p1?.name}</h2>
                      <p className="mt-1 text-base text-rose-400">Finalist 1</p>
                    </div>

                    <div className="text-5xl font-black text-amber-400 animate-bounce">
                      VS
                    </div>

                    {/* Player 2 Card */}
                    <div
                      style={{ borderColor: p2?.color ?? '#3b82f6' }}
                      className="flex w-64 flex-col items-center rounded-3xl border-4 bg-slate-900/90 p-8 shadow-2xl ring-4 ring-sky-500/20"
                    >
                      <div className="text-8xl">{p2?.avatar ?? '👤'}</div>
                      <h2 className="mt-4 text-3xl font-black text-white">{p2?.name}</h2>
                      <p className="mt-1 text-base text-sky-400">Finalist 2</p>
                    </div>
                  </div>

                  <div className="mx-auto max-w-xl rounded-2xl border border-slate-700 bg-slate-900/80 px-6 py-3.5 text-sm font-bold text-slate-300">
                    🤫 {p2?.name} verlässt kurz den Raum • {p1?.name} antwortet zuerst!
                  </div>
                </motion.div>
              );
            }

            if (fn.stage === 'PLAYER_1' || fn.stage === 'PLAYER_2') {
              const activeFinalist = fn.stage === 'PLAYER_1' ? p1 : p2;
              const roundNum = fn.stage === 'PLAYER_1' ? '1' : '2';

              return (
                <div className="w-full max-w-5xl space-y-6 text-center">
                  <div className="inline-flex items-center gap-3 rounded-2xl border-2 border-indigo-500/50 bg-indigo-950/40 px-6 py-2.5 shadow-lg">
                    <span className="text-3xl">{activeFinalist?.avatar ?? '👤'}</span>
                    <span className="text-xl font-black text-white">
                      Finale Durchgang {roundNum}/2: {activeFinalist?.name} antwortet
                    </span>
                    <span className="rounded-xl bg-indigo-500/30 px-3 py-1 text-sm font-black text-indigo-300">
                      Frage {fn.currentQuestionIndex + 1} von {fn.totalQuestions}
                    </span>
                  </div>

                  {fn.currentQuestion ? (
                    <motion.div
                      key={fn.currentQuestion.promptText}
                      initial={{ y: 14, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      className="rounded-3xl border border-slate-700/90 bg-slate-900/90 px-10 py-10 shadow-2xl space-y-6"
                    >
                      {fn.currentQuestion.category && (
                        <span className="inline-block rounded-xl bg-indigo-500/20 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-indigo-300">
                          {fn.currentQuestion.category}
                        </span>
                      )}

                      <p className="text-3xl font-extrabold leading-snug text-white lg:text-5xl">
                        {fn.currentQuestion.promptText}
                      </p>

                      {fn.currentQuestion.promptMedia && (
                        <StageMediaView
                          asset={fn.currentQuestion.promptMedia}
                          isCrowdStage
                          incomingCommand={incomingCommand}
                          maxHeightClass="max-h-[34vh]"
                        />
                      )}

                      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-950/60 py-2.5 text-xs font-bold text-slate-400">
                        🔒 Die Auflösung folgt am Ende im direkten Vergleich!
                      </div>
                    </motion.div>
                  ) : (
                    <div className="rounded-3xl border border-slate-800 bg-slate-900/60 py-14">
                      <p className="text-2xl font-bold text-slate-400">
                        Bereit für die nächste Finalfrage…
                      </p>
                    </div>
                  )}
                </div>
              );
            }

            if (fn.stage === 'SWITCH') {
              return (
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-full max-w-4xl space-y-8 text-center"
                >
                  <span className="inline-block rounded-2xl bg-sky-500/20 px-6 py-2 text-sm font-black uppercase tracking-[0.25em] text-sky-300 animate-pulse">
                    🔄 SPIELERWECHSEL 🔄
                  </span>
                  <h1 className="text-4xl font-black text-white lg:text-6xl">
                    {p1?.name} hat vorgelegt!
                  </h1>
                  <p className="text-xl text-slate-300">
                    Jetzt betritt <strong>{p2?.name}</strong> den Raum und bekommt exakt dieselben Fragen gestellt!
                  </p>

                  <div className="flex items-center justify-center gap-10">
                    <div className="flex flex-col items-center opacity-60">
                      <span className="text-7xl">{p1?.avatar ?? '👤'}</span>
                      <span className="mt-2 text-lg font-bold text-slate-400">{p1?.name} verlässt Raum</span>
                    </div>
                    <span className="text-4xl">➡️</span>
                    <div className="flex flex-col items-center">
                      <span className="text-8xl animate-bounce">{p2?.avatar ?? '👤'}</span>
                      <span className="mt-2 text-2xl font-black text-sky-400">{p2?.name} betritt Raum</span>
                    </div>
                  </div>
                </motion.div>
              );
            }

            if (fn.stage === 'REVEAL') {
              const allRevealed = fn.revealIndex >= fn.totalQuestions - 1;
              const remainingCount = Math.max(
                0,
                fn.totalQuestions - fn.revealedQuestions.length
              );

              const revealRows: Array<
                Array<{
                  q: (typeof fn.revealedQuestions)[number];
                  idx: number;
                }>
              > = [];
              for (let r = 0; r < revealLayout.rows; r += 1) {
                const start = r * revealLayout.columns;
                const slice = fn.revealedQuestions
                  .slice(start, start + revealLayout.columns)
                  .map((q, offset) => ({ q, idx: start + offset }));
                if (slice.length > 0) {
                  revealRows.push(slice);
                }
              }

              const renderScoreCard = (
                player: typeof p1,
                score: number,
                fallbackColor: string
              ) => {
                const isWinner = allRevealed && Boolean(player && winner?.id === player.id);
                return (
                  <div
                    style={{ borderColor: player?.color ?? fallbackColor }}
                    className={`col-span-4 flex min-w-0 items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 shadow-xl transition sm:px-5 sm:py-2.5 ${
                      isWinner
                        ? 'bg-amber-950/50 ring-2 ring-amber-400/50'
                        : 'bg-slate-900/90'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <span className="shrink-0 text-2xl sm:text-4xl">
                        {player?.avatar ?? '👤'}
                      </span>
                      <div className="min-w-0 text-left">
                        <h3 className="truncate text-sm font-black text-white sm:text-xl">
                          {player?.name}
                        </h3>
                        {isWinner && (
                          <span className="mt-0.5 inline-block rounded-md bg-amber-500/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300 sm:text-xs">
                            👑 Sieger
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-right text-xl font-black text-emerald-400 sm:text-3xl">
                      {score}{' '}
                      <span className="text-xs font-bold text-slate-400 sm:text-base">
                        / {fn.revealedQuestions.length}
                      </span>
                    </div>
                  </div>
                );
              };

              return (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex h-full min-h-0 w-full flex-col gap-2.5 text-center sm:gap-3.5"
                >
                  {/* Unified Scoreboard & Finale Result Header */}
                  <div className="grid w-full shrink-0 grid-cols-12 items-stretch gap-2.5 sm:gap-4">
                    {renderScoreCard(p1, fn.player1Score, '#f43f5e')}

                    <div
                      className={`col-span-4 flex min-w-0 flex-col items-center justify-center rounded-2xl border-2 px-3 py-2 text-center shadow-xl transition sm:px-4 sm:py-2.5 ${
                        allRevealed && winner
                          ? 'border-amber-400 bg-amber-950/70 ring-2 ring-amber-400/30'
                          : allRevealed
                            ? 'border-amber-400/70 bg-amber-950/40'
                            : 'border-slate-700/80 bg-slate-900/90'
                      }`}
                    >
                      {allRevealed && winner ? (
                        <>
                          <span className="inline-block rounded-lg bg-amber-500/25 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.2em] text-amber-300 sm:text-xs">
                            👑 ENDERGEBNIS 👑
                          </span>
                          <h1 className="mt-0.5 flex max-w-full items-center justify-center gap-1 text-sm font-black text-white sm:text-xl">
                            <span className="min-w-0 truncate">{winner.name}</span>
                            <span className="shrink-0">GEWINNT!</span>
                          </h1>
                          <p className="max-w-full truncate text-[11px] font-bold text-amber-200/90 sm:text-xs">
                            Der Sieger von &quot;Der Dümmste fliegt&quot;!
                          </p>
                        </>
                      ) : allRevealed ? (
                        <>
                          <span className="inline-block rounded-lg bg-amber-500/25 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.2em] text-amber-300 sm:text-xs">
                            ⚖️ ENDERGEBNIS ⚖️
                          </span>
                          <h1 className="mt-0.5 max-w-full truncate text-sm font-black text-white sm:text-xl">
                            UNENTSCHIEDEN ({fn.player1Score} : {fn.player2Score})
                          </h1>
                          <p className="max-w-full truncate text-[11px] font-bold text-amber-200/90 sm:text-xs">
                            Stichfrage entscheidet über den Sieg!
                          </p>
                        </>
                      ) : (
                        <>
                          <span className="inline-block rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.2em] text-amber-300 sm:text-xs">
                            🏆 FINALE AUFLÖSUNG 🏆
                          </span>
                          <h1 className="mt-0.5 max-w-full truncate text-sm font-black text-white sm:text-xl">
                            Wer holt den Sieg?
                          </h1>
                          <p className="max-w-full truncate text-[11px] font-bold text-slate-400 sm:text-xs">
                            Noch {remainingCount}{' '}
                            {remainingCount === 1 ? 'Frage' : 'Fragen'} offen
                          </p>
                        </>
                      )}
                    </div>

                    {renderScoreCard(p2, fn.player2Score, '#3b82f6')}
                  </div>

                  {/* Responsive Multi-Column Grid of All Revealed Questions & Answers */}
                  <div
                    ref={revealGridAreaRef}
                    className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden"
                  >
                    <div
                      ref={revealGridContentRef}
                      className="flex w-full flex-col items-center justify-center"
                      style={{ gap: `${revealLayout.gapY}px` }}
                    >
                      {revealRows.map((rowItems, rowIdx) => {
                        const rowMaxHeight =
                          revealLayout.rowMaxHeights[rowIdx] ??
                          revealLayout.rowHeight;
                        return (
                          <div
                            key={`reveal-row-${rowIdx}`}
                            className="flex w-full items-stretch justify-center"
                            style={{ gap: `${revealLayout.gapX}px` }}
                          >
                            {rowItems.map(({ q, idx }) => {
                              const playerResults = [
                                {
                                  key: 'p1',
                                  name: p1?.name ?? 'Spieler 1',
                                  correct: q.player1Correct
                                },
                                {
                                  key: 'p2',
                                  name: p2?.name ?? 'Spieler 2',
                                  correct: q.player2Correct
                                }
                              ];

                              return (
                                <motion.div
                                  key={q.id}
                                  data-final-reveal-card="true"
                                  initial={{ scale: 0.96, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  className="flex shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/95 text-left shadow-lg"
                                  style={{
                                    width: `${revealLayout.cellWidth}px`,
                                    maxHeight: `${rowMaxHeight}px`,
                                    padding: `${revealLayout.padY}px ${revealLayout.padX}px`,
                                    gap: `${revealLayout.innerGap}px`
                                  }}
                                >
                                  {/* Question index & optional category */}
                                  <div className="flex shrink-0 items-center justify-between gap-2">
                                    <span
                                      className="shrink-0 rounded-md bg-slate-800 font-bold text-slate-300"
                                      style={{
                                        fontSize: `${revealLayout.metaFontSize}px`,
                                        lineHeight: 1.25,
                                        padding: `${revealLayout.badgePadY}px ${revealLayout.badgePadX}px`
                                      }}
                                    >
                                      Frage {idx + 1}
                                    </span>
                                    {q.category && (
                                      <span
                                        className="min-w-0 truncate font-bold text-indigo-300"
                                        style={{
                                          fontSize: `${revealLayout.metaFontSize}px`,
                                          lineHeight: 1.25
                                        }}
                                      >
                                        {q.category}
                                      </span>
                                    )}
                                  </div>

                                  {/* Question Prompt & Correct Answer */}
                                  <div
                                    data-final-reveal-card-body="true"
                                    className="flex min-h-0 flex-1 flex-col overflow-hidden"
                                  >
                                    <div
                                      className="my-auto flex flex-col"
                                      style={{
                                        gap: `${Math.max(
                                          3,
                                          Math.round(revealLayout.innerGap * 0.85)
                                        )}px`
                                      }}
                                    >
                                      <p
                                        className="break-words font-black text-white [overflow-wrap:anywhere]"
                                        style={{
                                          fontSize: `${revealLayout.promptFontSize}px`,
                                          lineHeight: 1.25
                                        }}
                                      >
                                        {q.promptText}
                                      </p>

                                      <div
                                        className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 font-bold text-emerald-300"
                                        style={{
                                          fontSize: `${revealLayout.answerFontSize}px`,
                                          lineHeight: 1.25,
                                          padding: `${revealLayout.answerPadY}px ${revealLayout.answerPadX}px`
                                        }}
                                      >
                                        <span className="break-words [overflow-wrap:anywhere]">
                                          💡 {revealLayout.answerPrefix}
                                          <span className="font-black text-white">
                                            {q.answerText}
                                          </span>
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Player Answer Results */}
                                  <div
                                    className="grid shrink-0 grid-cols-2"
                                    style={{ gap: `${revealLayout.playerGap}px` }}
                                  >
                                    {playerResults.map((res) => (
                                      <div
                                        key={res.key}
                                        className={`flex min-w-0 items-center justify-between gap-1.5 rounded-xl border font-bold ${
                                          res.correct
                                            ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                                            : 'border-rose-500/40 bg-rose-950/60 text-rose-300'
                                        }`}
                                        style={{
                                          fontSize: `${revealLayout.metaFontSize}px`,
                                          lineHeight: 1.25,
                                          padding: `${revealLayout.playerPadY}px ${revealLayout.playerPadX}px`
                                        }}
                                      >
                                        <span className="min-w-0 truncate">
                                          {res.name}
                                        </span>
                                        <span className="shrink-0 font-black">
                                          {res.correct
                                            ? revealLayout.compactStatus
                                              ? '✓'
                                              : '✓ Richtig'
                                            : revealLayout.compactStatus
                                              ? '✗'
                                              : '✗ Falsch'}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </motion.div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              );
            }

            return null;
          })()
        ) : state.phase === 'TIE_BREAKER' && state.tieBreaker ? (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-5xl space-y-6 text-center"
          >
            <div>
              <p className="text-sm font-black uppercase tracking-[0.25em] text-amber-400 animate-pulse">
                ⚔️ STICHFRAGE BEI STIMMEN-GLEICHSTAND ⚔️
              </p>
              <h1 className="mt-2 text-3xl font-black text-white lg:text-4xl">
                {state.tieBreaker.promptText}
              </h1>
            </div>

            {state.tieBreaker.revealed &&
              state.tieBreaker.correctNumericValue !== null && (
                <motion.div
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="mx-auto max-w-xl rounded-2xl border-2 border-emerald-400 bg-emerald-950/60 p-4 shadow-xl shadow-emerald-500/20"
                >
                  <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                    Wahrer Wert
                  </p>
                  <p className="text-3xl font-black text-white">
                    {state.tieBreaker.correctNumericValue}{' '}
                    {state.tieBreaker.unit}
                  </p>
                </motion.div>
              )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {state.tieBreaker.tiedPlayerIds.map((pid) => {
                const player = state.players.find((p) => p.id === pid);
                if (!player) return null;
                const info = state.tieBreaker?.guesses[pid];
                const isWinner = info?.isWinner ?? false;
                const isLoser = info?.isLoser ?? false;

                return (
                  <motion.div
                    key={pid}
                    layout
                    className={`rounded-3xl border-2 p-6 shadow-2xl transition ${
                      isWinner
                        ? 'border-emerald-400 bg-emerald-950/40 ring-4 ring-emerald-400/30'
                        : isLoser
                          ? 'border-rose-500 bg-rose-950/40 ring-4 ring-rose-500/30'
                          : 'border-slate-700 bg-slate-900/90'
                    }`}
                  >
                    <div className="text-6xl">{player.avatar}</div>
                    <h3 className="mt-3 text-2xl font-black text-white">
                      {player.name}
                    </h3>
                    <p className="mt-1 text-sm text-rose-400">
                      {'❤️'.repeat(player.lives)}
                    </p>

                    <div className="mt-4 space-y-1 rounded-2xl bg-slate-950/80 p-4">
                      <p className="text-xs font-bold uppercase text-slate-400">
                        Schätzung:
                      </p>
                      <p className="text-3xl font-black text-amber-300">
                        {info?.guess !== null && info?.guess !== undefined
                          ? `${info.guess} ${state.tieBreaker?.unit ?? ''}`
                          : 'Wartet auf Tipp…'}
                      </p>
                      {info?.diff !== null && info?.diff !== undefined && (
                        <p className="text-sm font-extrabold text-slate-300">
                          Abweichung: {info.diff} {state.tieBreaker?.unit ?? ''}
                        </p>
                      )}
                    </div>

                    {isWinner && (
                      <div className="mt-4 rounded-xl bg-emerald-500/20 py-2 text-base font-black text-emerald-300">
                        🏆 NÄHER DRAN — DEFINITE WINNER!
                      </div>
                    )}
                    {isLoser && (
                      <div className="mt-4 rounded-xl bg-rose-500/20 py-2 text-base font-black text-rose-300">
                        💔 WEITER ENTFERNT — VERLIERT 1 LEBEN
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ) : state.phase === 'VOTING' ? (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-5xl space-y-6 text-center"
          >
            <div>
              <p className="text-sm font-extrabold uppercase tracking-[0.2em] text-amber-400">
                Runde {state.roundNumber} Auswertung
              </p>
              <h1 className="mt-1 text-4xl font-black text-white">
                Abstimmung: Wer verliert ein Leben?
              </h1>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {state.players
                .filter((p) => !p.eliminated)
                .sort(
                  (a, b) =>
                    (state.roundStats[b.id]?.wrong ?? 0) -
                    (state.roundStats[a.id]?.wrong ?? 0)
                )
                .map((p) => {
                  const st = state.roundStats[p.id] ?? {
                    correct: 0,
                    wrong: 0,
                    votes: 0
                  };
                  return (
                    <div
                      key={p.id}
                      className="rounded-3xl border border-slate-700 bg-slate-900/90 p-6 shadow-xl space-y-3"
                    >
                      <div className="text-5xl">{p.avatar}</div>
                      <button
                        type="button"
                        onClick={() => setLocalVotingInspectId(p.id)}
                        className="mx-auto block rounded-xl px-3 py-1 text-2xl font-black text-white underline-offset-4 transition hover:bg-slate-800/80 hover:text-indigo-300 hover:underline"
                      >
                        {p.name}
                      </button>
                      <p className="text-lg">{'❤️'.repeat(p.lives)}</p>

                      <div className="flex items-center justify-center gap-4 rounded-2xl bg-slate-950/80 py-3">
                        <span className="text-xl font-black text-rose-400">
                          ❌ {st.wrong} falsch
                        </span>
                        <span className="text-sm font-bold text-emerald-400">
                          ✓ {st.correct} richtig
                        </span>
                      </div>

                      {st.votes > 0 && (
                        <div className="rounded-xl bg-amber-500/20 py-1.5 text-base font-black text-amber-300">
                          🗳 {st.votes} {st.votes === 1 ? 'Stimme' : 'Stimmen'}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </motion.div>
        ) : state.phase === 'LIFE_LOST' && victim ? (
          <motion.div
            key={`${victim.id}-${victim.lives}`}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl rounded-3xl border-2 border-rose-500/60 bg-slate-900/95 p-10 text-center shadow-2xl"
          >
            <div className="text-7xl">{victim.avatar}</div>
            <h1 className="mt-4 text-4xl font-black text-white">{victim.name}</h1>
            <p className="mt-3 text-3xl font-black text-rose-400">
              {victim.eliminated
                ? '💀 KEINE LEBEN MEHR — FLIEGT RAUS!'
                : `💔 -1 Leben! (${'❤️'.repeat(victim.lives)} übrig)`}
            </p>
          </motion.div>
        ) : (
          // QUESTIONING
          <div className="w-full max-w-5xl space-y-6 text-center">
            {activePlayer && (
              <div className="inline-flex items-center gap-3 rounded-2xl border-2 border-rose-400/50 bg-rose-950/30 px-6 py-2.5 shadow-lg">
                <span className="text-3xl">{activePlayer.avatar}</span>
                <span className="text-xl font-black text-white">
                  Frage {activeQNum} von {targetPerPlayer} an {activePlayer.name}
                </span>
              </div>
            )}

            {state.currentQuestion ? (
              <motion.div
                key={state.currentQuestion.promptText}
                initial={{ y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="rounded-3xl border border-slate-700/90 bg-slate-900/90 px-10 py-9 shadow-2xl space-y-6"
              >
                {state.currentQuestion.category && (
                  <span className="inline-block rounded-xl bg-indigo-500/20 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-indigo-300">
                    {state.currentQuestion.category}
                  </span>
                )}

                <p className="text-3xl font-extrabold leading-snug text-white lg:text-4xl">
                  {state.currentQuestion.promptText}
                </p>

                {state.currentQuestion.promptMedia && (
                  <StageMediaView
                    asset={state.currentQuestion.promptMedia}
                    isCrowdStage
                    incomingCommand={incomingCommand}
                    maxHeightClass="max-h-[34vh]"
                  />
                )}

                {state.currentQuestion.answerRevealed &&
                  state.currentQuestion.answerText && (
                    <motion.div
                      initial={{ scale: 0.92, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="mx-auto max-w-2xl rounded-2xl border-2 border-emerald-400 bg-emerald-950/50 px-6 py-4"
                    >
                      <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                        Richtige Antwort
                      </p>
                      <p className="mt-1 text-2xl font-black text-emerald-100">
                        {state.currentQuestion.answerText}
                      </p>
                    </motion.div>
                  )}
              </motion.div>
            ) : (
              <div className="rounded-3xl border border-slate-800 bg-slate-900/60 py-14">
                <p className="text-2xl font-bold text-slate-400">
                  Höre genau auf den Moderator…
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Surviving Player Row */}
      {state.phase !== 'FINAL' && (
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-center gap-3.5">
          {state.players.map((p) => {
            const isTurn =
              state.phase === 'QUESTIONING' && p.id === state.activePlayerId;
            const st = state.roundStats[p.id] ?? { correct: 0, wrong: 0, votes: 0 };

            return (
              <div
                key={p.id}
                style={{
                  borderColor: p.eliminated
                    ? 'rgba(30,41,59,0.5)'
                    : isTurn
                      ? p.color
                      : 'rgba(51,65,85,0.85)'
                }}
                className={`min-w-[195px] rounded-2xl border-2 bg-slate-900/90 px-5 py-3 transition ${
                  p.eliminated
                    ? 'opacity-35 grayscale'
                    : isTurn
                      ? 'scale-105 shadow-xl ring-2 ring-white/20'
                      : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{p.avatar}</span>
                    {state.phase === 'VOTING' && !p.eliminated ? (
                      <button
                        type="button"
                        onClick={() => setLocalVotingInspectId(p.id)}
                        className="rounded-lg px-1.5 py-0.5 text-base font-extrabold text-white underline-offset-4 transition hover:bg-slate-800 hover:text-indigo-300 hover:underline"
                      >
                        {p.name}
                      </button>
                    ) : (
                      <span className="text-base font-extrabold text-white">
                        {p.name}
                      </span>
                    )}
                  </div>
                  <span className="text-sm">
                    {p.eliminated ? '💀 RAUS' : '❤️'.repeat(p.lives)}
                  </span>
                </div>

                {!p.eliminated && (
                  <div className="mt-1.5 flex items-center justify-between border-t border-slate-800 pt-1.5 text-xs">
                    <span className="font-bold text-rose-400">
                      ❌ Falsch: {st.wrong}
                    </span>
                    <span className="font-bold text-emerald-400">
                      ✓ {st.correct}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {/* Bounded Voting Inspection Popup Overlay */}
      {state.phase === 'VOTING' && inspectedVotingPlayer && (
        <div
          onClick={() => {
            if (state.votingInspectPlayerId === null) {
              setLocalVotingInspectId(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-3xl border-2 border-indigo-400/50 bg-slate-900 shadow-2xl ${votingPopupLayout.maxWidthClass}`}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/70 px-6 py-4">
              <div className="flex items-center gap-3.5">
                <span className="text-4xl">{inspectedVotingPlayer.avatar}</span>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-2xl font-black text-white">
                      {inspectedVotingPlayer.name}
                    </h2>
                    <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                      Runde {state.roundNumber} Antworten
                    </span>
                  </div>
                  {(() => {
                    const st = state.roundStats[inspectedVotingPlayer.id] ?? {
                      correct: 0,
                      wrong: 0,
                      votes: 0
                    };
                    return (
                      <p className="mt-0.5 text-sm font-bold text-slate-300">
                        <span className="text-emerald-400">
                          ✓ {st.correct} richtig
                        </span>
                        {' · '}
                        <span className="text-rose-400">
                          ✗ {st.wrong} falsch
                        </span>
                        {' · '}
                        <span>{'❤️'.repeat(inspectedVotingPlayer.lives)}</span>
                      </p>
                    );
                  })()}
                </div>
              </div>

              {state.votingInspectPlayerId === null && (
                <button
                  type="button"
                  onClick={() => setLocalVotingInspectId(null)}
                  aria-label="Popup schließen"
                  className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>

            <div
              ref={votingPopupBodyRef}
              className="min-h-0 flex-1 overflow-hidden p-4 sm:p-5"
            >
              {inspectedVotingRecords.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 py-10 text-center text-base font-semibold text-slate-400">
                  In dieser Runde wurden noch keine Antworten für{' '}
                  {inspectedVotingPlayer.name} erfasst.
                </div>
              ) : (
                <div
                  className={`grid gap-2.5 sm:gap-3 ${votingPopupLayout.gridColsClass}`}
                >
                  {inspectedVotingRecords.map((rec, idx) => (
                    <WeakestLinkRoundAnswerCard
                      key={`${rec.questionId}-${idx}`}
                      record={rec}
                      index={idx}
                      density={votingPopupLayout.density}
                      clampLines={votingPopupLayout.clampLines}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

