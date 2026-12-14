import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Heart,
  ListOrdered,
  Monitor,
  Play,
  Plus,
  Users
} from 'lucide-react';
import type { DisplayInfo } from '@shared/game-state';
import {
  GAME_MODE_LABELS,
  type QuizDocument,
  type SavedPlayer
} from '@shared/schema';
import { calculateMinQuestionsNeeded } from '../engine/weakest-link-engine';
import { useSessionStore } from '../store/use-session-store';

interface LobbyViewProps {
  quiz: QuizDocument;
  onBack: () => void;
  onMatchStarted: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  quiz,
  onBack,
  onMatchStarted
}) => {
  const startSession = useSessionStore((s) => s.startSession);
  const setCrowdStatus = useSessionStore((s) => s.setCrowdStatus);

  const [savedPlayers, setSavedPlayers] = useState<SavedPlayer[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quickName, setQuickName] = useState('');

  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [targetDisplayId, setTargetDisplayId] = useState<number | null>(null);
  const [autoOpenCrowd, setAutoOpenCrowd] = useState(true);
  const [crowdFullscreen, setCrowdFullscreen] = useState(false);

  const [startingLives, setStartingLives] = useState<number>(
    quiz.config.mode === 'weakest_link'
      ? quiz.config.settings.defaultLives
      : quiz.config.mode === 'scale'
        ? (quiz.config.settings?.defaultLives ?? 3)
        : 3
  );

  const [scaleTimerSeconds, setScaleTimerSeconds] = useState<number | null>(
    quiz.config.mode === 'scale'
      ? (quiz.config.settings?.turnTimerSeconds ?? 30)
      : null
  );

  const [scaleRandomizeCrowdOrder, setScaleRandomizeCrowdOrder] = useState<boolean>(
    quiz.config.mode === 'scale'
      ? (quiz.config.settings?.randomizeCrowdOrder ?? true)
      : true
  );

  const [weakestLinkQuestionsPerPlayer, setWeakestLinkQuestionsPerPlayer] =
    useState<number>(
      quiz.config.mode === 'weakest_link'
        ? (quiz.config.settings?.questionsPerRoundPerPlayer ?? 3)
        : 3
    );

  const [top100GuessesPerPlayer, setTop100GuessesPerPlayer] = useState<number>(
    quiz.config.mode === 'top_100'
      ? (quiz.config.settings?.guessesPerPlayer ?? 10)
      : 10
  );

  useEffect(() => {
    void (async () => {
      const [pList, dList, status] = await Promise.all([
        window.quizApi.listPlayers(),
        window.quizApi.listDisplays(),
        window.quizApi.getCrowdStatus()
      ]);
      setSavedPlayers(pList);
      setSelectedIds(pList.slice(0, 4).map((p) => p.id));
      setDisplays(dList);
      setCrowdStatus(status);

      const secondary = dList.find((d) => !d.isPrimary);
      if (secondary) {
        setTargetDisplayId(secondary.id);
        setCrowdFullscreen(true);
      } else if (dList[0]) {
        setTargetDisplayId(dList[0].id);
      }
    })();
  }, []);

  const toggleSelect = (id: string): void => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const moveOrder = (idx: number, dir: -1 | 1): void => {
    const target = idx + dir;
    if (target < 0 || target >= selectedIds.length) return;
    const copy = [...selectedIds];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSelectedIds(copy);
  };

  const handleQuickAddPlayer = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!quickName.trim()) return;
    const avatars = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🦉'];
    const colors = ['#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#fb7185'];
    const created = await window.quizApi.savePlayer({
      name: quickName.trim(),
      avatar: avatars[savedPlayers.length % avatars.length],
      color: colors[savedPlayers.length % colors.length]
    });
    setSavedPlayers((prev) => [...prev, created]);
    setSelectedIds((prev) => [...prev, created.id]);
    setQuickName('');
  };

  const orderedSelectedPlayers = selectedIds
    .map((id) => savedPlayers.find((p) => p.id === id))
    .filter((p): p is SavedPlayer => Boolean(p));

  const minPlayers = quiz.config.mode === 'weakest_link' ? 2 : 1;
  const canStart = orderedSelectedPlayers.length >= minPlayers;

  const handleLaunch = async (): Promise<void> => {
    if (!canStart) return;

    if (autoOpenCrowd) {
      const st = await window.quizApi.openCrowdWindow({
        displayId: targetDisplayId,
        fullscreen: crowdFullscreen
      });
      setCrowdStatus(st);
    }

    startSession(
      quiz,
      orderedSelectedPlayers.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        avatar: p.avatar
      })),
      {
        startingLives,
        timerSeconds:
          quiz.config.mode === 'scale'
            ? (scaleTimerSeconds ?? undefined)
            : undefined,
        randomizeCrowdOrder:
          quiz.config.mode === 'scale' ? scaleRandomizeCrowdOrder : undefined,
        questionsPerRoundPerPlayer:
          quiz.config.mode === 'weakest_link'
            ? weakestLinkQuestionsPerPlayer
            : undefined,
        guessesPerPlayer:
          quiz.config.mode === 'top_100' ? top100GuessesPerPlayer : undefined
      }
    );

    onMatchStarted();
  };

  return (
    <div className="flex h-full flex-col bg-slate-950">
      <header className="flex items-center justify-between border-b border-slate-800/90 bg-slate-900/70 px-6 py-4">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </button>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Spiel-Lobby • {GAME_MODE_LABELS[quiz.gameMode]}
            </span>
            <h1 className="text-xl font-bold text-white">{quiz.title}</h1>
          </div>
        </div>

        <button
          onClick={() => void handleLaunch()}
          disabled={!canStart}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play className="h-4 w-4 fill-current" />
          Quizshow jetzt starten
        </button>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
        {!quiz.isComplete && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/35 px-4 py-3 text-xs text-amber-100 lg:col-span-12">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-bold text-amber-200">
                Unvollständiges Quiz (Entwurf) — {quiz.missingFieldsCount} Feld
                {quiz.missingFieldsCount === 1 ? '' : 'er'} fehlen noch
              </p>
              <p className="mt-0.5 text-amber-200/80">
                {quiz.missingFieldIssues.length > 0
                  ? `${quiz.missingFieldIssues.join(' • ')}. `
                  : ''}
                Du kannst das Spiel trotzdem zum Testen starten.
              </p>
            </div>
          </div>
        )}

        {/* Player Selection */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-400" />
                <h2 className="text-base font-bold text-white">
                  1. Mitspieler auswählen ({orderedSelectedPlayers.length} gewählt)
                </h2>
              </div>
              {quiz.config.mode === 'weakest_link' && (
                <span className="text-xs text-amber-300">Mind. 2 Spieler erforderlich</span>
              )}
            </div>

            <form onSubmit={(e) => void handleQuickAddPlayer(e)} className="mb-4 flex gap-2">
              <input
                type="text"
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="Neuen Spieler schnell hinzufügen…"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!quickName.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Anlegen
              </button>
            </form>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {savedPlayers.map((p) => {
                const isSelected = selectedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleSelect(p.id)}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        style={{ backgroundColor: `${p.color}25`, borderColor: p.color }}
                        className="flex h-8 w-8 items-center justify-center rounded-full border text-base"
                      >
                        {p.avatar}
                      </span>
                      <span className="text-sm font-semibold">{p.name}</span>
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-indigo-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          {orderedSelectedPlayers.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-200">
                Sitz- / Zugreihenfolge festlegen
              </h3>
              <div className="space-y-1.5">
                {orderedSelectedPlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800/90 bg-slate-950/70 px-3.5 py-2"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-5 text-xs font-bold text-slate-500">
                        #{idx + 1}
                      </span>
                      <span>{p.avatar}</span>
                      <span className="text-sm font-medium text-slate-100">
                        {p.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveOrder(idx, -1)}
                        disabled={idx === 0}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOrder(idx, 1)}
                        disabled={idx === orderedSelectedPlayers.length - 1}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Display & Mode Options */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Monitor className="h-5 w-5 text-sky-400" />
              <h2 className="text-base font-bold text-white">
                2. Publikums-Fenster (Zweiter Bildschirm)
              </h2>
            </div>

            <p className="text-xs leading-relaxed text-slate-400">
              Das Publikums-Fenster zeigt das Spiel ohne Lösungen für die Mitspieler auf
              einem Fernseher, Beamer oder im Discord-Stream, während du im
              Moderator-Fenster alle Antworten und Steuerungen siehst.
            </p>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <span className="text-sm font-medium text-slate-200">
                Publikums-Fenster beim Start öffnen
              </span>
              <input
                type="checkbox"
                checked={autoOpenCrowd}
                onChange={(e) => setAutoOpenCrowd(e.target.checked)}
                className="h-4 w-4 accent-indigo-500"
              />
            </label>

            {autoOpenCrowd && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-400">
                    Ziel-Bildschirm auswählen
                  </label>
                  <select
                    value={targetDisplayId ?? ''}
                    onChange={(e) =>
                      setTargetDisplayId(
                        e.target.value ? Number(e.target.value) : null
                      )
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {displays.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
                  <span className="text-sm font-medium text-slate-200">
                    Direkt im Vollbildmodus starten
                  </span>
                  <input
                    type="checkbox"
                    checked={crowdFullscreen}
                    onChange={(e) => setCrowdFullscreen(e.target.checked)}
                    className="h-4 w-4 accent-indigo-500"
                  />
                </label>
              </>
            )}
          </div>

          {(quiz.config.mode === 'weakest_link' ||
            quiz.config.mode === 'scale') && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Heart className="h-5 w-5 text-rose-400" />
                <h2 className="text-base font-bold text-white">
                  3. Modus-Optionen (
                  {quiz.config.mode === 'scale'
                    ? 'Leben pro Skala-Runde'
                    : 'Der Dümmste fliegt'}
                  )
                </h2>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-300">
                  {quiz.config.mode === 'scale'
                    ? 'Leben pro Spieler je Skala'
                    : 'Startleben pro Spieler'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStartingLives((v) => Math.max(1, v - 1))}
                    className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                  >
                    -
                  </button>
                  <span className="w-10 text-center text-base font-bold text-rose-400">
                    {startingLives} ❤️
                  </span>
                  <button
                    type="button"
                    onClick={() => setStartingLives((v) => Math.min(10, v + 1))}
                    className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                  >
                    +
                  </button>
                </div>
              </div>

              {quiz.config.mode === 'scale' && (
                <>
                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
                    <div>
                      <span className="block text-sm text-slate-300">
                        Zug-Timer (Moderator-Start)
                      </span>
                      <span className="text-xs text-slate-500">
                        Mod startet bei Bedarf manuell
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setScaleTimerSeconds((v) =>
                            v === null ? 30 : Math.max(10, v - 5)
                          )
                        }
                        className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                      >
                        -
                      </button>
                      <span className="w-14 text-center text-sm font-bold text-amber-400">
                        {scaleTimerSeconds ? `${scaleTimerSeconds}s` : 'Aus'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setScaleTimerSeconds((v) =>
                            v === null ? 30 : Math.min(180, v + 5)
                          )
                        }
                        className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between border-t border-slate-800/80 pt-3">
                    <div>
                      <span className="block text-sm text-slate-300">
                        Optionen im Publikum mischen
                      </span>
                      <span className="text-xs text-slate-500">
                        Zufällige Reihenfolge statt Erstell-Reihenfolge
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={scaleRandomizeCrowdOrder}
                      onChange={(e) => setScaleRandomizeCrowdOrder(e.target.checked)}
                      className="h-4 w-4 accent-sky-500"
                    />
                  </label>
                </>
              )}

              {quiz.config.mode === 'weakest_link' && (
                <>
                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
                    <div>
                      <span className="block text-sm text-slate-300">
                        Fragen pro Runde/pro Person
                      </span>
                      <span className="text-xs text-slate-500">
                        Danach beginnt automatisch die Abstimmung
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setWeakestLinkQuestionsPerPlayer((v) =>
                            Math.max(1, v - 1)
                          )
                        }
                        className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                      >
                        -
                      </button>
                      <span className="w-14 text-center text-sm font-bold text-rose-300">
                        {weakestLinkQuestionsPerPlayer}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setWeakestLinkQuestionsPerPlayer((v) =>
                            Math.min(20, v + 1)
                          )
                        }
                        className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  {(() => {
                    const playerCountForCalc = Math.max(
                      2,
                      orderedSelectedPlayers.length
                    );
                    const req = calculateMinQuestionsNeeded(
                      playerCountForCalc,
                      startingLives,
                      weakestLinkQuestionsPerPlayer
                    );
                    const available = quiz.config.questions.length;
                    const enough = available >= req.minQuestionsNeeded;
                    return (
                      <div
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                          enough
                            ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-300'
                            : 'border-amber-500/30 bg-amber-950/20 text-amber-300'
                        }`}
                      >
                        <span>
                          Benötigt ({playerCountForCalc} Sp., längster Verlauf):{' '}
                          <strong>min. {req.minQuestionsNeeded} Fragen</strong>
                        </span>
                        <span className="font-bold">
                          Pool: {available}/{req.minQuestionsNeeded}
                        </span>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          )}

          {quiz.config.mode === 'top_100' && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ListOrdered className="h-5 w-5 text-amber-400" />
                <h2 className="text-base font-bold text-white">
                  3. Modus-Optionen (Top 100)
                </h2>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="block text-sm text-slate-300">
                    Tipps pro Spieler &amp; Liste
                  </span>
                  <span className="text-xs text-slate-500">
                    Jeder Spieler rät einmal pro Tipp-Runde
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setTop100GuessesPerPlayer((v) => Math.max(1, v - 1))
                    }
                    className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                  >
                    -
                  </button>
                  <span className="w-12 text-center text-sm font-bold text-amber-300">
                    {top100GuessesPerPlayer}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTop100GuessesPerPlayer((v) => Math.min(100, v + 1))
                    }
                    className="h-8 w-8 rounded-lg bg-slate-800 font-bold text-white hover:bg-slate-700"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
                <p className="text-xs font-semibold text-slate-400">
                  Enthaltene Listen ({quiz.config.lists.length}):
                </p>
                <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                  {quiz.config.lists.map((lst, idx) => (
                    <div
                      key={lst.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium text-slate-200">
                        {idx + 1}. {lst.title} ({lst.items.length})
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          lst.reversePoints
                            ? 'bg-purple-500/20 text-purple-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {lst.reversePoints
                          ? `#1 = 1 Pkt.`
                          : `#1 = ${lst.items.length} Pkt.`}
                      </span>
                    </div>
                  ))}
                </div>
                {quiz.config.lists.length > 1 && (
                  <p className="text-[11px] text-amber-200/80">
                    Bei mehreren Listen startet jede Liste mit einer zufälligen Person,
                    die zuvor noch nicht zuerst geraten hat.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

