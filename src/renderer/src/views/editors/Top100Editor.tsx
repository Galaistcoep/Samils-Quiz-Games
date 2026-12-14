import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ListOrdered,
  Plus,
  Save,
  Trash2
} from 'lucide-react';
import {
  analyzeQuizCompleteness,
  type MediaAssetRef,
  type QuizDocument,
  type Top100Entry,
  type Top100List,
  type Top100QuizData
} from '@shared/schema';
import { MediaPicker } from '../../components/media/MediaPicker';
import {
  UnsavedChangesModal,
  serializeEditorSnapshot
} from '../../components/UnsavedChangesModal';
import { calculateTop100Points } from '../../engine/top100-engine';

function uid(): string {
  return crypto.randomUUID();
}

function renumberItems(items: Top100Entry[]): Top100Entry[] {
  return items.slice(0, 100).map((item, idx) => ({
    ...item,
    rank: idx + 1
  }));
}

function createDefaultList(index = 1): Top100List {
  return {
    id: uid(),
    title: `Top 100 Liste ${index}`,
    subtitle: '',
    reversePoints: false,
    items: [
      { id: uid(), rank: 1, label: 'Platz 1 Eintrag' },
      { id: uid(), rank: 2, label: 'Platz 2 Eintrag' },
      { id: uid(), rank: 3, label: 'Platz 3 Eintrag' }
    ]
  };
}

function createDefaultTop100Data(): Top100QuizData {
  return {
    mode: 'top_100',
    settings: {
      guessesPerPlayer: 10,
      showWrongGuessesByDefault: true
    },
    lists: [createDefaultList(1)]
  };
}

