import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Film,
  Flame,
  ImageIcon,
  Layers,
  Music,
  Plus,
  Save,
  Trash2
} from 'lucide-react';
import {
  analyzeQuizCompleteness,
  type JeopardyBoard,
  type JeopardyCategory,
  type JeopardyClue,
  type JeopardyQuizData,
  type MediaAssetRef,
  type QuizDocument
} from '@shared/schema';
import { MediaPicker } from '../../components/media/MediaPicker';
import {
  UnsavedChangesModal,
  serializeEditorSnapshot
} from '../../components/UnsavedChangesModal';

function uid(): string {
  return crypto.randomUUID();
}

function makeDefaultBoard(
  title: string,
  isDoublePoints: boolean
): JeopardyBoard {
  const basePoints = isDoublePoints ? [200, 400, 600, 800] : [100, 200, 300, 400];
  const makeCat = (name: string): JeopardyCategory => ({
    id: uid(),
    name,
    clues: basePoints.map((pts) => ({
      id: uid(),
      points: pts,
      promptText: '',
      answerText: ''
    }))
  });

  return {
    id: uid(),
    title,
    isDoublePoints,
    categories: [
      makeCat('Kategorie 1'),
      makeCat('Kategorie 2'),
      makeCat('Kategorie 3'),
      makeCat('Kategorie 4')
    ]
  };
}

function createDefaultJeopardyData(): JeopardyQuizData {
  return {
    mode: 'jeopardy',
    settings: { deductOnWrong: true, timerSeconds: null },
    boards: [
      makeDefaultBoard('1. Board (Standard)', false),
      makeDefaultBoard('2. Board (Doppelte Punkte)', true)
    ]
  };
}

function ensureTwoBoards(config: JeopardyQuizData): JeopardyQuizData {
  const cloned = structuredClone(config);
  if (cloned.boards.length === 1) {
    cloned.boards.push(makeDefaultBoard('2. Board (Doppelte Punkte)', true));
  }
  return cloned;
}

interface JeopardyEditorProps {
  existing: QuizDocument | null;
  onCancel: () => void;
  onSaved: (saved: QuizDocument) => void;
}

