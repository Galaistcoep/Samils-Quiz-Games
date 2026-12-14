import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Copy,
  Download,
  Edit3,
  FolderInput,
  Gamepad2,
  Grid,
  History,
  ListOrdered,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Users
} from 'lucide-react';
import {
  GAME_MODE_LABELS,
  type GameMode,
  type MatchHistoryRecord,
  type QuizSummary,
  getMediaAssetUrl
} from '@shared/schema';
import { PlayersModal } from './PlayersModal';

interface HomeViewProps {
  onCreateNew: (mode: GameMode) => void;
  onEditQuiz: (quizId: string) => void;
  onPlayQuiz: (quizId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onCreateNew,
  onEditQuiz,
  onPlayQuiz
}) => {
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [history, setHistory] = useState<MatchHistoryRecord[]>([]);
  const [filterMode, setFilterMode] = useState<GameMode | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPlayersModal, setShowPlayersModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [isDraggingSqz, setIsDraggingSqz] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string): void => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  };

  const refreshData = async (): Promise<void> => {
    const [qList, hList] = await Promise.all([
      window.quizApi.listQuizzes(),
      window.quizApi.listHistory()
    ]);
    setQuizzes(qList);
    setHistory(hList);
  };

  useEffect(() => {
    void refreshData();
    const unsub = window.quizApi.onExternalSqzOpened(() => {
      void refreshData();
      showToast('Quiz-Paket (.sqz) erfolgreich importiert!');
    });
    return unsub;
  }, []);

  const handleSeedSamples = async (): Promise<void> => {
    await window.quizApi.seedSampleQuizzes();
    await refreshData();
    showToast('4 Beispiel-Quizze wurden zur Bibliothek hinzugefügt!');
  };

  const handleImportSqzDialog = async (): Promise<void> => {
    try {
      const imported = await window.quizApi.importQuizSqzDialog();
      if (imported) {
        await refreshData();
        showToast(`„${imported.title}“ erfolgreich importiert!`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Fehler beim Importieren.');
    }
  };

  const handleExportSqz = async (quiz: QuizSummary): Promise<void> => {
    try {
      const res = await window.quizApi.exportQuizSqz(quiz.id);
      if (res.exported) {
        showToast(`„${quiz.title}.sqz“ erfolgreich gespeichert!`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Fehler beim Exportieren.');
    }
  };

  const handleDuplicate = async (id: string): Promise<void> => {
    await window.quizApi.duplicateQuiz(id);
    await refreshData();
    showToast('Quiz dupliziert.');
  };

  const handleDelete = async (quiz: QuizSummary): Promise<void> => {
    if (!window.confirm(`Möchtest du „${quiz.title}“ wirklich unwiderruflich löschen?`)) {
      return;
    }
    await window.quizApi.deleteQuiz(quiz.id);
    await refreshData();
    showToast('Quiz gelöscht.');
  };

  const handleWindowDrop = async (e: React.DragEvent<HTMLDivElement>): Promise<void> => {
    e.preventDefault();
    setIsDraggingSqz(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const path = window.quizApi.getPathForDroppedFile(file);
    if (!path || !path.toLowerCase().endsWith('.sqz')) {
      showToast('Bitte eine gültige .sqz Quiz-Datei hineinziehen.');
      return;
    }
    try {
      const imported = await window.quizApi.importQuizSqzPath(path);
      await refreshData();
      showToast(`„${imported.title}“ per Drag & Drop importiert!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Fehler beim .sqz Import.');
    }
  };

  const filtered = quizzes.filter((q) => {
    if (filterMode !== 'all' && q.gameMode !== filterMode) return false;
    if (search.trim()) {
      const s = search.toLowerCase();
      return (
        q.title.toLowerCase().includes(s) ||
        q.description.toLowerCase().includes(s) ||
        q.author.toLowerCase().includes(s)
      );
    }
    return true;
  });

  const modeBadgeStyle = (mode: GameMode): string => {
    if (mode === 'jeopardy') {
      return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';
    }
    if (mode === 'scale') {
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    }
    if (mode === 'top_100') {
      return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    }
    return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingSqz(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingSqz(false);
      }}
      onDrop={(e) => void handleWindowDrop(e)}
      className="relative flex h-full flex-col bg-slate-950"
    >
      {isDraggingSqz && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/80 backdrop-blur-sm">
          <div className="rounded-3xl border-2 border-dashed border-indigo-400 bg-slate-900/90 px-12 py-10 text-center shadow-2xl">
            <FolderInput className="mx-auto mb-3 h-12 w-12 text-indigo-400" />
            <p className="text-xl font-bold text-white">
              .sqz Quiz-Paket zum Importieren loslassen
            </p>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-indigo-500/40 bg-slate-900 px-4 py-3 text-sm font-medium text-indigo-100 shadow-2xl">
          {toast}
        </div>
      )}

      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/90 bg-slate-900/75 px-7 py-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-600/30">
            <Gamepad2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              Samil&apos;s Quiz Games
            </h1>
            <p className="text-xs text-slate-400">
              100 % Lokales Quiz-Studio • Moderator- &amp; Publikums-Modus
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowPlayersModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Users className="h-4 w-4 text-sky-400" />
            Spieler verwalten
          </button>

          <button
            onClick={() => setShowHistoryModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <History className="h-4 w-4 text-amber-400" />
            Verlauf ({history.length})
          </button>

          <button
            onClick={() => void handleImportSqzDialog()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <FolderInput className="h-4 w-4 text-emerald-400" />
            .sqz importieren
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Neues Quiz erstellen
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900 bg-slate-950/60 px-7 py-3.5">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'Alle Modi'],
              ['jeopardy', 'Jeopardy'],
              ['scale', 'Höher oder Tiefer'],
              ['weakest_link', 'Der Dümmste fliegt'],
              ['top_100', 'Top 100']
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilterMode(key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                filterMode === key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Quiz suchen…"
            className="w-full rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-7">
        {quizzes.length === 0 ? (
          <div className="mx-auto mt-12 max-w-xl rounded-3xl border border-slate-800 bg-slate-900/60 p-10 text-center">
            <Sparkles className="mx-auto mb-4 h-12 w-12 text-indigo-400" />
            <h2 className="text-xl font-bold text-white">
              Willkommen in Samil&apos;s Quiz Games!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Deine lokale Quiz-Bibliothek ist noch leer. Erstelle dein eigenes Quiz,
              ziehe eine <code className="text-indigo-300">.sqz</code>-Datei in dieses
              Fenster oder lade sofort spielbare Beispiel-Quizze für alle 4 Spielmodi.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                onClick={() => void handleSeedSamples()}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-semibold text-indigo-300 ring-1 ring-indigo-500/40 hover:bg-slate-700"
              >
                <Sparkles className="h-4 w-4" />
                Beispiel-Quizze laden
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" />
                Erstes Quiz erstellen
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">
            Keine Quizze für diesen Filter gefunden.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((q) => (
              <div
                key={q.id}
                className={`group flex flex-col justify-between overflow-hidden rounded-2xl border transition ${
                  q.isComplete
                    ? 'border-slate-800/90 bg-slate-900/70 hover:border-slate-700'
                    : 'border-amber-500/45 bg-slate-900/75 hover:border-amber-400/70'
                }`}
              >
                <div>
                  {q.coverMedia && q.coverMedia.mediaType === 'image' && (
                    <div className="h-32 w-full overflow-hidden bg-slate-950">
                      <img
                        src={getMediaAssetUrl(q.coverMedia.fileName)}
                        alt={q.title}
                        className="h-full w-full object-cover opacity-85 transition group-hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${modeBadgeStyle(
                            q.gameMode
                          )}`}
                        >
                          {GAME_MODE_LABELS[q.gameMode]}
                        </span>
                        {!q.isComplete && (
                          <span
                            title={q.missingFieldIssues.join(' • ')}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            Entwurf • {q.missingFieldsCount} offen
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-xs text-slate-500">
                        {q.questionCount}{' '}
                        {q.gameMode === 'scale'
                          ? 'Optionen'
                          : q.gameMode === 'top_100'
                            ? q.questionCount === 1
                              ? 'Liste'
                              : 'Listen'
                            : 'Fragen'}
                      </span>
                    </div>

                    <h3 className="line-clamp-1 text-lg font-bold text-white">
                      {q.title}
                    </h3>
                    {!q.isComplete && q.missingFieldIssues.length > 0 && (
                      <p className="mt-1 line-clamp-1 text-[11px] font-medium text-amber-300/90">
                        Fehlt noch: {q.missingFieldIssues.join(' • ')}
                      </p>
                    )}
                    {q.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                        {q.description}
                      </p>
                    )}
                    {q.author && (
                      <p className="mt-2 text-[11px] text-slate-500">
                        Erstellt von {q.author}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/80 bg-slate-950/50 px-4 py-3">
                  <button
                    onClick={() => onPlayQuiz(q.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Spielen
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onEditQuiz(q.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      title="Quiz bearbeiten"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => void handleExportSqz(q)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                      title="Als .sqz Datei exportieren & teilen"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => void handleDuplicate(q.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      title="Duplizieren"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => void handleDelete(q)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                      title="Löschen"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* New Quiz Mode Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-slate-700/80 bg-slate-900 p-7 shadow-2xl">
            <h2 className="text-xl font-bold text-white">Spielmodus wählen</h2>
            <p className="mt-1 text-xs text-slate-400">
              Wähle den Modus für dein neues Quiz aus:
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  onCreateNew('jeopardy');
                }}
                className="flex flex-col items-start rounded-2xl border border-indigo-500/30 bg-indigo-950/30 p-5 text-left transition hover:border-indigo-400 hover:bg-indigo-900/40"
              >
                <Grid className="mb-3 h-7 w-7 text-indigo-400" />
                <span className="font-bold text-white">Jeopardy</span>
                <span className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  2 Boards (Standard &amp; Doppelte Punkte), Kategorien &amp; Stehlen.
                </span>
              </button>

              <button
                onClick={() => {
                  setShowCreateModal(false);
                  onCreateNew('scale');
                }}
                className="flex flex-col items-start rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-5 text-left transition hover:border-emerald-400 hover:bg-emerald-900/40"
              >
                <ArrowUpDown className="mb-3 h-7 w-7 text-emerald-400" />
                <span className="font-bold text-white">Höher oder Tiefer</span>
                <span className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Freistehende Optionen auf einer Skala relativ einordnen.
                </span>
              </button>

              <button
                onClick={() => {
                  setShowCreateModal(false);
                  onCreateNew('weakest_link');
                }}
                className="flex flex-col items-start rounded-2xl border border-rose-500/30 bg-rose-950/30 p-5 text-left transition hover:border-rose-400 hover:bg-rose-900/40"
              >
                <Trophy className="mb-3 h-7 w-7 text-rose-400" />
                <span className="font-bold text-white">Der Dümmste fliegt</span>
                <span className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Fragerunde der Reihe nach, Fehlerzähler &amp; Runden-Abstimmung.
                </span>
              </button>

              <button
                onClick={() => {
                  setShowCreateModal(false);
                  onCreateNew('top_100');
                }}
                className="flex flex-col items-start rounded-2xl border border-amber-500/30 bg-amber-950/30 p-5 text-left transition hover:border-amber-400 hover:bg-amber-900/40"
              >
                <ListOrdered className="mb-3 h-7 w-7 text-amber-400" />
                <span className="font-bold text-white">Top 100</span>
                <span className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  10 Tipps pro Spieler, Punkte nach Platzierung (normal oder umgekehrt) &amp; dynamische Publikumsliste.
                </span>
              </button>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowCreateModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      )}

      {showPlayersModal && (
        <PlayersModal onClose={() => setShowPlayersModal(false)} />
      )}

      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
              <h2 className="text-lg font-bold text-white">Gespielte Runden</h2>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Schließen
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-6">
              {history.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Noch keine abgeschlossenen Spiele gespeichert.
                </p>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{h.quizTitle}</span>
                      <span className="text-xs text-slate-500">
                        {new Date(h.playedAt).toLocaleDateString('de-DE')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-indigo-300">
                      {GAME_MODE_LABELS[h.gameMode]} • Sieger:{' '}
                      <strong>{h.winnerName ?? '—'}</strong>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