export function parseBulkTop100Lines(rawText: string): Top100Entry[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const parsed: Top100Entry[] = [];
  for (const line of lines) {
    if (parsed.length >= 100) break;

    let cleaned = line;
    const prefixMatch = line.match(
      /^\s*(?:#(\d{1,3})\s*[.):\-–]?\s*|(\d{1,3})\s*[.):\-–\t]\s*)(.+)$/
    );
    if (prefixMatch) {
      const rankNum = Number(prefixMatch[1] ?? prefixMatch[2]);
      if (rankNum >= 1 && rankNum <= 100) {
        cleaned = prefixMatch[3].trim();
      }
    }

    const parts = cleaned.split(/\s*\|\s*|\t+/);
    const label = (parts[0] ?? '').trim();
    const detail = parts.slice(1).join(' ').trim();
    if (!label) continue;

    parsed.push({
      id: uid(),
      rank: parsed.length + 1,
      label,
      ...(detail ? { detail } : {})
    });
  }

  return parsed;
}

interface Top100EditorProps {
  existing: QuizDocument | null;
  onCancel: () => void;
  onSaved: (saved: QuizDocument) => void;
}

export const Top100Editor: React.FC<Top100EditorProps> = ({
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

  const [data, setData] = useState<Top100QuizData>(
    existing?.config.mode === 'top_100'
      ? structuredClone(existing.config)
      : createDefaultTop100Data()
  );

  const [activeListId, setActiveListId] = useState<string>(
    data.lists[0]?.id ?? ''
  );
  const [bulkText, setBulkText] = useState('');
  const [showBulkImporter, setShowBulkImporter] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeList =
    data.lists.find((l) => l.id === activeListId) ?? data.lists[0];

  const updateList = (
    listId: string,
    updater: (list: Top100List) => Top100List
  ): void => {
    setData((prev) => ({
      ...prev,
      lists: prev.lists.map((l) => (l.id === listId ? updater(l) : l))
    }));
  };

  const addList = (): void => {
    const nextList = createDefaultList(data.lists.length + 1);
    setData((prev) => ({ ...prev, lists: [...prev.lists, nextList] }));
    setActiveListId(nextList.id);
  };

  const duplicateList = (list: Top100List): void => {
    const copy: Top100List = {
      ...structuredClone(list),
      id: uid(),
      title: `${list.title} (Kopie)`,
      items: list.items.map((it) => ({ ...it, id: uid() }))
    };
    setData((prev) => ({ ...prev, lists: [...prev.lists, copy] }));
    setActiveListId(copy.id);
  };

  const deleteList = (listId: string): void => {
    if (data.lists.length <= 1) return;
    const next = data.lists.filter((l) => l.id !== listId);
    setData((prev) => ({ ...prev, lists: next }));
    if (activeListId === listId && next[0]) {
      setActiveListId(next[0].id);
    }
  };

  const addEntry = (listId: string): void => {
    updateList(listId, (list) => {
      if (list.items.length >= 100) return list;
      const nextItems = renumberItems([
        ...list.items,
        { id: uid(), rank: list.items.length + 1, label: '' }
      ]);
      return { ...list, items: nextItems };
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

  const padTo100 = (listId: string): void => {
    updateList(listId, (list) => {
      if (list.items.length >= 100) return list;
      const padded = [...list.items];
      while (padded.length < 100) {
        padded.push({
          id: uid(),
          rank: padded.length + 1,
          label: ''
        });
      }
      return { ...list, items: renumberItems(padded) };
    });
  };

  const updateEntry = (
    listId: string,
    entryId: string,
    updater: (entry: Top100Entry) => Top100Entry
  ): void => {
    updateList(listId, (list) => ({
      ...list,
      items: list.items.map((it) => (it.id === entryId ? updater(it) : it))
    }));
  };

  const moveEntry = (listId: string, idx: number, dir: -1 | 1): void => {
    updateList(listId, (list) => {
      const target = idx + dir;
      if (target < 0 || target >= list.items.length) return list;
      const copy = [...list.items];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return { ...list, items: renumberItems(copy) };
    });
  };

  const removeEntry = (listId: string, entryId: string): void => {
    updateList(listId, (list) => {
      if (list.items.length <= 1) return list;
      return {
        ...list,
        items: renumberItems(list.items.filter((it) => it.id !== entryId))
      };
    });
  };

  const applyBulkImport = (replace: boolean): void => {
    if (!activeList) return;
    const imported = parseBulkTop100Lines(bulkText);
    if (imported.length === 0) {
      setError('Keine gültigen Zeilen zum Importieren erkannt.');
      return;
    }
    setError(null);
    updateList(activeList.id, (list) => {
      const combined = replace ? imported : [...list.items, ...imported];
      return {
        ...list,
        items: renumberItems(combined)
      };
    });
    setBulkText('');
    setShowBulkImporter(false);
  };

  const handleSave = async (): Promise<void> => {
    setError(null);
    if (!title.trim()) {
      setError('Bitte gib einen Quiz-Titel ein.');
      return;
    }

    const sanitizedLists: Top100List[] = data.lists.map((list) => {
      const normalizedItems: Top100Entry[] = list.items
        .slice(0, 100)
        .map((it, i) => {
          const cleanAliases = (it.aliases ?? [])
            .map((a) => a.trim())
            .filter((a) => a.length > 0);
          return {
            id: it.id,
            rank: i + 1,
            label: it.label.trim(),
            ...(it.detail?.trim() ? { detail: it.detail.trim() } : {}),
            ...(cleanAliases.length > 0 ? { aliases: cleanAliases } : {})
          };
        });
      return {
        id: list.id,
        title: list.title.trim(),
        ...(list.subtitle?.trim() ? { subtitle: list.subtitle.trim() } : {}),
        reversePoints: list.reversePoints,
        items: normalizedItems
      };
    });

    setSaving(true);
    try {
      const saved = await window.quizApi.saveQuiz({
        id: existing?.id,
        title: title.trim(),
        description: description.trim(),
        author: author.trim(),
        coverMediaId: coverMedia?.id ?? null,
        config: {
          mode: 'top_100',
          settings: {
            guessesPerPlayer: Math.max(
              1,
              Math.min(100, data.settings.guessesPerPlayer)
            ),
            showWrongGuessesByDefault: data.settings.showWrongGuessesByDefault
          },
          lists: sanitizedLists
        }
      });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  const bulkPreviewCount = bulkText.trim()
    ? parseBulkTop100Lines(bulkText).length
    : 0;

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
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Top 100 — Listen-Editor
            </span>
            <h1 className="text-lg font-bold text-white">
              {title || 'Neues Top-100-Quiz'}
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
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-amber-600/25 hover:bg-amber-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving
              ? 'Speichere…'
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
        <div className="border-b border-rose-500/30 bg-rose-950/60 px-6 py-2.5 text-xs font-semibold text-rose-200">
          {error}
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar: Quiz Metadata + Settings + Lists */}
        <aside className="flex w-80 shrink-0 flex-col gap-5 overflow-y-auto border-r border-slate-800 bg-slate-900/40 p-5">
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Quiz-Infos
            </h2>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Quiz-Titel (z. B. Top 100 Party-Abend)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kurze Beschreibung (optional)…"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Autor (optional)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
            <MediaPicker
              label="Cover-Bild (optional)"
              allowedTypes={['image']}
              asset={coverMedia}
              onChange={(asset) => setCoverMedia(asset)}
            />
          </div>

          {/* Game Settings */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Spielregeln
            </h3>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-300">
                Tipps pro Spieler / Liste
              </span>
              <input
                type="number"
                min={1}
                max={100}
                value={data.settings.guessesPerPlayer}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      guessesPerPlayer: Math.max(
                        1,
                        Math.min(100, Number(e.target.value) || 1)
                      )
                    }
                  }))
                }
                className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-center text-xs font-bold text-amber-300 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 pt-1">
              <span className="text-xs text-slate-300">
                Fehlversuche im Publikum zeigen
              </span>
              <input
                type="checkbox"
                checked={data.settings.showWrongGuessesByDefault}
                onChange={(e) =>
                  setData((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      showWrongGuessesByDefault: e.target.checked
                    }
                  }))
                }
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          </div>

          {/* Multi-List Switcher */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Top-100-Listen ({data.lists.length})
              </h2>
              <button
                type="button"
                onClick={addList}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30"
              >
                <Plus className="h-3.5 w-3.5" />
                Neue Liste
              </button>
            </div>

            <div className="space-y-1.5">
              {data.lists.map((lst, idx) => {
                const isSelected = lst.id === activeList?.id;
                const missingCount =
                  (lst.title.trim() ? 0 : 1) +
                  (lst.items.length === 0 ? 1 : 0) +
                  lst.items.filter((it) => !it.label.trim()).length;
                return (
                  <div
                    key={lst.id}
                    className={`group flex items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                      isSelected
                        ? 'border-amber-500/60 bg-amber-500/15'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveListId(lst.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-bold text-white">
                        {idx + 1}. {lst.title || 'Unbenannt'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="text-slate-400">
                          {lst.items.length}/100 Einträge
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold ${
                            lst.reversePoints
                              ? 'bg-purple-500/20 text-purple-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {lst.reversePoints
                            ? '#1 = 1 Pkt.'
                            : `#1 = ${Math.max(1, lst.items.length)} Pkt.`}
                        </span>
                        {missingCount > 0 && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-300">
                            {missingCount} offen
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => duplicateList(lst)}
                        title="Liste duplizieren"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {data.lists.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteList(lst.id)}
                          title="Liste löschen"
                          className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Content: Active Top 100 List Editor */}
        {activeList && (
          <main className="flex min-w-0 flex-1 flex-col overflow-y-auto p-6">
            <div className="mx-auto w-full max-w-4xl space-y-5">
              {/* List Header & Scoring Direction */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex-1 min-w-[240px] space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                      <ListOrdered className="h-4 w-4" />
                      <span>Kategorie / Listen-Details</span>
                    </div>
                    <input
                      type="text"
                      value={activeList.title}
                      onChange={(e) =>
                        updateList(activeList.id, (l) => ({
                          ...l,
                          title: e.target.value
                        }))
                      }
                      placeholder="Kategorie (z. B. Top 100 Filme bei IMDb)"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm font-bold text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={activeList.subtitle ?? ''}
                      onChange={(e) =>
                        updateList(activeList.id, (l) => ({
                          ...l,
                          subtitle: e.target.value
                        }))
                      }
                      placeholder="Untertitel / Quelle (optional)"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Reverse Points Selector */}
                <div className="border-t border-slate-800 pt-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-300">
                    <ArrowUpDown className="h-3.5 w-3.5 text-amber-400" />
                    Punkte-Richtung für diese Liste:
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateList(activeList.id, (l) => ({
                          ...l,
                          reversePoints: false
                        }))
                      }
                      className={`rounded-xl border px-4 py-3 text-left transition ${
                        !activeList.reversePoints
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-bold">
                        Standard: Platz 1 = {activeList.items.length} Pkt.
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-80">
                        Platz 1 bringt die meisten Punkte, Platz {activeList.items.length} bringt 1 Pkt.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateList(activeList.id, (l) => ({
                          ...l,
                          reversePoints: true
                        }))
                      }
                      className={`rounded-xl border px-4 py-3 text-left transition ${
                        activeList.reversePoints
                          ? 'border-purple-400 bg-purple-500/15 text-white'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-bold">
                        Umgekehrt: Platz 1 = 1 Pkt.
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-80">
                        Seltene/tiefere Treffer lohnen sich: Platz {activeList.items.length} bringt{' '}
                        {activeList.items.length} Pkt.
                      </p>
                    </button>
                  </div>
                </div>
              </div>

              {/* Bulk Paste Importer */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <ClipboardPaste className="h-4 w-4 text-sky-400" />
                      Schnell-Import (Liste einfügen)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Bis zu 100 Zeilen auf einmal einfügen (z. B. „1. Minecraft | 300 Mio.“)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBulkImporter((v) => !v)}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-700"
                  >
                    {showBulkImporter ? 'Einklappen' : 'Text einfügen öffnen'}
                  </button>
                </div>

                {showBulkImporter && (
                  <div className="mt-3 space-y-2.5 border-t border-slate-800 pt-3">
                    <textarea
                      rows={6}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={
                        '1. Erster Eintrag | Optionale Zusatzinfo\n2. Zweiter Eintrag\n3. Dritter Eintrag'
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 placeholder-slate-600 focus:border-sky-500 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">
                        Erkannt: <strong>{bulkPreviewCount}</strong> Einträge (max. 100 pro Liste)
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={bulkPreviewCount === 0}
                          onClick={() => applyBulkImport(false)}
                          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                        >
                          Anhängen
                        </button>
                        <button
                          type="button"
                          disabled={bulkPreviewCount === 0}
                          onClick={() => applyBulkImport(true)}
                          className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 disabled:opacity-40"
                        >
                          Liste ersetzen
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Entries List */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Einträge ({activeList.items.length} / 100)
                  </h3>
                  <div className="flex items-center gap-2">
                    {activeList.items.length < 100 && (
                      <button
                        type="button"
                        onClick={() => padTo100(activeList.id)}
                        className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                      >
                        Auf 100 Plätze auffüllen
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={activeList.items.length >= 100}
                      onClick={() => addEntry(activeList.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Eintrag hinzufügen
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {activeList.items.map((item, idx) => {
                    const pts = calculateTop100Points(
                      idx + 1,
                      activeList.items.length,
                      activeList.reversePoints
                    );
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800/90 bg-slate-950/70 px-3 py-2"
                      >
                        <span className="w-10 shrink-0 rounded-lg bg-slate-900 py-1 text-center text-xs font-black text-white">
                          #{idx + 1}
                        </span>
                        <span className="w-16 shrink-0 rounded-lg bg-amber-500/15 py-1 text-center text-[11px] font-bold text-amber-300">
                          {pts} Pkt.
                        </span>

                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) =>
                            updateEntry(activeList.id, item.id, (it) => ({
                              ...it,
                              label: e.target.value
                            }))
                          }
                          placeholder={`Name auf Platz ${idx + 1}`}
                          className={`min-w-[160px] flex-[2] rounded-lg border bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none ${
                            item.label.trim()
                              ? 'border-slate-700'
                              : 'border-amber-500/60'
                          }`}
                        />

                        <input
                          type="text"
                          value={item.detail ?? ''}
                          onChange={(e) =>
                            updateEntry(activeList.id, item.id, (it) => ({
                              ...it,
                              detail: e.target.value
                            }))
                          }
                          placeholder="Info (optional)"
                          className="min-w-[110px] flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                        />

                        <input
                          type="text"
                          value={(item.aliases ?? []).join(', ')}
                          onChange={(e) =>
                            updateEntry(activeList.id, item.id, (it) => ({
                              ...it,
                              aliases: e.target.value
                                .split(',')
                                .map((s) => s.trimStart())
                            }))
                          }
                          placeholder="Aliase (Komma)"
                          title="Alternative Suchbegriffe, durch Komma getrennt"
                          className="min-w-[110px] flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 placeholder-slate-600 focus:border-amber-500 focus:outline-none"
                        />

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveEntry(activeList.id, idx, -1)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeList.items.length - 1}
                            onClick={() => moveEntry(activeList.id, idx, 1)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={activeList.items.length <= 1}
                            onClick={() => removeEntry(activeList.id, item.id)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </main>
        )}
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
