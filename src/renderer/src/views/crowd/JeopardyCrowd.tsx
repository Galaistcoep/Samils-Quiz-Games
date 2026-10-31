import React from 'react';
import { motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import type { CrowdMediaCommand, PublicJeopardyState } from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';

interface Props {
  state: PublicJeopardyState;
  incomingCommand: CrowdMediaCommand | null;
}

export const JeopardyCrowd: React.FC<Props> = ({ state, incomingCommand }) => {
  return (
    <div className="flex h-full flex-col justify-between gap-6 p-7">
      {/* Main Board or Active Clue */}
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        {state.phase === 'BOARD' || !state.activeClue ? (
          <div
            style={{
              gridTemplateColumns: `repeat(${state.categories.length}, minmax(0, 1fr))`
            }}
            className="grid h-full w-full max-w-7xl gap-3.5"
          >
            {state.categories.map((cat) => (
              <div key={cat.id} className="flex flex-col gap-3">
                <div className="flex min-h-[72px] items-center justify-center rounded-2xl border border-indigo-400/40 bg-gradient-to-b from-indigo-900/80 to-indigo-950/90 px-3 py-3 text-center shadow-lg">
                  <span className="text-base font-black uppercase tracking-wide text-indigo-100 lg:text-lg">
                    {cat.name}
                  </span>
                </div>

                {cat.tiles.map((t) => (
                  <div
                    key={t.id}
                    className={`flex flex-1 items-center justify-center rounded-2xl border transition-all duration-300 ${
                      t.played
                        ? 'border-slate-800/40 bg-slate-900/25'
                        : 'border-indigo-500/40 bg-gradient-to-br from-slate-900/95 to-indigo-950/75 shadow-lg shadow-indigo-950/40'
                    }`}
                  >
                    {!t.played && (
                      <span className="text-3xl font-black tracking-tight text-amber-300 drop-shadow lg:text-4xl">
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
            key={`${state.activeClue.categoryName}-${state.activeClue.points}`}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.28 }}
            className="flex w-full max-w-5xl flex-col items-center justify-center gap-6 rounded-3xl border border-indigo-400/40 bg-slate-900/90 px-10 py-9 text-center shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-center gap-3">
              <span className="rounded-xl bg-indigo-500/20 px-4 py-1.5 text-sm font-extrabold uppercase tracking-widest text-indigo-300">
                {state.activeClue.categoryName}
              </span>
              <span className="rounded-xl bg-amber-500/20 px-4 py-1.5 text-sm font-black text-amber-300">
                {state.activeClue.points} Punkte
              </span>
              {state.activeClue.bonusRevealed && (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-1.5 text-sm font-black text-slate-950 shadow-lg">
                  <Sparkles className="h-4 w-4" />
                  BONUS-FELD!
                </span>
              )}
              {state.timer && (
                <span
                  className={`rounded-xl border px-4 py-1.5 font-mono text-base font-black ${
                    state.timer.remainingSeconds <= 5
                      ? 'border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse'
                      : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  }`}
                >
                  ⏱ {state.timer.remainingSeconds}s
                </span>
              )}
            </div>

            {state.activeClue.promptText && (
              <p className="max-w-4xl text-3xl font-extrabold leading-snug text-white lg:text-4xl">
                {state.activeClue.promptText}
              </p>
            )}

            {state.activeClue.promptMedia && (
              <StageMediaView
                asset={state.activeClue.promptMedia}
                isCrowdStage
                incomingCommand={incomingCommand}
                maxHeightClass="max-h-[38vh]"
              />
            )}

            {state.activeClue.answerRevealed && state.activeClue.answerText && (
              <motion.div
                initial={{ y: 16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="w-full max-w-3xl rounded-2xl border-2 border-emerald-400/70 bg-emerald-950/50 px-8 py-5 shadow-xl"
              >
                <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-300">
                  Lösung
                </p>
                <p className="mt-1 text-3xl font-black text-emerald-100">
                  {state.activeClue.answerText}
                </p>
                {state.activeClue.answerMedia && (
                  <div className="mt-3">
                    <StageMediaView
                      asset={state.activeClue.answerMedia}
                      isCrowdStage
                      incomingCommand={incomingCommand}
                      maxHeightClass="max-h-[24vh]"
                    />
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>
        )}
      </div>

      {/* Bottom Live Scoreboard */}
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-center gap-4">
        {state.players.map((p) => {
          const isChooser = state.chooserPlayerId === p.id && state.phase === 'BOARD';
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
                  : attemptedWrong
                    ? '#f43f5e'
                    : isChooser
                      ? p.color
                      : 'rgba(51,65,85,0.8)'
              }}
              className={`flex min-w-[200px] items-center justify-between gap-4 rounded-2xl border-2 bg-slate-900/90 px-5 py-3 shadow-lg transition ${
                solved
                  ? 'bg-emerald-950/40 scale-105'
                  : attemptedWrong
                    ? 'opacity-55'
                    : isChooser
                      ? 'ring-2 ring-white/20'
                      : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">{p.avatar}</span>
                <div>
                  <p className="text-base font-extrabold text-white">{p.name}</p>
                  {isChooser && (
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                      Wählt aus
                    </p>
                  )}
                </div>
              </div>
              <span
                className={`text-2xl font-black ${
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

