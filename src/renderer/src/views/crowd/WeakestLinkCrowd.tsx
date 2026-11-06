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

  const activeStat = activePlayer ? state.roundStats[activePlayer.id] : null;
  const activeAnswered = activeStat ? activeStat.correct + activeStat.wrong : 0;
  const targetPerPlayer = state.questionsPerRoundPerPlayer ?? 3;
  const activeQNum = Math.min(targetPerPlayer, activeAnswered + 1);

  return (
    <div className="flex h-full flex-col justify-between gap-6 p-7">
      {/* Top Round & Timer Banner */}
      <div className="flex items-center justify-between mx-auto w-full max-w-6xl">
        <span className="rounded-xl bg-rose-500/20 px-4 py-1.5 text-sm font-black uppercase tracking-widest text-rose-300">
          {state.phase === 'FINAL'
            ? 'Der Dümmste fliegt • 1-GEGEN-1 FINALE'
            : `Der Dümmste fliegt • Runde ${state.roundNumber}`}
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

              return (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="w-full max-w-5xl space-y-6 text-center"
                >
                  <div>
                    <span className="inline-block rounded-2xl bg-amber-500/20 px-6 py-1.5 text-xs font-black uppercase tracking-[0.25em] text-amber-300">
                      🏆 FINALE AUFLÖSUNG 🏆
                    </span>
                    <h1 className="mt-2 text-3xl font-black text-white lg:text-5xl">
                      Frage für Frage: Wer holt den Sieg?
                    </h1>
                  </div>

                  {/* Grand Winner Announcement when complete */}
                  {allRevealed && winner && (
                    <motion.div
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="mx-auto max-w-2xl rounded-3xl border-4 border-amber-400 bg-amber-950/70 p-6 shadow-2xl ring-4 ring-amber-400/30"
                    >
                      <div className="text-6xl">👑</div>
                      <h2 className="mt-2 text-4xl font-black text-white">
                        {winner.name} GEWINNT DAS MATCH!
                      </h2>
                      <p className="mt-1 text-base font-bold text-amber-300">
                        Der Sieger von &quot;Der Dümmste fliegt&quot;!
                      </p>
                    </motion.div>
                  )}

                  {/* Scoreboard */}
                  <div className="grid grid-cols-2 gap-6">
                    <div
                      style={{ borderColor: p1?.color ?? '#f43f5e' }}
                      className={`rounded-3xl border-2 p-5 shadow-xl transition ${
                        allRevealed && winner?.id === p1?.id
                          ? 'bg-amber-950/40 ring-4 ring-amber-400/40'
                          : 'bg-slate-900/90'
                      }`}
                    >
                      <div className="text-5xl">{p1?.avatar ?? '👤'}</div>
                      <h3 className="mt-2 text-2xl font-black text-white">{p1?.name}</h3>
                      <div className="mt-2 text-4xl font-black text-emerald-400">
                        {fn.player1Score}{' '}
                        <span className="text-lg font-bold text-slate-400">
                          / {fn.revealedQuestions.length}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{ borderColor: p2?.color ?? '#3b82f6' }}
                      className={`rounded-3xl border-2 p-5 shadow-xl transition ${
                        allRevealed && winner?.id === p2?.id
                          ? 'bg-amber-950/40 ring-4 ring-amber-400/40'
                          : 'bg-slate-900/90'
                      }`}
                    >
                      <div className="text-5xl">{p2?.avatar ?? '👤'}</div>
                      <h3 className="mt-2 text-2xl font-black text-white">{p2?.name}</h3>
                      <div className="mt-2 text-4xl font-black text-emerald-400">
                        {fn.player2Score}{' '}
                        <span className="text-lg font-bold text-slate-400">
                          / {fn.revealedQuestions.length}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* List of revealed questions */}
                  <div className="space-y-3 text-left">
                    {fn.revealedQuestions.map((q, idx) => (
                      <motion.div
                        key={q.id}
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        className="rounded-2xl border border-slate-700 bg-slate-900/95 p-5 shadow-lg space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-bold text-slate-300">
                            Frage {idx + 1}
                          </span>
                          {q.category && (
                            <span className="text-xs font-bold text-indigo-300">
                              {q.category}
                            </span>
                          )}
                        </div>

                        <p className="text-xl font-black text-white">
                          {q.promptText}
                        </p>

                        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2 text-sm font-bold text-emerald-300">
                          💡 Richtige Antwort: <span className="font-black text-white">{q.answerText}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-1">
                          <div
                            className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-bold ${
                              q.player1Correct
                                ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                                : 'bg-rose-950/60 text-rose-300 border border-rose-500/40'
                            }`}
                          >
                            <span>{p1?.name}</span>
                            <span className="font-black">{q.player1Correct ? '✓ Richtig' : '✗ Falsch'}</span>
                          </div>

                          <div
                            className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-bold ${
                              q.player2Correct
                                ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                                : 'bg-rose-950/60 text-rose-300 border border-rose-500/40'
                            }`}
                          >
                            <span>{p2?.name}</span>
                            <span className="font-black">{q.player2Correct ? '✓ Richtig' : '✗ Falsch'}</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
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
      )}
    </div>
  );
};

