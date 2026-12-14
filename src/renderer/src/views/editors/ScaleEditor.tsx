import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowUpDown,
  CheckCircle2,
  Plus,
  Save,
  Trash2
} from 'lucide-react';
import {
  analyzeQuizCompleteness,
  type MediaAssetRef,
  type QuizDocument,
  type ScaleItem,
  type ScaleQuizData,
  type ScaleRound,
  formatScaleValue
} from '@shared/schema';
import { MediaPicker } from '../../components/media/MediaPicker';
import {
  UnsavedChangesModal,
  serializeEditorSnapshot
} from '../../components/UnsavedChangesModal';

function uid(): string {
  return crypto.randomUUID();
}

function createDefaultScaleData(): ScaleQuizData {
  return {
    mode: 'scale',
    settings: {
      defaultLives: 3,
      showPlacedValues: true,
      turnTimerSeconds: 30,
      randomizeCrowdOrder: true
    },
    rounds: [
      {
        id: uid(),
        title: 'Sortiere auf der Skala',
        topLabel: 'Höchster Wert',
        bottomLabel: 'Niedrigster Wert',
        unit: '',
        items: [
          {
            id: uid(),
            label: 'Start-Referenz',
            numericValue: 50,
            isStartingAnchor: true
          },
          {
            id: uid(),
            label: 'Option 1',
            numericValue: 20
          },
          {
            id: uid(),
            label: 'Option 2',
            numericValue: 80
          }
        ]
      }
    ]
  };
}

interface ScaleEditorProps {
  existing: QuizDocument | null;
  onCancel: () => void;
  onSaved: (saved: QuizDocument) => void;
}

