import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  ListOrdered,
  Search,
  Sparkles,
  Trophy,
  X,
  XCircle
} from 'lucide-react';
import type { Top100SessionState } from '@shared/game-state';
import {
  finishCurrentTop100List,
  getRemainingGuessesByPlayer,
  searchTop100Entries,
  startNextTop100List,
  submitTop100CorrectGuess,
  submitTop100WrongGuess,
  toggleTop100DetailsOnCrowd,
  toggleTop100WrongGuessesOnCrowd
} from '../../engine/top100-engine';
import { useSessionStore } from '../../store/use-session-store';

interface Props {
  session: Top100SessionState;
}

export const Top100Moderator: React.FC<Props> = ({ session }) => {
  const updateSession = useSessionStore((s) => s.updateSession);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const currentList = session.data.lists[session.listIndex];
  const activePlayer = session.players[session.activePlayerIndex] ?? null;

  const remainingByPlayer = useMemo(
    () => getRemainingGuessesByPlayer(session),
    [session]
  );

  const searchMatches = useMemo(() => {
    if (!currentList) return [];
    return searchTop100Entries(
      currentList,
      searchQuery,
      session.guessedByEntryId
    );
  }, [currentList, searchQuery, session.guessedByEntryId]);

  const unguessedMatches = useMemo(
    () => searchMatches.filter((m) => !m.alreadyGuessed),
    [searchMatches]
  );

  if (session.phase === 'LIST_SUMMARY') {
    const results = session.lastListResults ?? [];
    return (
      <div className="mx-auto mt-6 max-w-2xl rounded-3xl border border-amber-500/30 bg-slate-900 p-8 text-center shadow-2xl">
        <Sparkles className="mx-auto mb-3 h-12 w-12 text-amber-400" />
        <h2 className="text-2xl font-extrabold text-white">
          Liste „{currentList?.title}“ abgeschlossen!
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {Object.keys(session.guessedByEntryId).length} von{' '}
          {currentList?.items.length ?? 0} Plätzen gefunden •{' '}
          {session.wrongGuesses.length} Fehlversuche
        </p>

        {results.length > 0 && (
          <div className="mt-5 space-y-2 text-left">
            {results.map((entry) => (
              <div
                key={entry.playerId}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">{entry.avatar}</span>
                  <div>
                    <p className="text-sm font-bold text-white">
                      {entry.playerName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      ✓ {entry.hits} Treffer • ✗ {entry.misses} Fehlversuche
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-300">
                    <Trophy className="h-3.5 w-3.5" />+{entry.listPoints} Pkt.
                  </span>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Gesamt: {entry.totalScore} Pkt.
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={() => {
            setSearchQuery('');
            updateSession(
              (prev) =>
                prev.mode === 'top_100' ? startNextTop100List(prev) : prev,
              { sfx: 'reveal' }
            );
          }}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-6 py-3 text-sm font-bold text-white hover:bg-amber-500"
        >
          Nächste Top-100-Liste starten (zufälliger Startspieler)
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (!currentList) return null;

  const listSize = currentList.items.length;
  const revealedCount = Object.keys(session.guessedByEntryId).length;
  const minPtsLabel = currentList.reversePoints
    ? `#1 = 1 Pkt. → #${listSize} = ${listSize} Pkt.`
    : `#1 = ${listSize} Pkt. → #${listSize} = 1 Pkt.`;

  const handleSelectEntry = (entryId: string): void => {
    updateSession(
      (prev) =>
        prev.mode === 'top_100'
          ? submitTop100CorrectGuess(prev, entryId)
          : prev,
      { sfx: 'correct' }
    );
    setSearchQuery('');
    searchInputRef.current?.focus();
  };

  const handleSaveWrongGuess = (): void => {
    const raw = searchQuery.trim();
    updateSession(
      (prev) =>
        prev.mode === 'top_100' ? submitTop100WrongGuess(prev, raw) : prev,
      { sfx: 'wrong' }
    );
    setSearchQuery('');
    searchInputRef.current?.focus();
  };

  const handleSearchKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ): void => {
    if (e.key === 'Escape') {
      setSearchQuery('');
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (unguessedMatches.length === 1) {
        handleSelectEntry(unguessedMatches[0].entry.id);
      } else if (unguessedMatches.length === 0 && searchQuery.trim().length > 0) {
        handleSaveWrongGuess();
      }
    }
  };

  const handleFinishListNow = (): void => {
    const totalTurns = session.players.length * session.guessesPerPlayer;
    if (
      session.turnsCompletedInCurrentList < totalTurns &&
      !window.confirm(
        'Aktuelle Liste wirklich vorzeitig abschließen und zur Auswertung wechseln?'
      )
    ) {
      return;
    }
    setSearchQuery('');
    updateSession(
      (prev) =>
        prev.mode === 'top_100' ? finishCurrentTop100List(prev) : prev,
      { sfx: 'reveal' }
    );
  };

  const playerLookup = Object.fromEntries(session.players.map((p) => [p.id, p]));

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4">
      {/* Top Info & Crowd Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-300">
            <ListOrdered className="h-3.5 w-3.5" />
            Liste {session.listIndex + 1}/{session.data.lists.length}
          </span>
          <span className="rounded-xl bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-300">
            Tipp-Runde {session.guessRound}/{session.guessesPerPlayer}
          </span>
          <span
            className={`rounded-xl px-3 py-1 text-xs font-bold ${
              currentList.reversePoints
                ? 'bg-purple-500/20 text-purple-300'
                : 'bg-emerald-500/20 text-emerald-300'
            }`}
          >
            {minPtsLabel}
          </span>
          <span className="rounded-xl bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">
            Treffer: <strong>{revealedCount}</strong>/{listSize}
          </span>
          <h2 className="text-base font-extrabold text-white">
            {currentList.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              updateSession((prev) =>
                prev.mode === 'top_100'
                  ? toggleTop100DetailsOnCrowd(prev)
                  : prev
              )
            }
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              session.showDetailsOnCrowd
                ? 'border-sky-500/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
            title="Sichtbarkeit der Zusatzinfos (Info-Feld) im Spieler-/Publikums-Fenster umschalten"
          >
            {session.showDetailsOnCrowd ? (
              <>
                <Eye className="h-4 w-4 text-sky-300" />
                Zusatzinfos im Publikum: AN
              </>
            ) : (
              <>
                <EyeOff className="h-4 w-4 text-slate-400" />
                Zusatzinfos im Publikum: AUS
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              updateSession((prev) =>
                prev.mode === 'top_100'
                  ? toggleTop100WrongGuessesOnCrowd(prev)
                  : prev
              )
            }
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              session.showWrongGuessesOnCrowd
                ? 'border-rose-500/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
            title="Sichtbarkeit der Fehlversuche im Spieler-/Publikums-Fenster umschalten"
          >
            {session.showWrongGuessesOnCrowd ? (
              <>
                <Eye className="h-4 w-4 text-rose-300" />
                Fehlversuche im Publikum: AN
              </>
            ) : (
              <>
                <EyeOff className="h-4 w-4 text-slate-400" />
                Fehlversuche im Publikum: AUS
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleFinishListNow}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
          >
            <Flag className="h-3.5 w-3.5" />
            Liste abschließen
          </button>
        </div>
      </div>

      {/* Turn Banner & Player Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        {activePlayer && (
          <div className="flex items-center gap-3">
            <span
              style={{
                backgroundColor: `${activePlayer.color}25`,
                borderColor: activePlayer.color
              }}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 text-2xl"
            >
              {activePlayer.avatar}
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Aktuell am Zug (noch {remainingByPlayer[activePlayer.id] ?? 0} Tipps)
              </p>
              <p className="text-lg font-extrabold text-white">
                {activePlayer.name}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {session.players.map((p, idx) => {
            const isTurn = idx === session.activePlayerIndex;
            const isStarter = p.id === session.firstGuesserPlayerId;
            const rem = remainingByPlayer[p.id] ?? 0;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  updateSession((prev) =>
                    prev.mode === 'top_100'
                      ? { ...prev, activePlayerIndex: idx }
                      : prev
                  )
                }
                title="Klicken, um diesen Spieler manuell an den Zug zu setzen"
                className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition ${
                  isTurn
                    ? 'border-amber-400 bg-amber-500/20 text-white shadow'
                    : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="text-base">{p.avatar}</span>
                <div className="text-xs leading-tight">
                  <p className="font-bold">
                    {p.name}
                    {isStarter && (
                      <span className="ml-1 text-[10px] font-normal text-amber-300">
                        (Start)
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {rem}/{session.guessesPerPlayer} übrig •{' '}
                    <strong className="text-amber-300">{p.score} Pkt.</strong>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Search & Wrong-Guess Input Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Tipp eingeben & Liste durchsuchen (Name, #Platz oder Alias)…"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-9 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
              className="absolute right-2.5 top-2.5 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Suche leeren"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleSaveWrongGuess}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
            searchQuery.trim() && unguessedMatches.length === 0
              ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30 hover:bg-rose-500'
              : 'border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
          }`}
        >
          <XCircle className="h-4 w-4" />
          {searchQuery.trim()
            ? `„${searchQuery.trim()}“ als Fehlversuch speichern (0 Pkt.)`
            : 'Als Fehlversuch speichern (0 Pkt.)'}
        </button>

        {searchQuery.trim() && (
          <span className="text-xs text-slate-400">
            {unguessedMatches.length === 1
              ? '1 offener Treffer — Enter zum Einloggen'
              : `${unguessedMatches.length} offene Treffer${
                  unguessedMatches.length === 0 ? ' — Enter für Fehlversuch' : ''
                }`}
          </span>
        )}
      </div>

      {/* Main Workspace: Clickable Top 100 Grid + Wrong Guesses Log */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 xl:col-span-9">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {searchQuery.trim()
                ? `Suchergebnisse (${searchMatches.length} / ${listSize})`
                : `Alle Plätze klickbar (${listSize} Einträge)`}
            </h3>
            <span className="text-[11px] text-slate-500">
              Klick auf einen offenen Platz vergibt sofort Punkte an{' '}
              <strong className="text-slate-300">
                {activePlayer?.name ?? 'den Spieler'}
              </strong>
            </span>
          </div>

          {searchMatches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 py-10 text-center">
              <p className="text-sm font-semibold text-slate-300">
                Kein passender Eintrag für „{searchQuery.trim()}“ in der Liste gefunden.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Drücke <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">Enter</kbd> oder
                klicke oben auf „Als Fehlversuch speichern“.
              </p>
            </div>
          ) : (
            <div className="grid max-h-[54vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {searchMatches.map(({ entry, alreadyGuessed, points }) => {
                const guessInfo = session.guessedByEntryId[entry.id];
                const guesser = guessInfo
                  ? playerLookup[guessInfo.playerId]
                  : null;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    disabled={alreadyGuessed}
                    onClick={() => handleSelectEntry(entry.id)}
                    className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                      alreadyGuessed
                        ? 'cursor-not-allowed border-emerald-500/40 bg-emerald-950/35 opacity-80'
                        : 'border-slate-800 bg-slate-950/80 hover:border-amber-400/70 hover:bg-amber-500/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-black ${
                          alreadyGuessed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-amber-300'
                        }`}
                      >
                        #{entry.rank}
                      </span>
                      <span className="text-[11px] font-bold text-slate-400">
                        +{points} Pkt.
                      </span>
                    </div>

                    <div className="mt-1.5 min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {entry.label.trim() || `(Platz #${entry.rank} – leer)`}
                      </p>
                      {entry.detail && (
                        <p className="truncate text-[10px] text-slate-400">
                          {entry.detail}
                        </p>
                      )}
                    </div>

                    {alreadyGuessed && guessInfo && (
                      <div className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {guesser ? `${guesser.avatar} ${guesser.name}` : 'Erraten'}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Wrong Guesses Sidebar */}
        <aside className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-4 xl:col-span-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-rose-300">
              Fehlversuche ({session.wrongGuesses.length})
            </h3>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                session.showWrongGuessesOnCrowd
                  ? 'bg-rose-500/20 text-rose-200'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {session.showWrongGuessesOnCrowd
                ? 'Im Publikum sichtbar'
                : 'Im Publikum verborgen'}
            </span>
          </div>

          {session.wrongGuesses.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Noch keine Fehlversuche in dieser Liste.
            </p>
          ) : (
            <div className="max-h-[50vh] space-y-1.5 overflow-y-auto pr-1">
              {[...session.wrongGuesses].reverse().map((miss) => {
                const p = playerLookup[miss.playerId];
                return (
                  <div
                    key={miss.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/20 bg-rose-950/25 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-rose-100">
                        ✗ {miss.text}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {p ? `${p.avatar} ${p.name}` : 'Spieler'} • Runde{' '}
                        {miss.guessRound}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
