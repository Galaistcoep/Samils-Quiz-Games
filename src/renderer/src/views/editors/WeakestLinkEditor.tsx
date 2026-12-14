import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Film,
  ImageIcon,
  Music,
  Plus,
  Save,
  Swords,
  Trash2,
  Trophy
} from 'lucide-react';
import {
  analyzeQuizCompleteness,
  type MediaAssetRef,
  type QuizDocument,
  type WeakestLinkQuestion,
  type WeakestLinkQuizData,
  type WeakestLinkTieBreaker
} from '@shared/schema';
import { MediaPicker } from '../../components/media/MediaPicker';
import {
  UnsavedChangesModal,
  serializeEditorSnapshot
} from '../../components/UnsavedChangesModal';
import { calculateMinQuestionsNeeded } from '../../engine/weakest-link-engine';

function uid(): string {
  return crypto.randomUUID();
}

function createDefaultWeakestLinkData(): WeakestLinkQuizData {
  return {
    mode: 'weakest_link',
    settings: {
      defaultLives: 3,
      roundDurationSeconds: 90,
      shuffleQuestions: false,
      questionsPerRoundPerPlayer: 3
    },
    questions: [
      {
        id: uid(),
        category: 'Allgemeinwissen',
        promptText: 'Wie viele Kontinente gibt es auf der Erde?',
        answerText: '7 Kontinente'
      }
    ],
    tieBreakers: [],
    finalQuestions: []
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

  const [tbPrompt, setTbPrompt] = useState('');
  const [tbValue, setTbValue] = useState<string>('');
  const [tbUnit, setTbUnit] = useState('');

  const addTieBreaker = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!tbPrompt.trim() || tbValue === '' || isNaN(Number(tbValue))) return;
    const newTb: WeakestLinkTieBreaker = {
      id: uid(),
      promptText: tbPrompt.trim(),
      correctNumericValue: Number(tbValue),
      unit: tbUnit.trim()
    };
    setData((prev) => ({
      ...prev,
      tieBreakers: [...(prev.tieBreakers ?? []), newTb]
    }));
    setTbPrompt('');
    setTbValue('');
    setTbUnit('');
  };

  const removeTieBreaker = (id: string): void => {
    setData((prev) => ({
      ...prev,
      tieBreakers: (prev.tieBreakers ?? []).filter((tb) => tb.id !== id)
    }));
  };

  const [quickFinalCat, setQuickFinalCat] = useState('');
  const [quickFinalPrompt, setQuickFinalPrompt] = useState('');
  const [quickFinalAnswer, setQuickFinalAnswer] = useState('');
  const [expandedFinalId, setExpandedFinalId] = useState<string | null>(null);

  const handleQuickAddFinal = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!quickFinalPrompt.trim() && !quickFinalAnswer.trim()) return;
    const newQ: WeakestLinkQuestion = {
      id: uid(),
      category: quickFinalCat.trim() || undefined,
      promptText: quickFinalPrompt.trim(),
      answerText: quickFinalAnswer.trim()
    };
    setData((prev) => ({
      ...prev,
      finalQuestions: [...(prev.finalQuestions ?? []), newQ]
    }));
    setQuickFinalPrompt('');
    setQuickFinalAnswer('');
  };

  const updateFinalQuestion = (
    id: string,
    updater: (q: WeakestLinkQuestion) => WeakestLinkQuestion
  ): void => {
    setData((prev) => ({
      ...prev,
      finalQuestions: (prev.finalQuestions ?? []).map((q) =>
        q.id === id ? updater(q) : q
      )
    }));
  };

  const deleteFinalQuestion = (id: string): void => {
    setData((prev) => ({
      ...prev,
      finalQuestions: (prev.finalQuestions ?? []).filter((q) => q.id !== id)
    }));
  };

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [calcPlayerCount, setCalcPlayerCount] = useState<number>(4);

  const questionRequirement = calculateMinQuestionsNeeded(
    calcPlayerCount,
    data.settings.defaultLives,
    data.settings.questionsPerRoundPerPlayer ?? 3
  );
  const poolShortfall = Math.max(
    0,
    questionRequirement.minQuestionsNeeded - data.questions.length
  );
  const poolSurplus = Math.max(
    0,
    data.questions.length - questionRequirement.minQuestionsNeeded
  );

  const registerMedia = (asset: MediaAssetRef | null): string | null => {
    if (!asset) return null;
    setMediaMap((prev) => ({ ...prev, [asset.id]: asset }));
    return asset.id;
  };

  const completeness = useMemo(() => analyzeQuizCompleteness(data), [data]);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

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

  const handleQuickAdd = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!quickPrompt.trim() && !quickAnswer.trim()) return;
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

  const addEmptyQuestion = (): void => {
    const newQ: WeakestLinkQuestion = {
      id: uid(),
      promptText: '',
      answerText: ''
    };
    setData((prev) => ({ ...prev, questions: [...prev.questions, newQ] }));
    setExpandedId(newQ.id);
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
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
              Der Dümmste fliegt — Editor
            </span>
            <h1 className="text-lg font-bold text-white">
              {title || 'Neues „Der Dümmste fliegt“-Quiz'}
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
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-rose-600/25 hover:bg-rose-500 disabled:opacity-50"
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
              <span className="font-medium text-rose-300">
                Fragen pro Runde/pro Person:
              </span>
              <input
                type="number"
                min={1}
                max={20}
                value={data.settings.questionsPerRoundPerPlayer ?? 3}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      questionsPerRoundPerPlayer: Math.max(
                        1,
                        Math.min(20, Number(e.target.value) || 3)
                      )
                    }
                  }))
                }
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-bold text-rose-300"
              />
            </div>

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

        {/* Question Requirement Calculator (Worst-case / Longest Game) */}
        <div className="rounded-2xl border border-sky-500/30 bg-sky-950/15 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Calculator className="h-5 w-5 text-sky-400 shrink-0" />
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-sky-200">
                  Fragen-Bedarfsrechner (keine doppelte Frage)
                </h2>
                <p className="text-xs text-slate-400">
                  Berechnet den längstmöglichen Spielverlauf (niemand scheidet aus,
                  bevor alle nur noch 1 Leben haben) bis zum 1-gegen-1 Finale.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs">
                <span className="font-semibold text-slate-300">Spieleranzahl:</span>
                <button
                  type="button"
                  onClick={() => setCalcPlayerCount((c) => Math.max(2, c - 1))}
                  className="h-6 w-6 rounded bg-slate-800 font-bold text-white hover:bg-slate-700"
                >
                  -
                </button>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={calcPlayerCount}
                  onChange={(e) =>
                    setCalcPlayerCount(
                      Math.max(2, Math.min(20, Number(e.target.value) || 2))
                    )
                  }
                  className="w-12 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-center font-black text-sky-300"
                />
                <button
                  type="button"
                  onClick={() => setCalcPlayerCount((c) => Math.min(20, c + 1))}
                  className="h-6 w-6 rounded bg-slate-800 font-bold text-white hover:bg-slate-700"
                >
                  +
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs text-slate-300">
                <span className="font-bold text-rose-300">
                  {questionRequirement.questionsPerRoundPerPlayer}
                </span>{' '}
                Fragen/Runde •{' '}
                <span className="font-bold text-rose-300">
                  {questionRequirement.livesPerPlayer}
                </span>{' '}
                Leben
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-950/80 px-4 py-3">
            <div>
              <p className="text-xs text-slate-400">
                Mindestens benötigte Fragen im Haupt-Pool:
              </p>
              <div className="mt-0.5 flex items-baseline gap-2.5">
                <span className="text-2xl font-black text-sky-300">
                  {questionRequirement.minQuestionsNeeded} Fragen
                </span>
                <span className="text-xs text-slate-400">
                  ({questionRequirement.totalMaxRounds} max. Runden:{' '}
                  {calcPlayerCount === 2
                    ? `1 reguläre Runde vor dem Finale`
                    : `${questionRequirement.fullSurvivalRounds} Überlebensrunden à ${questionRequirement.playerCount} Spieler + ${questionRequirement.eliminationRounds} K.-o.-Runde${questionRequirement.eliminationRounds === 1 ? '' : 'n'}`}
                  )
                </span>
              </div>
            </div>

            {poolShortfall === 0 ? (
              <span className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-extrabold text-emerald-300">
                ✓ Genug Fragen ({data.questions.length} / {questionRequirement.minQuestionsNeeded}
                {poolSurplus > 0 ? `, +${poolSurplus} Puffer` : ''})
              </span>
            ) : (
              <span className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-1.5 text-xs font-extrabold text-amber-300">
                Es fehlen noch {poolShortfall} Frage{poolShortfall === 1 ? '' : 'n'} (aktuell{' '}
                {data.questions.length} / {questionRequirement.minQuestionsNeeded})
              </span>
            )}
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
              disabled={!quickPrompt.trim() && !quickAnswer.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-40 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Hinzufügen
            </button>
          </div>
        </form>

        {/* Questions Pool */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-200">
              Fragen-Pool ({data.questions.length} Fragen)
            </h2>
            <button
              type="button"
              onClick={addEmptyQuestion}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Leere Frage
            </button>
          </div>

          {data.questions.map((q, idx) => {
            const isExpanded = expandedId === q.id;
            const pMedia = q.promptMediaId ? mediaMap[q.promptMediaId] : null;
            const isIncomplete =
              (!q.promptText.trim() && !q.promptMediaId) ||
              (!q.answerText.trim() && !q.answerMediaId);
            return (
              <div
                key={q.id}
                className={`rounded-2xl border bg-slate-900/70 overflow-hidden ${
                  isIncomplete ? 'border-amber-500/40' : 'border-slate-800'
                }`}
              >
                <div
                  onClick={() => setExpandedId(isExpanded ? null : q.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-7 text-xs font-bold text-slate-500">
                      #{idx + 1}
                    </span>
                    {isIncomplete && (
                      <span className="shrink-0 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        Unvollständig
                      </span>
                    )}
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
                      {q.answerText ? `✓ ${q.answerText}` : '⚠ Keine Antwort'}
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

        {/* Tie-Breakers (Schätzfragen bei Gleichstand) */}
        <div className="space-y-4 rounded-2xl border border-amber-500/30 bg-amber-950/10 p-5">
          <div className="flex items-center gap-2">
            <Swords className="h-5 w-5 text-amber-400" />
            <h2 className="text-sm font-black uppercase tracking-wider text-amber-200">
              Stichfragen (Schätzfragen bei Stimmengleichstand)
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Kommt es in der Abstimmung zu einem Gleichstand, entscheidet eine
            Schätzfrage (wer näher am richtigen Wert liegt, gewinnt). Das Spiel
            bringt bereits 12 Standard-Schätzfragen mit. Hier kannst du zusätzlich
            eigene Schätzfragen speziell für dieses Quiz hinterlegen:
          </p>

          <form
            onSubmit={addTieBreaker}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
          >
            <input
              type="text"
              value={tbPrompt}
              onChange={(e) => setTbPrompt(e.target.value)}
              placeholder="Schätzfrage (z. B. Wie viele Meter ist der Eiffelturm hoch?)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-6"
            />
            <input
              type="number"
              value={tbValue}
              onChange={(e) => setTbValue(e.target.value)}
              placeholder="Richtiger Zahlenwert (z. B. 330)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-amber-300 sm:col-span-3"
            />
            <input
              type="text"
              value={tbUnit}
              onChange={(e) => setTbUnit(e.target.value)}
              placeholder="Einheit (z. B. Meter)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <button
              type="submit"
              disabled={!tbPrompt.trim() || tbValue === ''}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 sm:col-span-1"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {data.tieBreakers && data.tieBreakers.length > 0 && (
            <div className="space-y-2 pt-2">
              <span className="text-xs font-bold text-amber-300">
                Eigene Schätzfragen ({data.tieBreakers.length}):
              </span>
              <div className="space-y-1.5">
                {data.tieBreakers.map((tb) => (
                  <div
                    key={tb.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">
                        {tb.promptText}
                      </span>{' '}
                      —{' '}
                      <span className="font-bold text-emerald-400">
                        {tb.correctNumericValue} {tb.unit}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeTieBreaker(tb.id)}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Final Questions (2-Player Finale) */}
        <div className="space-y-4 rounded-2xl border border-indigo-500/30 bg-indigo-950/15 p-5">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-indigo-400" />
            <h2 className="text-sm font-black uppercase tracking-wider text-indigo-200">
              Final-Fragen (1-gegen-1 Finale)
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Wenn nur noch 2 Spieler übrig sind, beginnt die Finalrunde: Spieler 2
            verlässt den Raum, Spieler 1 beantwortet diese Fragen. Danach wechseln die
            Spieler und Spieler 2 erhält dieselben Fragen. Am Ende werden beide Spieler
            Frage für Frage verglichen. (Falls leer, stehen 5 vorinstallierte Final-Fragen bereit).
          </p>

          <form
            onSubmit={handleQuickAddFinal}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
          >
            <input
              type="text"
              value={quickFinalCat}
              onChange={(e) => setQuickFinalCat(e.target.value)}
              placeholder="Kategorie (optional)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-3"
            />
            <input
              type="text"
              value={quickFinalPrompt}
              onChange={(e) => setQuickFinalPrompt(e.target.value)}
              placeholder="Final-Frage…"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-5"
            />
            <input
              type="text"
              value={quickFinalAnswer}
              onChange={(e) => setQuickFinalAnswer(e.target.value)}
              placeholder="Richtige Antwort…"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-emerald-300 sm:col-span-3"
            />
            <button
              type="submit"
              disabled={!quickFinalPrompt.trim() && !quickFinalAnswer.trim()}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50 sm:col-span-1"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {data.finalQuestions && data.finalQuestions.length > 0 && (
            <div className="space-y-2 pt-2">
              <span className="text-xs font-bold text-indigo-300">
                Eigene Final-Fragen ({data.finalQuestions.length}):
              </span>
              <div className="space-y-2">
                {data.finalQuestions.map((fq, idx) => (
                  <div
                    key={fq.id}
                    className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-400">
                        Final-Frage #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteFinalQuestion(fq.id)}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={fq.promptText}
                      onChange={(e) =>
                        updateFinalQuestion(fq.id, (q) => ({
                          ...q,
                          promptText: e.target.value
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                      placeholder="Fragetext"
                    />
                    <input
                      type="text"
                      value={fq.answerText}
                      onChange={(e) =>
                        updateFinalQuestion(fq.id, (q) => ({
                          ...q,
                          answerText: e.target.value
                        }))
                      }
                      className="w-full rounded-lg border border-emerald-500/40 bg-slate-900 px-3 py-1.5 text-xs font-bold text-emerald-300"
                      placeholder="Richtige Antwort"
                    />
                  </div>
                ))}
              </div>
            </div>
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

