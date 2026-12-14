import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Bell, Flame, UserCheck } from 'lucide-react';
import type { CrowdMediaCommand, PublicJeopardyState } from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';
import {
  computeJeopardyClueMediaLayout,
  type JeopardyClueMediaLayout
} from '../../engine/jeopardy-media-layout';

interface Props {
  state: PublicJeopardyState;
  incomingCommand: CrowdMediaCommand | null;
}

export const JeopardyCrowd: React.FC<Props> = ({ state, incomingCommand }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const promptTextRef = useRef<HTMLDivElement | null>(null);
  const answerTextRef = useRef<HTMLDivElement | null>(null);

  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 1200,
    height: 600
  });
  const [mediaLayout, setMediaLayout] = useState<JeopardyClueMediaLayout>({
    isSplitLayout: false,
    isShortWideQuestion: false,
    promptVisualLayout: 'single',
    promptVisualMaxH: null,
    promptAudioSlim: false,
    promptAudioReserveH: 0,
    answerMediaMaxH: null
  });

  const clue = state.phase === 'CLUE' ? state.activeClue : null;
  const promptMediaList = [clue?.promptMedia, clue?.promptMedia2].filter(
    (m) => m != null
  );
  const promptVisuals = promptMediaList.filter((m) => m.mediaType !== 'audio');
  const promptAudios = promptMediaList.filter((m) => m.mediaType === 'audio');
  const hasAnswerBox = Boolean(
    clue?.answerRevealed && (clue.answerText || clue.answerMedia)
  );
  const hasPromptMedia = promptMediaList.length > 0;
  const hasAnswerMedia = Boolean(clue?.answerMedia);
  const { isSplitLayout, isShortWideQuestion } = mediaLayout;

  const measureLayout = useCallback(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const nextW = stageEl.clientWidth;
    const nextH = stageEl.clientHeight;

    setStageSize((prev) =>
      prev.width === nextW && prev.height === nextH
        ? prev
        : { width: nextW, height: nextH }
    );

    if (!clue || state.phase !== 'CLUE') {
      return;
    }

    const cardEl = cardRef.current;
    if (!cardEl) return;

    const cardStyle = getComputedStyle(cardEl);
    const cardPadV =
      (parseFloat(cardStyle.paddingTop) || 0) +
      (parseFloat(cardStyle.paddingBottom) || 0) +
      4;
    const cardGap = parseFloat(cardStyle.rowGap || cardStyle.gap || '12') || 12;
    const headerH = headerRef.current
      ? headerRef.current.getBoundingClientRect().height
      : 0;

    const bodyAvailH = Math.max(
      110,
      nextH - cardPadV - headerH - (headerH > 0 ? cardGap : 0) - 4
    );

    const bodyGap = bodyRef.current
      ? parseFloat(
          getComputedStyle(bodyRef.current).rowGap ||
            getComputedStyle(bodyRef.current).gap ||
            '12'
        ) || 12
      : 12;

    const pTextH = promptTextRef.current
      ? promptTextRef.current.getBoundingClientRect().height
      : 0;
    const aTextH = answerTextRef.current
      ? answerTextRef.current.getBoundingClientRect().height
      : 0;

    const nextLayout = computeJeopardyClueMediaLayout({
      stageWidth: nextW,
      stageHeight: nextH,
      bodyAvailH,
      bodyGap,
      promptTextH: pTextH,
      answerTextH: aTextH,
      hasPromptText: Boolean(clue.promptText),
      hasAnswerBox: Boolean(
        clue.answerRevealed && (clue.answerText || clue.answerMedia)
      ),
      promptMediaTypes: [clue.promptMedia, clue.promptMedia2]
        .filter((m) => m != null)
        .map((m) => m.mediaType),
      answerMediaType: clue.answerMedia ? clue.answerMedia.mediaType : null
    });

    setMediaLayout((prev) =>
      prev.isSplitLayout === nextLayout.isSplitLayout &&
      prev.isShortWideQuestion === nextLayout.isShortWideQuestion &&
      prev.promptVisualLayout === nextLayout.promptVisualLayout &&
      prev.promptVisualMaxH === nextLayout.promptVisualMaxH &&
      prev.promptAudioSlim === nextLayout.promptAudioSlim &&
      prev.answerMediaMaxH === nextLayout.answerMediaMaxH
        ? prev
        : nextLayout
    );
  }, [clue, state.phase]);

  useLayoutEffect(() => {
    measureLayout();
    const ro = new ResizeObserver(() => {
      measureLayout();
    });
    if (stageRef.current) ro.observe(stageRef.current);
    if (headerRef.current) ro.observe(headerRef.current);
    if (promptTextRef.current) ro.observe(promptTextRef.current);
    if (answerTextRef.current) ro.observe(answerTextRef.current);
    return () => ro.disconnect();
  }, [measureLayout]);

  const promptLen = clue?.promptText?.length ?? 0;
  const answerLen = clue?.answerText?.length ?? 0;
  const promptFontClass =
    !hasAnswerBox && !hasPromptMedia && promptLen <= 140
      ? 'text-[clamp(1.35rem,3vw,2.4rem)]'
      : isSplitLayout || promptLen > 140 || stageSize.height < 480
        ? 'text-[clamp(0.95rem,1.9vw,1.65rem)]'
        : 'text-[clamp(1.05rem,2.3vw,2rem)]';

  const answerFontClass =
    hasAnswerMedia || answerLen > 120 || stageSize.height < 480
      ? 'text-[clamp(1rem,2.1vw,1.8rem)]'
      : 'text-[clamp(1.15rem,2.5vw,2.1rem)]';

  const isCompactBoard = stageSize.height < 520 || state.players.length >= 5;

  return (
    <div className="flex h-full flex-col justify-between gap-[clamp(0.5rem,1.4vh,1.25rem)] p-[clamp(0.65rem,2vh,1.75rem)]">
      {/* Top Board Status Banner */}
      {state.totalBoards > 1 && (
        <div className="flex shrink-0 items-center justify-center">
          <span
            className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-1 text-[11px] font-black uppercase tracking-[0.2em] shadow-lg sm:px-5 sm:py-1.5 sm:text-xs ${
              state.isDoublePoints
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                : 'border-indigo-400/40 bg-indigo-950/60 text-indigo-300'
            }`}
          >
            {state.isDoublePoints && <Flame className="h-3.5 w-3.5 text-amber-400 sm:h-4 sm:w-4" />}
            {state.boardTitle} ({state.boardIndex + 1}/{state.totalBoards})
          </span>
        </div>
      )}

      {/* Main Board, Board Transition, or Active Clue */}
      <div
        ref={stageRef}
        style={{ containerType: 'size' }}
        className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden"
      >
        {state.phase === 'BOARD_SUMMARY' ? (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex max-h-full max-w-3xl flex-col items-center justify-center overflow-y-auto rounded-3xl border-2 border-amber-400/50 bg-slate-900/90 px-8 py-8 text-center shadow-2xl sm:px-12 sm:py-12"
          >
            <div className="mb-4 flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-amber-500/20 text-amber-400 ring-2 ring-amber-400/40 sm:h-20 sm:w-20">
              <Flame className="h-9 w-9 sm:h-11 sm:w-11" />
            </div>
            <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400 sm:text-sm">
              1. Board abgeschlossen!
            </p>
            <h1 className="mt-2 text-[clamp(1.65rem,4vw,3rem)] font-black text-white">
              Bereit für Runde 2: Doppelte Punkte!
            </h1>
            <p className="mt-3 text-[clamp(0.95rem,1.8vw,1.125rem)] text-slate-300">
              Auf dem zweiten Board zählen alle Felder das Doppelte.
            </p>
          </motion.div>
        ) : state.phase === 'BOARD' || !clue ? (
          <div
            style={{
              gridTemplateColumns: `repeat(${state.categories.length}, minmax(0, 1fr))`
            }}
            className="grid h-full min-h-0 w-full max-w-7xl gap-[clamp(0.4rem,1.2vw,0.875rem)]"
          >
            {state.categories.map((cat) => (
              <div
                key={cat.id}
                className="flex h-full min-h-0 flex-col gap-[clamp(0.35rem,1vh,0.75rem)]"
              >
                <div className="flex min-h-[clamp(2.5rem,7vh,4.5rem)] shrink-0 items-center justify-center rounded-xl border border-indigo-400/40 bg-gradient-to-b from-indigo-900/80 to-indigo-950/90 px-2 py-1.5 text-center shadow-lg sm:rounded-2xl sm:px-3 sm:py-2.5">
                  <span className="break-words text-[clamp(0.7rem,1.35vw,1.125rem)] font-black uppercase leading-tight tracking-wide text-indigo-100">
                    {cat.name}
                  </span>
                </div>

                {cat.tiles.map((t) => (
                  <div
                    key={t.id}
                    className={`flex min-h-0 flex-1 items-center justify-center rounded-xl border transition-all duration-300 sm:rounded-2xl ${
                      t.played
                        ? 'border-slate-800/40 bg-slate-900/25'
                        : state.isDoublePoints
                          ? 'border-amber-500/40 bg-gradient-to-br from-slate-900/95 to-amber-950/50 shadow-lg shadow-amber-950/30'
                          : 'border-indigo-500/40 bg-gradient-to-br from-slate-900/95 to-indigo-950/75 shadow-lg shadow-indigo-950/40'
                    }`}
                  >
                    {!t.played && (
                      <span className="text-[clamp(1rem,2.6vw,2.25rem)] font-black tracking-tight text-amber-300 drop-shadow">
                        {t.points}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <motion.div
            ref={cardRef}
            key={`${clue.categoryName}-${clue.points}-${clue.promptText}-${clue.promptMedia?.id ?? ''}-${clue.promptMedia2?.id ?? ''}`}
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.25 }}
            className={`flex max-h-full min-h-0 w-full flex-col items-center overflow-hidden rounded-3xl border border-indigo-400/40 bg-slate-900/90 text-center shadow-2xl ${
              isSplitLayout ? 'max-w-6xl' : 'max-w-5xl'
            } gap-[clamp(0.5rem,1.3vh,1.15rem)] px-[clamp(0.9rem,2.6vw,2.5rem)] py-[clamp(0.75rem,2vh,1.9rem)]`}
          >
            {/* Header: Category, Points, Timer & Turn/Buzzer Banner */}
            <div
              ref={headerRef}
              className="flex w-full shrink-0 flex-col items-center gap-[clamp(0.35rem,0.9vh,0.75rem)]"
            >
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                <span className="rounded-xl bg-indigo-500/20 px-3 py-1 text-[clamp(0.7rem,1.2vw,0.875rem)] font-extrabold uppercase tracking-widest text-indigo-300 sm:px-4">
                  {clue.categoryName}
                </span>
                {clue.stage === 'BUZZER_OPEN' || clue.stage === 'BUZZER_ATTEMPT' ? (
                  <span className="rounded-xl bg-amber-500/25 px-3 py-1 text-[clamp(0.7rem,1.2vw,0.875rem)] font-black text-amber-300 ring-1 ring-amber-400/50 sm:px-4">
                    Buzzer: {clue.buzzerPoints} Punkte (½ von {clue.points})
                  </span>
                ) : (
                  <span className="rounded-xl bg-amber-500/20 px-3 py-1 text-[clamp(0.7rem,1.2vw,0.875rem)] font-black text-amber-300 sm:px-4">
                    {clue.points} Punkte
                  </span>
                )}
                {state.timer && (
                  <span
                    className={`rounded-xl border px-3 py-1 font-mono text-[clamp(0.75rem,1.35vw,1rem)] font-black transition-all sm:px-4 ${
                      state.timer.remainingSeconds === 0
                        ? 'border-rose-500 bg-rose-600/30 text-rose-200 ring-2 ring-rose-500/60 animate-pulse shadow-lg shadow-rose-950/60'
                        : state.timer.remainingSeconds <= 5
                          ? 'border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse'
                          : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                    }`}
                  >
                    {state.timer.remainingSeconds === 0
                      ? '⏱ 0s • ZEIT ABGELAUFEN!'
                      : `⏱ ${state.timer.remainingSeconds}s`}
                  </span>
                )}
              </div>

              {/* Active Turn / Buzzer Stage Banner */}
              {(() => {
                const turnPlayer = state.players.find(
                  (p) => p.id === clue.turnPlayerId
                );
                const buzzerPlayer = state.players.find(
                  (p) => p.id === clue.activeBuzzerPlayerId
                );
                const isTimeUp = state.timer && state.timer.remainingSeconds === 0;

                if (clue.stage === 'TURN_ATTEMPT' && turnPlayer) {
                  return (
                    <div
                      className={`inline-flex items-center gap-2 rounded-2xl border px-[clamp(0.75rem,1.6vw,1.25rem)] py-[clamp(0.3rem,0.7vh,0.5rem)] text-[clamp(0.75rem,1.25vw,0.9rem)] font-extrabold shadow-lg transition-all ${
                        isTimeUp
                          ? 'border-rose-500/80 bg-rose-950/80 text-rose-200 ring-2 ring-rose-500/50 animate-pulse'
                          : 'border-indigo-400/50 bg-indigo-950/60 text-indigo-200'
                      }`}
                    >
                      <UserCheck className={`h-4 w-4 shrink-0 ${isTimeUp ? 'text-rose-400' : 'text-indigo-400'}`} />
                      <span>
                        Am Zug: <strong>{turnPlayer.avatar} {turnPlayer.name}</strong> ({clue.points} Pkt.)
                        {isTimeUp && (
                          <span className="ml-2 rounded-md bg-rose-500/30 px-2 py-0.5 text-[11px] font-black uppercase text-rose-200">
                            Zeit abgelaufen!
                          </span>
                        )}
                      </span>
                    </div>
                  );
                }

                if (clue.stage === 'BUZZER_OPEN') {
                  return (
                    <div className="inline-flex animate-pulse items-center gap-2 rounded-2xl border-2 border-amber-400 bg-amber-500/20 px-[clamp(0.85rem,1.8vw,1.5rem)] py-[clamp(0.35rem,0.8vh,0.6rem)] text-[clamp(0.8rem,1.4vw,1rem)] font-black uppercase tracking-wider text-amber-300 shadow-lg">
                      <Bell className="h-4 w-4 shrink-0 text-amber-300 sm:h-5 sm:w-5" />
                      <span>Buzzer frei für alle! ({clue.buzzerPoints} Punkte)</span>
                    </div>
                  );
                }

                if (clue.stage === 'BUZZER_ATTEMPT' && buzzerPlayer) {
                  return (
                    <div
                      className={`inline-flex items-center gap-2 rounded-2xl border-2 px-[clamp(0.85rem,1.8vw,1.5rem)] py-[clamp(0.35rem,0.8vh,0.6rem)] text-[clamp(0.8rem,1.4vw,1rem)] font-black shadow-lg transition-all ${
                        isTimeUp
                          ? 'border-rose-500 bg-rose-950/85 text-rose-200 ring-2 ring-rose-500/50 animate-pulse'
                          : 'border-amber-400 bg-amber-950/70 text-amber-200'
                      }`}
                    >
                      <Bell className={`h-4 w-4 shrink-0 sm:h-5 sm:w-5 ${isTimeUp ? 'text-rose-400' : 'text-amber-400'}`} />
                      <span>
                        Gebuzzert: <strong>{buzzerPlayer.avatar} {buzzerPlayer.name}</strong> ({clue.buzzerPoints} Pkt.)
                        {isTimeUp && (
                          <span className="ml-2 rounded-md bg-rose-500/30 px-2 py-0.5 text-[11px] font-black uppercase text-rose-200">
                            Zeit abgelaufen!
                          </span>
                        )}
                      </span>
                    </div>
                  );
                }

                return null;
              })()}
            </div>

            {/* Dynamic Body: 1-column centered, short-wide 2-col, or 2-column Question vs Answer split */}
            <div
              ref={bodyRef}
              className={
                isSplitLayout
                  ? 'grid min-h-0 w-full flex-[0_1_auto] grid-cols-2 items-stretch gap-[clamp(0.6rem,1.4vh,1.25rem)]'
                  : isShortWideQuestion
                    ? 'grid min-h-0 w-full flex-[0_1_auto] grid-cols-2 items-center gap-[clamp(0.75rem,2vw,1.5rem)]'
                    : 'flex min-h-0 w-full flex-[0_1_auto] flex-col items-center justify-center gap-[clamp(0.5rem,1.3vh,1.1rem)] overflow-y-auto'
              }
            >
              {/* Question Column (preserved in same position so media never unmounts on reveal) */}
              <div
                className={
                  isSplitLayout
                    ? 'flex min-h-0 w-full flex-col items-center justify-center gap-[clamp(0.4rem,1vh,0.75rem)] rounded-2xl border border-indigo-400/25 bg-slate-950/45 p-[clamp(0.65rem,1.5vh,1.25rem)]'
                    : isShortWideQuestion
                      ? 'contents'
                      : 'flex min-h-0 w-full flex-col items-center justify-center gap-[clamp(0.5rem,1.2vh,1rem)]'
                }
              >
                {(clue.promptText || isSplitLayout) && (
                  <div
                    ref={promptTextRef}
                    className={`w-full shrink-0 ${
                      isShortWideQuestion
                        ? 'max-h-[75cqh] overflow-y-auto px-1'
                        : promptVisuals.length > 0
                          ? 'max-h-[30cqh] overflow-y-auto px-1'
                          : ''
                    }`}
                  >
                    {isSplitLayout && (
                      <p className="mb-1 text-[clamp(0.65rem,1.1vw,0.75rem)] font-extrabold uppercase tracking-widest text-indigo-300/80">
                        Frage / Hinweis
                      </p>
                    )}
                    {clue.promptText ? (
                      <p className={`${promptFontClass} mx-auto max-w-4xl break-words font-extrabold leading-snug text-white`}>
                        {clue.promptText}
                      </p>
                    ) : (
                      <p className="text-sm font-semibold italic text-slate-400">
                        (Medien-Hinweis)
                      </p>
                    )}
                  </div>
                )}

                {hasPromptMedia && (
                  <div className="flex min-h-0 w-full flex-col items-center justify-center gap-2">
                    {promptVisuals.length > 0 && (
                      <div
                        className={
                          promptVisuals.length === 2
                            ? mediaLayout.promptVisualLayout === 'side-by-side'
                              ? 'grid w-full grid-cols-2 items-center gap-2.5'
                              : 'flex w-full flex-col items-center gap-2'
                            : 'flex w-full items-center justify-center'
                        }
                      >
                        {promptVisuals.map((asset) => (
                          <div
                            key={asset.id}
                            className="flex min-h-0 w-full items-center justify-center"
                          >
                            <StageMediaView
                              asset={asset}
                              isCrowdStage
                              incomingCommand={incomingCommand}
                              maxHeightPx={mediaLayout.promptVisualMaxH}
                              compact={stageSize.height < 520}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {promptAudios.length > 0 && (
                      <div
                        className={
                          promptAudios.length === 2
                            ? 'flex w-full flex-wrap items-center justify-center gap-2'
                            : 'flex w-full items-center justify-center'
                        }
                      >
                        {promptAudios.map((asset) => (
                          <StageMediaView
                            key={asset.id}
                            asset={asset}
                            isCrowdStage
                            incomingCommand={incomingCommand}
                            compact={stageSize.height < 520}
                            slimAudio={mediaLayout.promptAudioSlim}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Answer Panel */}
              {hasAnswerBox && (
                <motion.div
                  initial={isSplitLayout ? { scale: 0.96, opacity: 0 } : { y: 12, opacity: 0 }}
                  animate={{ scale: 1, y: 0, opacity: 1 }}
                  className={`flex min-h-0 w-full flex-col items-center justify-center gap-[clamp(0.4rem,1vh,0.75rem)] rounded-2xl border-2 border-emerald-400/70 bg-emerald-950/50 shadow-xl ${
                    isSplitLayout
                      ? 'p-[clamp(0.65rem,1.5vh,1.25rem)]'
                      : 'max-w-3xl px-[clamp(0.9rem,2.4vw,2rem)] py-[clamp(0.6rem,1.4vh,1.25rem)]'
                  }`}
                >
                  <div
                    ref={answerTextRef}
                    className={`w-full shrink-0 ${
                      hasAnswerMedia && clue.answerMedia?.mediaType !== 'audio'
                        ? 'max-h-[34cqh] overflow-y-auto px-1'
                        : ''
                    }`}
                  >
                    <p className="text-[clamp(0.65rem,1.1vw,0.75rem)] font-extrabold uppercase tracking-widest text-emerald-300">
                      Lösung
                    </p>
                    {clue.answerText && (
                      <p className={`mt-1 ${answerFontClass} break-words font-black leading-snug text-emerald-100`}>
                        {clue.answerText}
                      </p>
                    )}
                  </div>

                  {clue.answerMedia && (
                    <div className="flex min-h-0 w-full items-center justify-center">
                      <StageMediaView
                        asset={clue.answerMedia}
                        isCrowdStage
                        incomingCommand={incomingCommand}
                        maxHeightPx={mediaLayout.answerMediaMaxH}
                        compact={stageSize.height < 520}
                      />
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Bottom Live Scoreboard */}
      <div className="mx-auto flex w-full max-w-7xl shrink-0 flex-wrap items-center justify-center gap-[clamp(0.4rem,1vw,0.9rem)]">
        {state.players.map((p) => {
          const isChooser = state.chooserPlayerId === p.id && state.phase === 'BOARD';
          const isTurnResponder =
            state.phase === 'CLUE' &&
            state.activeClue?.stage === 'TURN_ATTEMPT' &&
            state.activeClue?.turnPlayerId === p.id;
          const isBuzzerResponder =
            state.phase === 'CLUE' &&
            state.activeClue?.stage === 'BUZZER_ATTEMPT' &&
            state.activeClue?.activeBuzzerPlayerId === p.id;
          const attemptedWrong =
            state.activeClue?.attemptedPlayerIds.includes(p.id) &&
            state.activeClue?.awardedPlayerId !== p.id;
          const solved = state.activeClue?.awardedPlayerId === p.id;

          return (
            <div
              key={p.id}
              style={{
                borderColor: solved
                  ? '#34d399'
                  : isBuzzerResponder
                    ? '#fbbf24'
                    : isTurnResponder
                      ? '#818cf8'
                      : attemptedWrong
                        ? '#f43f5e'
                        : isChooser
                          ? p.color
                          : 'rgba(51,65,85,0.8)'
              }}
              className={`flex min-w-0 items-center justify-between gap-2.5 rounded-2xl border-2 bg-slate-900/90 shadow-lg transition ${
                isCompactBoard
                  ? 'basis-[140px] flex-1 max-w-[230px] px-3 py-1.5 sm:px-4 sm:py-2'
                  : 'min-w-[clamp(8.5rem,14vw,12.5rem)] max-w-[250px] px-4 py-2 sm:px-5 sm:py-2.5'
              } ${
                solved
                  ? 'bg-emerald-950/40 scale-105'
                  : isBuzzerResponder
                    ? 'bg-amber-950/50 scale-105 ring-2 ring-amber-400/40'
                    : isTurnResponder
                      ? 'bg-indigo-950/50 scale-105 ring-2 ring-indigo-400/40'
                      : attemptedWrong
                        ? 'opacity-55'
                        : isChooser
                          ? 'ring-2 ring-white/20'
                          : ''
              }`}
            >
              <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                <span className="shrink-0 text-[clamp(1.1rem,1.8vw,1.5rem)]">{p.avatar}</span>
                <div className="min-w-0">
                  <p className="truncate text-[clamp(0.75rem,1.15vw,1rem)] font-extrabold text-white">
                    {p.name}
                  </p>
                  {isChooser && (
                    <p className="truncate text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                      Am Zug
                    </p>
                  )}
                  {isTurnResponder && (
                    <p className="truncate text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                      Antwortet (Volle Pkt.)
                    </p>
                  )}
                  {isBuzzerResponder && (
                    <p className="truncate text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Gebuzzert (½ Pkt.)
                    </p>
                  )}
                </div>
              </div>
              <span
                className={`shrink-0 text-[clamp(1.1rem,1.8vw,1.5rem)] font-black ${
                  p.score < 0 ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {p.score}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
