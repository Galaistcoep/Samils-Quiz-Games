import React from 'react';
import { motion } from 'motion/react';
import { Crown, Trophy } from 'lucide-react';
import type { PublicGameState } from '@shared/game-state';

interface Props {
  state: PublicGameState;
}

export const PodiumCrowd: React.FC<Props> = ({ state }) => {
  const sorted = [...state.players].sort((a, b) => {
    if (state.mode === 'weakest_link') {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.lives !== a.lives) return b.lives - a.lives;
    }
    return b.score - a.score;
  });

  const winner = sorted[0];

  return (
    <div className="flex h-full flex-col items-center justify-center p-10 text-center">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="mb-8 space-y-2"
      >
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-500/20 text-amber-300 ring-2 ring-amber-400/50">
          <Trophy className="h-11 w-11" />
        </div>
        <p className="text-sm font-extrabold uppercase tracking-[0.25em] text-amber-400">
          Endergebnis • {state.quizTitle}
        </p>
        {winner && (
          <h1 className="text-5xl font-black text-white">
            🎉 {winner.avatar} {winner.name} gewinnt!
          </h1>
        )}
      </motion.div>

      <div className="w-full max-w-3xl space-y-3">
        {sorted.map((p, idx) => (
          <motion.div
            key={p.id}
            initial={{ y: 25, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: idx * 0.1 }}
            className={`flex items-center justify-between rounded-2xl border px-7 py-4 ${
              idx === 0
                ? 'border-amber-400/70 bg-gradient-to-r from-amber-500/25 via-amber-500/10 to-slate-900/90 shadow-xl shadow-amber-500/10'
                : 'border-slate-800 bg-slate-900/80'
            }`}
          >
            <div className="flex items-center gap-4">
              <span
                className={`w-10 text-left text-2xl font-black ${
                  idx === 0
                    ? 'text-amber-300'
                    : idx === 1
                      ? 'text-slate-300'
                      : idx === 2
                        ? 'text-amber-600'
                        : 'text-slate-500'
                }`}
              >
                #{idx + 1}
              </span>
              <span className="text-3xl">{p.avatar}</span>
              <span className="text-2xl font-extrabold text-white">{p.name}</span>
              {idx === 0 && <Crown className="h-6 w-6 text-amber-400" />}
            </div>

            <div className="text-right">
              {state.mode === 'weakest_link' ? (
                <span className="text-xl font-black text-rose-300">
                  {p.eliminated ? '💀 Ausgeschieden' : `${'❤️'.repeat(p.lives)}`}
                </span>
              ) : (
                <span className="text-2xl font-black text-amber-300">
                  {p.score} Pkt.
                </span>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

