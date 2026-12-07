import { describe, expect, it } from 'vitest';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import {
  calculateTop100Points,
  createTop100Session,
  getRemainingGuessesByPlayer,
  searchTop100Entries,
  startNextTop100List,
  submitTop100CorrectGuess,
  submitTop100WrongGuess,
  toggleTop100DetailsOnCrowd,
  toggleTop100WrongGuessesOnCrowd
} from '../src/renderer/src/engine/top100-engine';
import type { Top100QuizData } from '../src/shared/schema';

function makeTopNList(
  id: string,
  title: string,
  count: number,
  reversePoints: boolean
) {
  return {
    id,
    title,
    reversePoints,
    items: Array.from({ length: count }, (_, idx) => ({
      id: `${id}-item-${idx + 1}`,
      rank: idx + 1,
      label: `Eintrag ${idx + 1}`,
      detail: idx === 0 ? 'Büro & Straße' : undefined,
      aliases: idx === 41 ? ['Antwort auf alles'] : undefined
    }))
  };
}

const sampleRoster = [
  { id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' },
  { id: 'p2', name: 'Ben', color: '#f472b6', avatar: '🐼' },
  { id: 'p3', name: 'Clara', color: '#34d399', avatar: '🐸' }
];

describe('Top 100 Engine', () => {
  it('computes normal and reversed points accurately for 100-item and shorter lists', () => {
    expect(calculateTop100Points(1, 100, false)).toBe(100);
    expect(calculateTop100Points(42, 100, false)).toBe(59);
    expect(calculateTop100Points(100, 100, false)).toBe(1);

    expect(calculateTop100Points(1, 100, true)).toBe(1);
    expect(calculateTop100Points(42, 100, true)).toBe(42);
    expect(calculateTop100Points(100, 100, true)).toBe(100);

    expect(calculateTop100Points(1, 25, false)).toBe(25);
    expect(calculateTop100Points(1, 25, true)).toBe(1);
    expect(calculateTop100Points(25, 25, true)).toBe(25);
  });

  it('gives each player 10 guesses per list, tracks remaining guesses, prevents duplicates, and transitions cleanly across lists', () => {
    const quiz: Top100QuizData = {
      mode: 'top_100',
      settings: {
        guessesPerPlayer: 10,
        showWrongGuessesByDefault: true
      },
      lists: [
        makeTopNList('l1', 'Normale Liste', 100, false),
        makeTopNList('l2', 'Umgekehrte Liste', 100, true)
      ]
    };

    // Single rng returning 0 starts with p1 in list 1, then p2 in list 2
    let state = createTop100Session(
      'q1',
      'Top 100 Show',
      quiz,
      {},
      sampleRoster,
      undefined,
      () => 0
    );

    expect(state.phase).toBe('PLAYING');
    expect(state.guessesPerPlayer).toBe(10);
    expect(state.firstGuesserPlayerId).toBe('p1');
    expect(getRemainingGuessesByPlayer(state)).toEqual({
      p1: 10,
      p2: 10,
      p3: 10
    });

    // Public state starts completely empty (0 revealed entries) and never leaks unguessed entries
    const pubStart = toPublicGameState(state);
    expect(pubStart.mode).toBe('top_100');
    if (pubStart.mode === 'top_100') {
      expect(pubStart.revealedEntries).toEqual([]);
      expect('items' in pubStart).toBe(false);
    }

    // Play first round: p1 guesses #1 (100 pts), p2 wrong guess (0 pts), p3 guesses #100 (1 pt)
    state = submitTop100CorrectGuess(state, 'l1-item-1');
    expect(state.players[0].score).toBe(100);
    expect(state.activePlayerIndex).toBe(1);
    expect(getRemainingGuessesByPlayer(state)).toEqual({
      p1: 9,
      p2: 10,
      p3: 10
    });

    // Duplicate click on already-guessed item is ignored without advancing turn or adding score
    const beforeDup = state;
    expect(submitTop100CorrectGuess(state, 'l1-item-1')).toBe(beforeDup);

    state = submitTop100WrongGuess(state, 'Falscher Tipp');
    expect(state.wrongGuesses).toHaveLength(1);
    expect(state.players[1].score).toBe(0);
    expect(state.activePlayerIndex).toBe(2);

    state = submitTop100CorrectGuess(state, 'l1-item-100');
    expect(state.players[2].score).toBe(1);
    expect(state.guessRound).toBe(2);
    expect(state.activePlayerIndex).toBe(0);

    // Crowd state hides wrong guesses when toggled off and sorts revealed entries ascending by rank
    state = toggleTop100WrongGuessesOnCrowd(state);
    const pubHidden = toPublicGameState(state);
    if (pubHidden.mode === 'top_100') {
      expect(pubHidden.showWrongGuessesOnCrowd).toBe(false);
      expect(pubHidden.wrongGuesses).toEqual([]);
      expect(pubHidden.revealedEntries.map((e) => e.rank)).toEqual([1, 100]);
    }

    // Complete remaining 27 turns (total 3 * 10 = 30 turns) -> enters LIST_SUMMARY
    for (let t = 3; t < 30; t += 1) {
      state = submitTop100WrongGuess(state, `Miss ${t}`);
    }
    expect(state.phase).toBe('LIST_SUMMARY');
    expect(state.lastListResults?.find((r) => r.playerId === 'p1')?.listPoints).toBe(100);

    // Start list 2 -> reversed scoring (#1 = 1 pt, #100 = 100 pts) & rotated random starter (p2)
    state = startNextTop100List(state, () => 0);
    expect(state.phase).toBe('PLAYING');
    expect(state.listIndex).toBe(1);
    expect(state.firstGuesserPlayerId).toBe('p2');
    expect(state.wrongGuesses).toEqual([]);
    expect(Object.keys(state.guessedByEntryId)).toHaveLength(0);

    // p2 guesses #1 on reversed list -> +1 pt
    state = submitTop100CorrectGuess(state, 'l2-item-1');
    expect(state.players[1].score).toBe(1);
    // p3 guesses #100 on reversed list -> +100 pts (total 101)
    state = submitTop100CorrectGuess(state, 'l2-item-100');
    expect(state.players[2].score).toBe(101);
  });

  it('picks non-repeating random first guessers across multiple lists and avoids immediate repeat after pool reset', () => {
    const quiz: Top100QuizData = {
      mode: 'top_100',
      settings: { guessesPerPlayer: 2, showWrongGuessesByDefault: true },
      lists: [
        makeTopNList('l1', 'L1', 10, false),
        makeTopNList('l2', 'L2', 10, false),
        makeTopNList('l3', 'L3', 10, false),
        makeTopNList('l4', 'L4', 10, false)
      ]
    };

    // Use rng values that always try high indices so order is genuinely randomizable
    let state = createTop100Session(
      'q-rot',
      'Rotation',
      quiz,
      {},
      sampleRoster,
      undefined,
      () => 0.7
    );
    const starter0 = state.firstGuesserPlayerId;

    state = startNextTop100List(state, () => 0.7);
    const starter1 = state.firstGuesserPlayerId;

    state = startNextTop100List(state, () => 0.7);
    const starter2 = state.firstGuesserPlayerId;

    // First 3 lists must cover all 3 distinct players without repeats
    expect(new Set([starter0, starter1, starter2])).toEqual(
      new Set(['p1', 'p2', 'p3'])
    );

    // On 4th list pool resets, but must NOT immediately repeat starter2
    state = startNextTop100List(state, () => 0.99);
    const starter3 = state.firstGuesserPlayerId;
    expect(starter3).not.toBeNull();
    expect(starter3).not.toBe(starter2);
  });

  it('searches entries by rank, label with umlauts/diacritics, and aliases, flagging already guessed spots', () => {
    const list = makeTopNList('l-search', 'Searchable', 50, false);
    const guessed = {
      'l-search-item-1': {
        entryId: 'l-search-item-1',
        rank: 1,
        label: 'Eintrag 1',
        detail: 'Büro & Straße',
        pointsAwarded: 50,
        playerId: 'p1',
        guessRound: 1,
        orderGuessed: 1
      }
    };

    const byDetail = searchTop100Entries(list, 'buro strasse', guessed);
    expect(byDetail).toHaveLength(1);
    expect(byDetail[0].entry.rank).toBe(1);
    expect(byDetail[0].alreadyGuessed).toBe(true);

    const byAlias = searchTop100Entries(list, 'antwort auf alles', guessed);
    expect(byAlias).toHaveLength(1);
    expect(byAlias[0].entry.rank).toBe(42);
    expect(byAlias[0].alreadyGuessed).toBe(false);

    const byRank = searchTop100Entries(list, '#42', guessed);
    expect(byRank[0].entry.rank).toBe(42);
  });

  it('toggles Crowd visibility of entry additional info (detail) while preserving authoritative state and persisting across lists', () => {
    const quiz: Top100QuizData = {
      mode: 'top_100',
      settings: { guessesPerPlayer: 10, showWrongGuessesByDefault: true },
      lists: [
        makeTopNList('l1', 'Liste 1', 10, false),
        makeTopNList('l2', 'Liste 2', 10, false)
      ]
    };

    let state = createTop100Session(
      'q-det',
      'Details Toggle',
      quiz,
      {},
      sampleRoster,
      undefined,
      () => 0
    );

    expect(state.showDetailsOnCrowd).toBe(true);

    // Reveal item #1 which has detail 'Büro & Straße'
    state = submitTop100CorrectGuess(state, 'l1-item-1');
    const pubShown = toPublicGameState(state);
    expect(pubShown.mode).toBe('top_100');
    if (pubShown.mode === 'top_100') {
      expect(pubShown.showDetailsOnCrowd).toBe(true);
      expect(pubShown.revealedEntries[0].detail).toBe('Büro & Straße');
    }

    // Hide additional info for Crowd
    state = toggleTop100DetailsOnCrowd(state);
    expect(state.showDetailsOnCrowd).toBe(false);
    expect(state.guessedByEntryId['l1-item-1'].detail).toBe('Büro & Straße');

    const pubHidden = toPublicGameState(state);
    if (pubHidden.mode === 'top_100') {
      expect(pubHidden.showDetailsOnCrowd).toBe(false);
      expect(pubHidden.revealedEntries[0].detail).toBeUndefined();
    }

    // Preference persists across list transitions and restores detail when re-enabled
    state = startNextTop100List(state, () => 0);
    expect(state.showDetailsOnCrowd).toBe(false);
    state = submitTop100CorrectGuess(state, 'l2-item-1');
    const pubNextListHidden = toPublicGameState(state);
    if (pubNextListHidden.mode === 'top_100') {
      expect(pubNextListHidden.revealedEntries[0].detail).toBeUndefined();
    }

    state = toggleTop100DetailsOnCrowd(state);
    const pubNextListShown = toPublicGameState(state);
    if (pubNextListShown.mode === 'top_100') {
      expect(pubNextListShown.showDetailsOnCrowd).toBe(true);
      expect(pubNextListShown.revealedEntries[0].detail).toBe('Büro & Straße');
    }
  });
});