export const ScaleEditor: React.FC<ScaleEditorProps> = ({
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

  const [data, setData] = useState<ScaleQuizData>(
    existing?.config.mode === 'scale'
      ? structuredClone(existing.config)
      : createDefaultScaleData()
  );

  const [activeRoundId, setActiveRoundId] = useState<string>(
    data.rounds[0]?.id ?? ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const registerMedia = (asset: MediaAssetRef | null): string | null => {
    if (!asset) return null;
    setMediaMap((prev) => ({ ...prev, [asset.id]: asset }));
    return asset.id;
  };

  const activeRound =
    data.rounds.find((r) => r.id === activeRoundId) ?? data.rounds[0];

  const updateRound = (
    roundId: string,
    updater: (r: ScaleRound) => ScaleRound
  ): void => {
    setData((prev) => ({
      ...prev,
      rounds: prev.rounds.map((r) => (r.id === roundId ? updater(r) : r))
    }));
  };

  const addRound = (): void => {
    const nr: ScaleRound = {
      id: uid(),
      title: `Skala ${data.rounds.length + 1}`,
      topLabel: 'Höchster Wert',
      bottomLabel: 'Niedrigster Wert',
      unit: '',
      items: [
        { id: uid(), label: 'Start-Anker', numericValue: 100, isStartingAnchor: true },
        { id: uid(), label: 'Option A', numericValue: 50 }
      ]
    };
    setData((prev) => ({ ...prev, rounds: [...prev.rounds, nr] }));
    setActiveRoundId(nr.id);
  };

  const deleteRound = (roundId: string): void => {
    if (data.rounds.length <= 1) return;
    const next = data.rounds.filter((r) => r.id !== roundId);
    setData((prev) => ({ ...prev, rounds: next }));
    if (activeRoundId === roundId) {
      setActiveRoundId(next[0].id);
    }
  };

  const addItem = (roundId: string): void => {
    const newItem: ScaleItem = {
      id: uid(),
      label: '',
      numericValue: 0
    };
    updateRound(roundId, (r) => ({ ...r, items: [...r.items, newItem] }));
  };

  const updateItem = (
    roundId: string,
    itemId: string,
    updater: (it: ScaleItem) => ScaleItem
  ): void => {
    updateRound(roundId, (r) => ({
      ...r,
      items: r.items.map((it) => (it.id === itemId ? updater(it) : it))
    }));
  };

  const setAnchorItem = (roundId: string, anchorId: string): void => {
    updateRound(roundId, (r) => ({
      ...r,
      items: r.items.map((it) => ({
        ...it,
        isStartingAnchor: it.id === anchorId
      }))
    }));
  };

  const removeItem = (roundId: string, itemId: string): void => {
    updateRound(roundId, (r) => {
      if (r.items.length <= 2) return r;
      const filtered = r.items.filter((it) => it.id !== itemId);
      if (!filtered.some((it) => it.isStartingAnchor) && filtered[0]) {
        filtered[0] = { ...filtered[0], isStartingAnchor: true };
      }
      return { ...r, items: filtered };
    });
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

  const handleSave = async (): Promise<void> => {
    setError(null);
    if (!title.trim()) {
      setError('Bitte gib einen Quiz-Titel ein.');
      return;
    }

    const sanitizedData: ScaleQuizData = {
      ...data,
      rounds: data.rounds.map((r) => ({
        ...r,
        items: r.items.map((it) => ({
          ...it,
          numericValue: Number.isFinite(it.numericValue) ? it.numericValue : 0
        }))
      }))
    };

    setSaving(true);
    try {
      const saved = await window.quizApi.saveQuiz({
        id: existing?.id,
        title: title.trim(),
        description: description.trim(),
        author: author.trim(),
        coverMediaId: coverMedia?.id ?? null,
        config: sanitizedData
      });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  const sortedPreview = activeRound
    ? [...activeRound.items].sort((a, b) => a.numericValue - b.numericValue)
    : [];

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
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Höher oder Tiefer — Skala-Editor
            </span>
            <h1 className="text-lg font-bold text-white">
              {title || 'Neues Einordnen-Quiz'}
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
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500 disabled:opacity-50"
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
        {/* Left: Metadata & Items */}
        <div className="space-y-6 overflow-y-auto border-r border-slate-800 p-6 lg:col-span-8">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Quiz-Titel *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="z. B. Wer schätzt besser? — Einordnen Spezial"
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
              <label className="mb-1 block text-xs font-medium text-rose-400">
                Standard-Leben pro Skala
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={data.settings?.defaultLives ?? 3}
                onChange={(e) =>
                  setData((prev) => ({
                      ...prev,
                      settings: {
                        defaultLives: Math.max(
                          1,
                          Math.min(10, Number(e.target.value) || 3)
                        ),
                        showPlacedValues: prev.settings?.showPlacedValues ?? true,
                        turnTimerSeconds: prev.settings?.turnTimerSeconds ?? 30,
                        randomizeCrowdOrder:
                          prev.settings?.randomizeCrowdOrder ?? true
                      }
                    }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-rose-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-emerald-400">
                  Werte auf der Skala anzeigen
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-slate-200">
                  <span>
                    Werte eingeordneter Optionen im Publikum zeigen (Start-Referenz wird immer gezeigt)
                  </span>
                  <input
                    type="checkbox"
                    checked={data.settings?.showPlacedValues ?? true}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        settings: {
                          defaultLives: prev.settings?.defaultLives ?? 3,
                          showPlacedValues: e.target.checked,
                          turnTimerSeconds: prev.settings?.turnTimerSeconds ?? 30,
                          randomizeCrowdOrder:
                            prev.settings?.randomizeCrowdOrder ?? true
                        }
                      }))
                    }
                    className="h-4 w-4 accent-emerald-500"
                  />
                </label>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-amber-400">
                  Zug-Timer (Sekunden)
                </label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  placeholder="z. B. 30"
                  value={data.settings?.turnTimerSeconds ?? ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? null : Number(e.target.value);
                    setData((prev) => ({
                      ...prev,
                      settings: {
                        defaultLives: prev.settings?.defaultLives ?? 3,
                        showPlacedValues: prev.settings?.showPlacedValues ?? true,
                        turnTimerSeconds: val && val > 0 ? val : null,
                        randomizeCrowdOrder:
                          prev.settings?.randomizeCrowdOrder ?? true
                      }
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-amber-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-sky-400">
                  Reihenfolge im Publikum
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-slate-200">
                  <span>
                    Optionen im Publikums-Pool zufällig mischen (verhindert Lösungs-Hinweise durch Eingabereihenfolge)
                  </span>
                  <input
                    type="checkbox"
                    checked={data.settings?.randomizeCrowdOrder ?? true}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        settings: {
                          defaultLives: prev.settings?.defaultLives ?? 3,
                          showPlacedValues: prev.settings?.showPlacedValues ?? true,
                          turnTimerSeconds: prev.settings?.turnTimerSeconds ?? 30,
                          randomizeCrowdOrder: e.target.checked
                        }
                      }))
                    }
                    className="h-4 w-4 accent-sky-500"
                  />
                </label>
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
          </div>

          {/* Round Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {data.rounds.map((r, idx) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveRoundId(r.id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  activeRound?.id === r.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                Skala {idx + 1}: {r.title || 'Unbenannt'}
              </button>
            ))}
            <button
              type="button"
              onClick={addRound}
              className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-700 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:border-emerald-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Weitere Skala
            </button>
          </div>

          {activeRound && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">
                  Skala-Konfiguration
                </h2>
                {data.rounds.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteRound(activeRound.id)}
                    className="inline-flex items-center gap-1 text-xs text-rose-400 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Diese Skala löschen
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-slate-400">
                    Frage / Thema der Skala
                  </label>
                  <input
                    type="text"
                    value={activeRound.title}
                    onChange={(e) =>
                      updateRound(activeRound.id, (r) => ({
                        ...r,
                        title: e.target.value
                      }))
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Einheit (z. B. kcal, Mio.)
                  </label>
                  <input
                    type="text"
                    value={activeRound.unit ?? ''}
                    onChange={(e) =>
                      updateRound(activeRound.id, (r) => ({
                        ...r,
                        unit: e.target.value
                      }))
                    }
                    placeholder="optional"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div />

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-sky-400">
                    Beschriftung LINKS / NIEDRIG (low)
                  </label>
                  <input
                    type="text"
                    value={activeRound.bottomLabel}
                    onChange={(e) =>
                      updateRound(activeRound.id, (r) => ({
                        ...r,
                        bottomLabel: e.target.value
                      }))
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-emerald-400">
                    Beschriftung RECHTS / HOCH (high)
                  </label>
                  <input
                    type="text"
                    value={activeRound.topLabel}
                    onChange={(e) =>
                      updateRound(activeRound.id, (r) => ({
                        ...r,
                        topLabel: e.target.value
                      }))
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Einzuordnende Optionen ({activeRound.items.length}) —{' '}
                    {(data.settings?.randomizeCrowdOrder ?? true)
                      ? 'Im Publikum zufällig gemischt'
                      : 'Zugreihenfolge'}
                  </p>
                  <button
                    type="button"
                    onClick={() => addItem(activeRound.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-600/30"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Option hinzufügen
                  </button>
                </div>

                {activeRound.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 items-center">
                      <span className="text-xs font-bold text-slate-500 sm:col-span-1">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) =>
                          updateItem(activeRound.id, item.id, (it) => ({
                            ...it,
                            label: e.target.value
                          }))
                        }
                        placeholder="Bezeichnung (z. B. Mount Everest)"
                        className={`rounded-lg border bg-slate-900 px-3 py-1.5 text-sm text-white sm:col-span-5 ${
                          item.label.trim()
                            ? 'border-slate-700'
                            : 'border-amber-500/60'
                        }`}
                      />
                      <input
                        type="number"
                        step="any"
                        value={item.numericValue}
                        onChange={(e) =>
                          updateItem(activeRound.id, item.id, (it) => ({
                            ...it,
                            numericValue: Number(e.target.value)
                          }))
                        }
                        placeholder="Zahlenwert"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-bold text-emerald-300 sm:col-span-2"
                      />
                      <input
                        type="text"
                        value={item.displayValue ?? ''}
                        onChange={(e) =>
                          updateItem(activeRound.id, item.id, (it) => ({
                            ...it,
                            displayValue: e.target.value
                          }))
                        }
                        placeholder="Anzeige (optional)"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 sm:col-span-2"
                      />
                      <div className="flex items-center justify-end gap-1.5 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => setAnchorItem(activeRound.id, item.id)}
                          title="Als Start-Anker auf der Skala setzen"
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            item.isStartingAnchor
                              ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          <Anchor className="h-3 w-3" />
                          Start
                        </button>
                        {activeRound.items.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeItem(activeRound.id, item.id)}
                            className="rounded-lg p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <MediaPicker
                      label="Options-Bild hochladen (wird auf der Karte angezeigt)"
                      allowedTypes={['image']}
                      compact
                      asset={item.mediaId ? (mediaMap[item.mediaId] ?? null) : null}
                      onChange={(asset) => {
                        const id = registerMedia(asset);
                        updateItem(activeRound.id, item.id, (it) => ({
                          ...it,
                          mediaId: id
                        }));
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Live True Scale Preview */}
        <div className="overflow-y-auto bg-slate-900/40 p-6 lg:col-span-4">
          <div className="mb-4 flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">
              Vorschau: Wahre Reihenfolge
            </h3>
          </div>

          {activeRound && (
            <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
              <div className="rounded-lg bg-sky-500/15 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wider text-sky-300">
                ◀ 1. {activeRound.bottomLabel} (low)
              </div>

              <div className="space-y-1.5 py-2">
                {sortedPreview.map((it, idx) => (
                  <div
                    key={it.id}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      it.isStartingAnchor
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                        : 'border-slate-800 bg-slate-900 text-slate-200'
                    }`}
                  >
                    <span className="truncate font-medium">
                      <strong className="mr-1.5 text-rose-400">#{idx + 1}</strong>
                      {it.isStartingAnchor ? '⚓ ' : ''}
                      {it.label || 'Unbenannt'}
                    </span>
                    <span className="ml-2 shrink-0 font-bold text-emerald-300">
                      {formatScaleValue(it, activeRound.unit)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wider text-emerald-300">
                ▶ {sortedPreview.length}. {activeRound.topLabel} (high)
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

