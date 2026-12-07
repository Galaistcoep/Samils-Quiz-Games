import React, { useEffect, useState } from 'react';
import {
  LogOut,
  Maximize2,
  Minimize2,
  Monitor,
  MonitorOff,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Undo2,
  Volume2,
  VolumeX
} from 'lucide-react';
import { GAME_MODE_LABELS } from '@shared/schema';
import { useSessionStore } from '../../store/use-session-store';
import { JeopardyModerator } from './JeopardyModerator';
import { ScaleModerator } from './ScaleModerator';
import { Top100Moderator } from './Top100Moderator';
import { WeakestLinkModerator } from './WeakestLinkModerator';

interface ModeratorShellProps {
  onExitToLibrary: () => void;
}

export const ModeratorShell: React.FC<ModeratorShellProps> = ({
  onExitToLibrary
}) => {
  const session = useSessionStore((s) => s.session);
  const undoStack = useSessionStore((s) => s.undoStack);
  const crowdStatus = useSessionStore((s) => s.crowdStatus);
  const sfxMuted = useSessionStore((s) => s.sfxMuted);

  const setCrowdStatus = useSessionStore((s) => s.setCrowdStatus);
  const setSfxMuted = useSessionStore((s) => s.setSfxMuted);
  const adjustPlayerScore = useSessionStore((s) => s.adjustPlayerScore);
  const adjustPlayerLives = useSessionStore((s) => s.adjustPlayerLives);
  const tickTimerSecond = useSessionStore((s) => s.tickTimerSecond);
  const finishSessionNow = useSessionStore((s) => s.finishSessionNow);
  const undoLastAction = useSessionStore((s) => s.undoLastAction);
  const clearSession = useSessionStore((s) => s.clearSession);
  const triggerSfx = useSessionStore((s) => s.triggerSfx);
  const sendMediaCommand = useSessionStore((s) => s.sendMediaCommand);

  const [matchSaved, setMatchSaved] = useState(false);

  useEffect(() => {
    void window.quizApi.getCrowdStatus().then(setCrowdStatus);
    const unsub = window.quizApi.onCrowdStatusChanged(setCrowdStatus);
    return unsub;
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      tickTimerSecond();
    }, 1000);
    return () => clearInterval(id);
  }, [tickTimerSecond]);

  useEffect(() => {
    if (session?.phase === 'FINISHED' && !matchSaved) {
      setMatchSaved(true);
      void window.quizApi.recordMatch({
        quizId: session.quizId,
        quizTitle: session.quizTitle,
        gameMode: session.mode,
        players: session.players
      });
    }
  }, [session?.phase, matchSaved]);

  if (!session) return null;

  const handleToggleCrowdWindow = async (): Promise<void> => {
    if (crowdStatus.isOpen) {
      const st = await window.quizApi.closeCrowdWindow();
      setCrowdStatus(st);
    } else {
      const st = await window.quizApi.openCrowdWindow();
      setCrowdStatus(st);
      // Re-push current state immediately
      useSessionStore.getState().updateSession((s) => s, { recordUndo: false });
    }
  };

  const handleToggleFullscreen = async (): Promise<void> => {
    const st = await window.quizApi.setCrowdFullscreen(!crowdStatus.isFullscreen);
    setCrowdStatus(st);
  };

  const handleQuit = (): void => {
    if (
      session.phase !== 'FINISHED' &&
      !window.confirm(' Laufendes Spiel wirklich beenden und zur Bibliothek zurückkehren?')
    ) {
      return;
    }
    clearSession();
    onExitToLibrary();
  };

  const scoreStep =
    session.mode === 'jeopardy'
      ? session.data.boards[session.boardIndex]?.isDoublePoints
        ? 200
        : 100
      : 1;

  return (
    <div className="flex h-full flex-col bg-slate-950">
      {/* Top Studio Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            onClick={handleQuit}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-rose-600/20 hover:border-rose-500/40 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Beenden
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                MODERATOR • {GAME_MODE_LABELS[session.mode]}
              </span>
            </div>
            <h1 className="line-clamp-1 text-sm font-bold text-white">
              {session.quizTitle}
            </h1>
          </div>
        </div>

        {/* Center: Crowd Window & Media Remote */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void handleToggleCrowdWindow()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              crowdStatus.isOpen
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {crowdStatus.isOpen ? (
              <>
                <Monitor className="h-3.5 w-3.5 text-emerald-400" />
                Publikums-Fenster aktiv
              </>
            ) : (
              <>
                <MonitorOff className="h-3.5 w-3.5 text-slate-400" />
                Publikums-Fenster öffnen
              </>
            )}
          </button>

          {crowdStatus.isOpen && (
            <button
              onClick={() => void handleToggleFullscreen()}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              title="Publikums-Fenster Vollbild umschalten"
            >
              {crowdStatus.isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              Vollbild
            </button>
          )}

          {/* Remote Media Controls */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/80 px-2 py-1">
            <span className="px-1 text-[10px] font-bold uppercase text-slate-500">
              Medien:
            </span>
            <button
              onClick={() => sendMediaCommand('media-play')}
              className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-emerald-300"
              title="Video/Audio im Publikum abspielen"
            >
              <Play className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => sendMediaCommand('media-pause')}
              className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-amber-300"
              title="Video/Audio pausieren"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => sendMediaCommand('media-restart')}
              className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-sky-300"
              title="Video/Audio von vorne starten"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Soundboard */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/80 px-2 py-1">
            <button
              onClick={() => setSfxMuted(!sfxMuted)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Soundeffekte stummschalten"
            >
              {sfxMuted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-indigo-400" />
              )}
            </button>
            <button
              onClick={() => triggerSfx('correct')}
              className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/15"
            >
              ✓ Ding
            </button>
            <button
              onClick={() => triggerSfx('buzzer')}
              className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/15"
            >
              ✗ Buzzer
            </button>
            <button
              onClick={() => triggerSfx('fanfare')}
              className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/15"
            >
              🎺 Fanfare
            </button>
          </div>
        </div>

        {/* Right: Undo & Finish */}
        <div className="flex items-center gap-2">
          <button
            onClick={undoLastAction}
            disabled={undoStack.length === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-35"
            title="Letzte Aktion rückgängig machen"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Rückgängig
          </button>

          {session.phase !== 'FINISHED' && (
            <button
              onClick={finishSessionNow}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 ring-1 ring-amber-500/40 hover:bg-amber-500/30"
            >
              <Trophy className="h-3.5 w-3.5" />
              Siegerehrung
            </button>
          )}
        </div>
      </header>

      {/* Main Active Mode Moderator Deck */}
      <main className="flex-1 overflow-y-auto p-5">
        {session.phase === 'FINISHED' ? (
          <div className="mx-auto mt-10 max-w-2xl rounded-3xl border border-amber-500/30 bg-slate-900/80 p-8 text-center shadow-2xl">
            <Trophy className="mx-auto mb-3 h-14 w-14 text-amber-400" />
            <h2 className="text-2xl font-extrabold text-white">
              Siegerehrung läuft im Publikums-Fenster!
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Das Ergebnis wurde automatisch in deinem lokalen Spielverlauf gespeichert.
            </p>

            <div className="mt-6 space-y-2 text-left">
              {[...session.players]
                .sort((a, b) =>
                  session.mode === 'weakest_link'
                    ? Number(a.eliminated) - Number(b.eliminated) ||
                      b.lives - a.lives ||
                      b.score - a.score
                    : b.score - a.score
                )
                .map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-sm font-black text-amber-400">
                        #{idx + 1}
                      </span>
                      <span className="text-xl">{p.avatar}</span>
                      <span className="font-bold text-white">{p.name}</span>
                    </div>
                    <span className="text-sm font-bold text-indigo-300">
                      {session.mode === 'weakest_link'
                        ? `${p.lives} ❤️ (${p.score} richtig)`
                        : `${p.score} Punkte`}
                    </span>
                  </div>
                ))}
            </div>

            <div className="mt-7 flex justify-center gap-3">
              <button
                onClick={undoLastAction}
                disabled={undoStack.length === 0}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Zurück ins Spiel (Rückgängig)
              </button>
              <button
                onClick={() => {
                  clearSession();
                  onExitToLibrary();
                }}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-500"
              >
                Zurück zur Quiz-Bibliothek
              </button>
            </div>
          </div>
        ) : (
          <>
            {session.mode === 'jeopardy' && <JeopardyModerator session={session} />}
            {session.mode === 'scale' && <ScaleModerator session={session} />}
            {session.mode === 'top_100' && <Top100Moderator session={session} />}
            {session.mode === 'weakest_link' && (
              <WeakestLinkModerator session={session} />
            )}
          </>
        )}
      </main>

      {/* Bottom Persistent Player Override Bar */}
      <footer className="border-t border-slate-800 bg-slate-900/90 px-5 py-2.5">
        <div className="flex items-center gap-3 overflow-x-auto">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Manuelle Korrektur:
          </span>
          {session.players.map((p) => (
            <div
              key={p.id}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-1.5 ${
                p.eliminated
                  ? 'border-slate-800 bg-slate-950/40 opacity-50'
                  : 'border-slate-700/80 bg-slate-950/90'
              }`}
            >
              <span>{p.avatar}</span>
              <span className="text-xs font-bold text-white">{p.name}</span>

              {(session.mode === 'weakest_link' || session.mode === 'scale') && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => adjustPlayerLives(p.id, -1)}
                    title="Leben abziehen"
                    className="h-6 w-6 rounded bg-slate-800 text-xs font-bold text-rose-300 hover:bg-slate-700"
                  >
                    -
                  </button>
                  <span className="min-w-[38px] text-center text-xs font-bold text-rose-400">
                    {p.lives} ❤️
                  </span>
                  <button
                    onClick={() => adjustPlayerLives(p.id, 1)}
                    title="Leben zurückgeben / hinzufügen"
                    className="h-6 w-6 rounded bg-slate-800 text-xs font-bold text-emerald-300 hover:bg-slate-700"
                  >
                    +
                  </button>
                </div>
              )}

              {session.mode !== 'weakest_link' && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => adjustPlayerScore(p.id, -scoreStep)}
                    className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-rose-300 hover:bg-slate-700"
                  >
                    -{scoreStep}
                  </button>
                  <span className="min-w-[44px] text-center text-xs font-extrabold text-amber-300">
                    {p.score} Pkt.
                  </span>
                  <button
                    onClick={() => adjustPlayerScore(p.id, scoreStep)}
                    className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300 hover:bg-slate-700"
                  >
                    +{scoreStep}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
};

