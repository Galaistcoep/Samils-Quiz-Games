import React from 'react';
import { motion } from 'motion/react';
import type {
  CrowdMediaCommand,
  PublicWeakestLinkState
} from '@shared/game-state';
import { StageMediaView } from '../../components/media/StageMediaView';

interface Props {
  state: PublicWeakestLinkState;
  incomingCommand: CrowdMediaCommand | null;
}

export const WeakestLinkCrowd: React.FC<Props> = ({ state, incomingCommand }) => {
  const activePlayer = state.players.find((p) => p.id === state.activePlayerId);
  const victim = state.players.find((p) => p.id === state.lastLifeLostPlayerId);

  return (
    <div className="flex h-full flex-col justify-between gap-6 p-7">
      {/* Top Round & Timer Banner */}
      <div className="flex items-center justify-between mx-auto w-full max-w-6xl">
        <span className="rounded-xl bg-rose-500/20 px-4 py-1.5 text-sm font-black uppercase tracking-widest text-rose-300">
          Der Dümmste fliegt • Runde {state.roundNumber}
        </span>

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
      <div className="flex flex-1 items-center justify-center">
        {state.phase === 'VOTING' ? (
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
                      <h3 className="text-2xl font-black text-white">{p.name}</h3>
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
                  Frage an {activePlayer.name}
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
                  <span className="text-base font-extrabold text-white">
                    {p.name}
                  </span>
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
    </div>
  );
};

