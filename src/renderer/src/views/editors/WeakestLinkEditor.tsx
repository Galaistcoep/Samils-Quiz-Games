import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Film,
  ImageIcon,
  Music,
  Plus,
  Save,
  Trash2
} from 'lucide-react';
import type {
  MediaAssetRef,
  QuizDocument,
  WeakestLinkQuestion,
  WeakestLinkQuizData
} from '@shared/schema';
import { MediaPicker } from '../../components/media/MediaPicker';

function uid(): string {
  return crypto.randomUUID();
}

function createDefaultWeakestLinkData(): WeakestLinkQuizData {
  return {
    mode: 'weakest_link',
    settings: {
      defaultLives: 3,
      roundDurationSeconds: 90,
      shuffleQuestions: false
    },
    questions: [
      {
        id: uid(),
        category: 'Allgemeinwissen',
        promptText: 'Wie viele Kontinente gibt es auf der Erde?',
        answerText: '7 Kontinente'
      }
    ]
  };
}

interface WeakestLinkEditorProps {
  existing: QuizDocument | null;
  onCancel: () => void;
  onSaved: (saved: QuizDocument) => void;
}

export const WeakestLinkEditor: React.FC<WeakestLinkEditorProps> = ({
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

  const [data, setData] = useState<WeakestLinkQuizData>(
    existing?.config.mode === 'weakest_link'
      ? structuredClone(existing.config)
      : createDefaultWeakestLinkData()
  );

  const [quickCat, setQuickCat] = useState('');
  const [quickPrompt, setQuickPrompt] = useState('');
  const [quickAnswer, setQuickAnswer] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(
    data.questions[0]?.id ?? null
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const registerMedia = (asset: MediaAssetRef | null): string | null => {
    if (!asset) return null;
    setMediaMap((prev) => ({ ...prev, [asset.id]: asset }));
    return asset.id;
  };

  const handleQuickAdd = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!quickPrompt.trim() || !quickAnswer.trim()) return;
    const newQ: WeakestLinkQuestion = {
      id: uid(),
      category: quickCat.trim() || undefined,
      promptText: quickPrompt.trim(),
      answerText: quickAnswer.trim()
    };
    setData((prev) => ({ ...prev, questions: [...prev.questions, newQ] }));
    setQuickPrompt('');
    setQuickAnswer('');
  };

  const updateQuestion = (
    id: string,
    updater: (q: WeakestLinkQuestion) => WeakestLinkQuestion
  ): void => {
    setData((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === id ? updater(q) : q))
    }));
  };

  const moveQuestion = (idx: number, dir: -1 | 1): void => {
    const target = idx + dir;
    if (target < 0 || target >= data.questions.length) return;
    const copy = [...data.questions];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setData((prev) => ({ ...prev, questions: copy }));
  };

  const deleteQuestion = (id: string): void => {
    if (data.questions.length <= 1) return;
    setData((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== id)
    }));
  };

  const handleSave = async (): Promise<void> => {
    setError(null);
    if (!title.trim()) {
      setError('Bitte gib einen Titel für das Quiz ein.');
      return;
    }
    if (data.questions.length === 0) {
      setError('Mindestens eine Frage ist erforderlich.');
      return;
    }
    for (const q of data.questions) {
      if (!q.promptText.trim() || !q.answerText.trim()) {
        setError('Alle Fragen benötigen einen Fragetext und eine Antwort.');
        setExpandedId(q.id);
        return;
      }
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
      <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-6 py-3.5">
        <div className="flex items-center gap-3">
          <button
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Abbrechen
          </button>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
              Der Dümmste fliegt — Editor
            </span>
            <h1 className="text-lg font-bold text-white">
              {title || 'Neues „Der Dümmste fliegt“-Quiz'}
            </h1>
          </div>
        </div>

        <button
          onClick={() => void handleSave()}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-rose-600/25 hover:bg-rose-500 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Speichert…' : 'Quiz speichern'}
        </button>
      </header>

      {error && (
        <div className="border-b border-rose-500/30 bg-rose-950/60 px-6 py-2.5 text-xs font-medium text-rose-200">
          {error}
        </div>
      )}

      <div className="mx-auto w-full max-w-5xl flex-1 space-y-6 overflow-y-auto p-6">
        {/* Quiz Meta & Settings */}
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Quiz-Titel *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="z. B. Der Dümmste fliegt — Partyabend #1"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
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
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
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
              placeholder="Kurze Beschreibung…"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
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

          <div className="flex flex-wrap items-center gap-6 border-t border-slate-800 pt-3 sm:col-span-3">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>Standard-Leben:</span>
              <input
                type="number"
                min={1}
                max={10}
                value={data.settings.defaultLives}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      defaultLives: Math.max(1, Math.min(10, Number(e.target.value) || 3))
                    }
                  }))
                }
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-bold text-rose-300"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>Runden-Timer (Sek., leer = manuell):</span>
              <input
                type="number"
                min={15}
                max={900}
                value={data.settings.roundDurationSeconds ?? ''}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      roundDurationSeconds: e.target.value
                        ? Number(e.target.value)
                        : null
                    }
                  }))
                }
                placeholder="Manuell"
                className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={data.settings.shuffleQuestions}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, shuffleQuestions: e.target.checked }
                  }))
                }
                className="accent-rose-500"
              />
              Fragen bei Spielstart zufällig mischen
            </label>
          </div>
        </div>

        {/* Fast Add Form */}
        <form
          onSubmit={handleQuickAdd}
          className="space-y-3 rounded-2xl border border-rose-500/30 bg-rose-950/15 p-5"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
            Schnell-Eingabe für neue Fragen
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <input
              type="text"
              value={quickCat}
              onChange={(e) => setQuickCat(e.target.value)}
              placeholder="Kategorie (optional)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Frage eingeben…"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white sm:col-span-5"
            />
            <input
              type="text"
              value={quickAnswer}
              onChange={(e) => setQuickAnswer(e.target.value)}
              placeholder="Richtige Antwort…"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white sm:col-span-3"
            />
            <button
              type="submit"
              disabled={!quickPrompt.trim() || !quickAnswer.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-40 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Hinzufügen
            </button>
          </div>
        </form>

        {/* Questions Pool */}
        <div className="space-y-2.5">
          <h2 className="text-sm font-bold text-slate-200">
            Fragen-Pool ({data.questions.length} Fragen)
          </h2>

          {data.questions.map((q, idx) => {
            const isExpanded = expandedId === q.id;
            const pMedia = q.promptMediaId ? mediaMap[q.promptMediaId] : null;
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden"
              >
                <div
                  onClick={() => setExpandedId(isExpanded ? null : q.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-7 text-xs font-bold text-slate-500">
                      #{idx + 1}
                    </span>
                    {q.category && (
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                        {q.category}
                      </span>
                    )}
                    <span className="truncate text-sm font-medium text-white">
                      {q.promptText || 'Leere Frage'}
                    </span>
                    {pMedia?.mediaType === 'image' && (
                      <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    {pMedia?.mediaType === 'audio' && (
                      <Music className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    )}
                    {pMedia?.mediaType === 'video' && (
                      <Film className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    )}
                  </div>

                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="mr-2 hidden max-w-[180px] truncate text-xs text-emerald-400 sm:inline">
                      ✓ {q.answerText}
                    </span>
                    <button
                      type="button"
                      onClick={() => moveQuestion(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQuestion(idx, 1)}
                      disabled={idx === data.questions.length - 1}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    {data.questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteQuestion(q.id)}
                        className="rounded p-1 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="grid grid-cols-1 gap-4 border-t border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">
                        Fragetext
                      </label>
                      <textarea
                        rows={2}
                        value={q.promptText}
                        onChange={(e) =>
                          updateQuestion(q.id, (cur) => ({
                            ...cur,
                            promptText: e.target.value
                          }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-emerald-400">
                        Richtige Antwort
                      </label>
                      <textarea
                        rows={2}
                        value={q.answerText}
                        onChange={(e) =>
                          updateQuestion(q.id, (cur) => ({
                            ...cur,
                            answerText: e.target.value
                          }))
                        }
                        className="w-full rounded-xl border border-emerald-500/40 bg-slate-900 p-2.5 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-slate-400">
                        Kategorie (optional)
                      </label>
                      <input
                        type="text"
                        value={q.category ?? ''}
                        onChange={(e) =>
                          updateQuestion(q.id, (cur) => ({
                            ...cur,
                            category: e.target.value || undefined
                          }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                      />
                    </div>

                    <MediaPicker
                      label="Frage-Medium (Bild / Audio / Video)"
                      asset={q.promptMediaId ? (mediaMap[q.promptMediaId] ?? null) : null}
                      onChange={(asset) => {
                        const id = registerMedia(asset);
                        updateQuestion(q.id, (cur) => ({ ...cur, promptMediaId: id }));
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