export const JeopardyEditor: React.FC<JeopardyEditorProps> = ({
  existing,
  onCancel,
  onSaved
}) => {
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [author, setAuthor] = useState(existing?.author ?? '');
  const [coverMedia, setCoverMedia] = useState<MediaAssetRef | null>(
    existing?.coverMedia ?? null
  );
  const [mediaMap, setMediaMap] = useState<Record<string, MediaAssetRef>>(
    existing?.mediaMap ?? {}
  );

  const [data, setData] = useState<JeopardyQuizData>(() =>
    existing?.config.mode === 'jeopardy'
      ? ensureTwoBoards(existing.config)
      : createDefaultJeopardyData()
  );

  const [activeBoardIndex, setActiveBoardIndex] = useState<number>(0);

  const currentBoard = data.boards[activeBoardIndex] ?? data.boards[0];

  const [selectedCell, setSelectedCell] = useState<{
    catId: string;
    clueId: string;
  } | null>(() => {
    const firstCat = currentBoard?.categories[0];
    const firstClue = firstCat?.clues[0];
    return firstCat && firstClue
      ? { catId: firstCat.id, clueId: firstClue.id }
      : null;
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [expandedSecondMediaIds, setExpandedSecondMediaIds] = useState<
    Record<string, boolean>
  >({});

  const currentSnapshot = useMemo(
    () =>
      serializeEditorSnapshot({
        title,
        description,
        author,
        coverMediaId: coverMedia?.id ?? null,
        data
      }),
    [title, description, author, coverMedia?.id, data]
  );
  const initialSnapshotRef = useRef<string>(currentSnapshot);
  const hasUnsavedChanges = currentSnapshot !== initialSnapshotRef.current;

  const handleCancelClick = (): void => {
    if (hasUnsavedChanges) {
      setShowLeaveConfirm(true);
    } else {
      onCancel();
    }
  };

  const registerMedia = (asset: MediaAssetRef | null): string | null => {
    if (!asset) return null;
    setMediaMap((prev) => ({ ...prev, [asset.id]: asset }));
    return asset.id;
  };

  const handleSelectBoard = (idx: number): void => {
    setActiveBoardIndex(idx);
    const b = data.boards[idx];
    const firstCat = b?.categories[0];
    const firstClue = firstCat?.clues[0];
    setSelectedCell(
      firstCat && firstClue ? { catId: firstCat.id, clueId: firstClue.id } : null
    );
  };

  const updateCurrentBoard = (
    updater: (board: JeopardyBoard) => JeopardyBoard
  ): void => {
    setData((prev) => ({
      ...prev,
      boards: prev.boards.map((b, idx) =>
        idx === activeBoardIndex ? updater(b) : b
      )
    }));
  };

  const activeCategory = currentBoard.categories.find(
    (c) => c.id === selectedCell?.catId
  );
  const activeClue = activeCategory?.clues.find(
    (cl) => cl.id === selectedCell?.clueId
  );

  const updateClue = (
    catId: string,
    clueId: string,
    updater: (cl: JeopardyClue) => JeopardyClue
  ): void => {
    updateCurrentBoard((board) => ({
      ...board,
      categories: board.categories.map((cat) =>
        cat.id !== catId
          ? cat
          : {
              ...cat,
              clues: cat.clues.map((cl) => (cl.id === clueId ? updater(cl) : cl))
            }
      )
    }));
  };

  const addCategory = (): void => {
    const step = currentBoard.isDoublePoints ? 200 : 100;
    const tiers = [step, step * 2, step * 3, step * 4];
    const newCat: JeopardyCategory = {
      id: uid(),
      name: `Kategorie ${currentBoard.categories.length + 1}`,
      clues: tiers.map((pts) => ({
        id: uid(),
        points: pts,
        promptText: '',
        answerText: ''
      }))
    };
    updateCurrentBoard((board) => ({
      ...board,
      categories: [...board.categories, newCat]
    }));
    setSelectedCell({ catId: newCat.id, clueId: newCat.clues[0].id });
  };

  const removeCategory = (catId: string): void => {
    if (currentBoard.categories.length <= 1) return;
    const remaining = currentBoard.categories.filter((c) => c.id !== catId);
    updateCurrentBoard((board) => ({
      ...board,
      categories: remaining
    }));
    if (selectedCell?.catId === catId) {
      setSelectedCell({
        catId: remaining[0].id,
        clueId: remaining[0].clues[0]?.id ?? ''
      });
    }
  };

  const addClueToCategory = (catId: string): void => {
    const step = currentBoard.isDoublePoints ? 200 : 100;
    const targetCat = currentBoard.categories.find((c) => c.id === catId);
    const nextPts =
      targetCat && targetCat.clues.length > 0
        ? targetCat.clues[targetCat.clues.length - 1].points + step
        : step;
    const newClue: JeopardyClue = {
      id: uid(),
      points: nextPts,
      promptText: '',
      answerText: ''
    };
    updateCurrentBoard((board) => ({
      ...board,
      categories: board.categories.map((c) =>
        c.id === catId ? { ...c, clues: [...c.clues, newClue] } : c
      )
    }));
    setSelectedCell({ catId, clueId: newClue.id });
  };

  const deleteClue = (catId: string, clueId: string): void => {
    const cat = currentBoard.categories.find((c) => c.id === catId);
    if (!cat || cat.clues.length <= 1) return;
    const nextClues = cat.clues.filter((cl) => cl.id !== clueId);
    updateCurrentBoard((board) => ({
      ...board,
      categories: board.categories.map((c) =>
        c.id === catId ? { ...c, clues: nextClues } : c
      )
    }));
    if (selectedCell?.clueId === clueId) {
      setSelectedCell({ catId, clueId: nextClues[0].id });
    }
  };

  const completeness = useMemo(() => analyzeQuizCompleteness(data), [data]);

  const handleSave = async (): Promise<void> => {
    setError(null);
    if (!title.trim()) {
      setError('Bitte gib einen Titel für das Quiz ein.');
      return;
    }

    setSaving(true);
    try {
      const saved = await window.quizApi.saveQuiz({
        id: existing?.id,
        title: title.trim(),
        description: description.trim(),
        author: author.trim(),
        coverMediaId: coverMedia?.id ?? null,
        config: data
      });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-950">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/80 px-6 py-3.5">
        <div className="flex items-center gap-3">
          <button
            onClick={handleCancelClick}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Abbrechen
          </button>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">
              Jeopardy-Editor (2 Boards)
            </span>
            <h1 className="text-lg font-bold text-white">
              {title || 'Neues Jeopardy-Quiz'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {completeness.isComplete ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Vollständig
            </span>
          ) : (
            <span
              title={completeness.issues.join(' • ')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Entwurf • {completeness.missingFieldsCount} offen
            </span>
          )}

          <button
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving
              ? 'Speichert…'
              : completeness.isComplete
                ? 'Quiz speichern'
                : 'Entwurf speichern'}
          </button>
        </div>
      </header>

      {!completeness.isComplete && (
        <div className="flex items-center gap-2 border-b border-amber-500/25 bg-amber-950/35 px-6 py-2 text-xs text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            Noch unvollständig ({completeness.issues.join(' • ')}) — kann jederzeit als
            Entwurf gespeichert und getestet werden.
          </span>
        </div>
      )}

      {error && (
        <div className="border-b border-rose-500/30 bg-rose-950/60 px-6 py-2.5 text-xs font-medium text-rose-200">
          {error}
        </div>
      )}

      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Left: Metadata & Interactive Grid */}
        <div className="space-y-6 overflow-y-auto border-r border-slate-800/80 p-6 lg:col-span-7">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Quiz-Titel *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="z. B. Großes Film- & Gaming-Jeopardy"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Autor
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Dein Name"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Beschreibung
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Kurze Beschreibung für die Bibliothek…"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <MediaPicker
                label="Titelbild (optional)"
                asset={coverMedia}
                allowedTypes={['image']}
                compact
                onChange={(asset) => {
                  registerMedia(asset);
                  setCoverMedia(asset);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-5 border-t border-slate-800 pt-3 sm:col-span-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={data.settings.deductOnWrong}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, deductOnWrong: e.target.checked }
                    }))
                  }
                  className="accent-indigo-500"
                />
                Minuspunkte bei falscher Antwort
              </label>

              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span>Timer (Sek., leer = aus):</span>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={data.settings.timerSeconds ?? ''}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        timerSeconds: e.target.value ? Number(e.target.value) : null
                      }
                    }))
                  }
                  placeholder="Aus"
                  className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                />
              </div>
            </div>
          </div>

          {/* Board Tabs (Board 1 vs Board 2 Double Points) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="flex flex-wrap items-center gap-2">
              {data.boards.map((b, idx) => {
                const active = idx === activeBoardIndex;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBoard(idx)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                      active
                        ? b.isDoublePoints
                          ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                          : 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                        : 'bg-slate-950 text-slate-400 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {b.isDoublePoints ? (
                      <Flame className="h-4 w-4" />
                    ) : (
                      <Layers className="h-4 w-4" />
                    )}
                    {b.title}
                  </button>
                );
              })}
            </div>

            {currentBoard.isDoublePoints && (
              <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                2× Punkte-Runde nach Abschluss von Board 1
              </span>
            )}
          </div>

          {/* Board Grid */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-200">
                {currentBoard.title} ({currentBoard.categories.length} Kategorien)
              </h2>
              <button
                type="button"
                onClick={addCategory}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-indigo-300 hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Kategorie hinzufügen
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-3">
              {currentBoard.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="w-48 shrink-0 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-3"
                >
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      placeholder="Kategorie-Name…"
                      value={cat.name}
                      onChange={(e) =>
                        updateCurrentBoard((board) => ({
                          ...board,
                          categories: board.categories.map((c) =>
                            c.id === cat.id ? { ...c, name: e.target.value } : c
                          )
                        }))
                      }
                      className={`w-full rounded-lg border bg-slate-950 px-2.5 py-1.5 text-center text-xs font-bold text-indigo-200 focus:border-indigo-400 focus:outline-none ${
                        cat.name.trim() ? 'border-slate-700' : 'border-amber-500/60'
                      }`}
                    />
                    {currentBoard.categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeCategory(cat.id)}
                        className="rounded p-1 text-slate-500 hover:text-rose-400"
                        title="Kategorie löschen"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {cat.clues.map((cl) => {
                    const isSelected =
                      selectedCell?.catId === cat.id &&
                      selectedCell?.clueId === cl.id;
                    const isFilled =
                      (Boolean(cl.promptText.trim()) ||
                        Boolean(cl.promptMediaId) ||
                        Boolean(cl.promptMedia2Id)) &&
                      (Boolean(cl.answerText.trim()) || Boolean(cl.answerMediaId));
                    const mAsset = cl.promptMediaId
                      ? mediaMap[cl.promptMediaId]
                      : null;
                    const mAsset2 = cl.promptMedia2Id
                      ? mediaMap[cl.promptMedia2Id]
                      : null;

                    return (
                      <button
                        key={cl.id}
                        type="button"
                        onClick={() =>
                          setSelectedCell({ catId: cat.id, clueId: cl.id })
                        }
                        className={`w-full rounded-xl border p-2.5 text-left transition ${
                          isSelected
                            ? 'border-indigo-400 bg-indigo-600/25 ring-2 ring-indigo-500/40'
                            : isFilled
                              ? 'border-emerald-500/30 bg-slate-950/90 hover:border-slate-600'
                              : 'border-amber-500/30 bg-slate-950/50 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-extrabold text-amber-300">
                            {cl.points}
                          </span>
                          <div className="flex items-center gap-1">
                            {[mAsset, mAsset2].map((asset, idx) =>
                              asset ? (
                                <React.Fragment key={`${asset.id}-${idx}`}>
                                  {asset.mediaType === 'image' && (
                                    <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
                                  )}
                                  {asset.mediaType === 'audio' && (
                                    <Music className="h-3.5 w-3.5 text-amber-400" />
                                  )}
                                  {asset.mediaType === 'video' && (
                                    <Film className="h-3.5 w-3.5 text-sky-400" />
                                  )}
                                </React.Fragment>
                              ) : null
                            )}
                          </div>
                        </div>
                        <p className="mt-1 line-clamp-1 text-[11px] text-slate-400">
                          {cl.promptText ||
                            (mAsset
                              ? mAsset.originalName
                              : mAsset2
                                ? mAsset2.originalName
                                : 'Noch leer…')}
                        </p>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => addClueToCategory(cat.id)}
                    className="w-full rounded-xl border border-dashed border-slate-700 py-1.5 text-center text-[11px] font-semibold text-slate-400 hover:border-slate-500 hover:text-slate-200"
                  >
                    + Feld
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Active Clue Inspector */}
        <div className="overflow-y-auto bg-slate-900/40 p-6 lg:col-span-5">
          {activeCategory && activeClue ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <p className="text-xs font-semibold text-indigo-400">
                    {currentBoard.title} • {activeCategory.name}
                  </p>
                  <h3 className="text-base font-bold text-white">
                    Feld bearbeiten ({activeClue.points} Punkte)
                  </h3>
                </div>
                {activeCategory.clues.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteClue(activeCategory.id, activeClue.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Feld löschen
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Punktwert
                </label>
                <input
                  type="number"
                  step={currentBoard.isDoublePoints ? 100 : 50}
                  value={activeClue.points}
                  onChange={(e) =>
                    updateClue(activeCategory.id, activeClue.id, (cl) => ({
                      ...cl,
                      points: Number(e.target.value) || 0
                    }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-amber-300"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Frage / Hinweis für das Publikum
                </label>
                <textarea
                  rows={3}
                  value={activeClue.promptText}
                  onChange={(e) =>
                    updateClue(activeCategory.id, activeClue.id, (cl) => ({
                      ...cl,
                      promptText: e.target.value
                    }))
                  }
                  placeholder="Frage oder Hinweis eingeben…"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <MediaPicker
                label="Frage-Medium (Bild, Audio oder Video)"
                asset={
                  activeClue.promptMediaId
                    ? (mediaMap[activeClue.promptMediaId] ?? null)
                    : null
                }
                onChange={(asset) => {
                  const id = registerMedia(asset);
                  updateClue(activeCategory.id, activeClue.id, (cl) => ({
                    ...cl,
                    promptMediaId: id
                  }));
                }}
              />

              {Boolean(activeClue.promptMedia2Id) ||
              expandedSecondMediaIds[activeClue.id] ? (
                <div className="space-y-1.5 rounded-xl border border-indigo-500/25 bg-indigo-950/15 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                      Zweites Frage-Medium (optional)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        updateClue(activeCategory.id, activeClue.id, (cl) => ({
                          ...cl,
                          promptMedia2Id: null
                        }));
                        setExpandedSecondMediaIds((prev) => ({
                          ...prev,
                          [activeClue.id]: false
                        }));
                      }}
                      className="text-[11px] font-semibold text-rose-300 hover:text-rose-200"
                    >
                      Zweites Medium entfernen
                    </button>
                  </div>
                  <MediaPicker
                    label="2. Medium (z. B. Audio + Bild kombinieren)"
                    compact
                    asset={
                      activeClue.promptMedia2Id
                        ? (mediaMap[activeClue.promptMedia2Id] ?? null)
                        : null
                    }
                    onChange={(asset) => {
                      const id = registerMedia(asset);
                      updateClue(activeCategory.id, activeClue.id, (cl) => ({
                        ...cl,
                        promptMedia2Id: id
                      }));
                    }}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedSecondMediaIds((prev) => ({
                      ...prev,
                      [activeClue.id]: true
                    }))
                  }
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-indigo-500/40 bg-indigo-950/15 px-3 py-2 text-xs font-semibold text-indigo-300 transition hover:border-indigo-400 hover:bg-indigo-950/35"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Zweites Frage-Medium hinzufügen (z. B. Audio + Bild)
                </button>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-emerald-400">
                  Richtige Antwort (nur für Moderator bis zur Auflösung sichtbar) *
                </label>
                <textarea
                  rows={2}
                  value={activeClue.answerText}
                  onChange={(e) =>
                    updateClue(activeCategory.id, activeClue.id, (cl) => ({
                      ...cl,
                      answerText: e.target.value
                    }))
                  }
                  placeholder="Richtige Lösung…"
                  className="w-full rounded-xl border border-emerald-500/40 bg-slate-950 p-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <MediaPicker
                label="Antwort-Medium (optional, erscheint bei Auflösung)"
                asset={
                  activeClue.answerMediaId
                    ? (mediaMap[activeClue.answerMediaId] ?? null)
                    : null
                }
                onChange={(asset) => {
                  const id = registerMedia(asset);
                  updateClue(activeCategory.id, activeClue.id, (cl) => ({
                    ...cl,
                    answerMediaId: id
                  }));
                }}
              />

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Moderator-Notiz (optional, privat)
                </label>
                <input
                  type="text"
                  value={activeClue.moderatorNotes ?? ''}
                  onChange={(e) =>
                    updateClue(activeCategory.id, activeClue.id, (cl) => ({
                      ...cl,
                      moderatorNotes: e.target.value
                    }))
                  }
                  placeholder="Zusatzinfos für dich als Moderator…"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
                />
              </div>
            </div>
          ) : (
            <p className="py-20 text-center text-sm text-slate-500">
              Klicke links auf ein Feld im Jeopardy-Board, um es zu bearbeiten.
            </p>
          )}
        </div>
      </div>

      <UnsavedChangesModal
        open={showLeaveConfirm}
        saving={saving}
        onStay={() => setShowLeaveConfirm(false)}
        onDiscard={() => {
          setShowLeaveConfirm(false);
          onCancel();
        }}
        onSaveAndLeave={() => {
          setShowLeaveConfirm(false);
          void handleSave();
        }}
      />
    </div>
  );
};
