import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Users, X } from 'lucide-react';
import type { SavedPlayer } from '@shared/schema';

const AVATAR_OPTIONS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🦉', '🐲', '🤖', '👑', '⚡'];
const COLOR_OPTIONS = [
  '#38bdf8',
  '#f472b6',
  '#34d399',
  '#fbbf24',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
  '#f97316'
];

interface PlayersModalProps {
  onClose: () => void;
  onUpdated?: (players: SavedPlayer[]) => void;
}

export const PlayersModal: React.FC<PlayersModalProps> = ({
  onClose,
  onUpdated
}) => {
  const [players, setPlayers] = useState<SavedPlayer[]>([]);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0]);
  const [color, setColor] = useState(COLOR_OPTIONS[0]);

  const reload = async (): Promise<void> => {
    const list = await window.quizApi.listPlayers();
    setPlayers(list);
    onUpdated?.(list);
  };

  useEffect(() => {
    void reload();
  }, []);

  const handleAdd = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!name.trim()) return;
    await window.quizApi.savePlayer({ name: name.trim(), avatar, color });
    setName('');
    const nextIdx = (players.length + 1) % AVATAR_OPTIONS.length;
    setAvatar(AVATAR_OPTIONS[nextIdx]);
    setColor(COLOR_OPTIONS[(players.length + 1) % COLOR_OPTIONS.length]);
    await reload();
  };

  const handleDelete = async (id: string): Promise<void> => {
    await window.quizApi.deletePlayer(id);
    await reload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-white">Gespeicherte Spieler</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <form onSubmit={(e) => void handleAdd(e)} className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Neuen Stammspieler anlegen
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Spielername eingeben…"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!name.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Hinzufügen
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_OPTIONS.map((emo) => (
                  <button
                    key={emo}
                    type="button"
                    onClick={() => setAvatar(emo)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg text-base transition ${
                      avatar === emo
                        ? 'bg-indigo-600/40 ring-2 ring-indigo-400'
                        : 'bg-slate-800 hover:bg-slate-700'
                    }`}
                  >
                    {emo}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-6 w-6 rounded-full transition ${
                      color === c ? 'scale-110 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </form>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Spieler-Pool ({players.length})
            </p>
            {players.length === 0 ? (
              <p className="rounded-xl border border-slate-800/80 py-6 text-center text-sm text-slate-500">
                Noch keine Spieler gespeichert.
              </p>
            ) : (
              players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span
                      style={{ backgroundColor: `${p.color}25`, borderColor: p.color }}
                      className="flex h-9 w-9 items-center justify-center rounded-full border text-lg"
                    >
                      {p.avatar}
                    </span>
                    <span className="font-medium text-slate-100">{p.name}</span>
                  </div>
                  <button
                    onClick={() => void handleDelete(p.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title="Spieler löschen"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

