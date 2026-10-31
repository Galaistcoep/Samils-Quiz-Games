import { randomUUID } from 'node:crypto';
import type { SaveMatchPayload } from '@shared/game-state';
import {
  type GameMode,
  type MatchHistoryRecord,
  type MatchPlayerResult,
  type SavedPlayer,
  type UpsertPlayerInput,
  UpsertPlayerInputSchema
} from '@shared/schema';
import type { AppDatabase } from '../database';

interface PlayerRow {
  id: string;
  name: string;
  color: string;
  avatar: string;
  created_at: string;
}

interface HistoryRow {
  id: string;
  quiz_id: string | null;
  quiz_title: string;
  game_mode: GameMode;
  winner_name: string | null;
  results_json: string;
  played_at: string;
}

export class PlayerRepository {
  constructor(private readonly appDb: AppDatabase) {}

  listPlayers(): SavedPlayer[] {
    const rows = this.appDb.sqlite
      .prepare('SELECT * FROM saved_players ORDER BY created_at ASC')
      .all() as unknown as PlayerRow[];

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      color: r.color,
      avatar: r.avatar,
      createdAt: r.created_at
    }));
  }

  savePlayer(rawInput: UpsertPlayerInput): SavedPlayer {
    const parsed = UpsertPlayerInputSchema.parse(rawInput);
    const id = parsed.id ?? randomUUID();
    const now = new Date().toISOString();

    const existing = this.appDb.sqlite
      .prepare('SELECT created_at FROM saved_players WHERE id = ?')
      .get(id) as { created_at: string } | undefined;

    if (existing) {
      this.appDb.sqlite
        .prepare('UPDATE saved_players SET name = ?, color = ?, avatar = ? WHERE id = ?')
        .run(parsed.name.trim(), parsed.color, parsed.avatar, id);
      return {
        id,
        name: parsed.name.trim(),
        color: parsed.color,
        avatar: parsed.avatar,
        createdAt: existing.created_at
      };
    }

    this.appDb.sqlite
      .prepare(
        'INSERT INTO saved_players (id, name, color, avatar, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(id, parsed.name.trim(), parsed.color, parsed.avatar, now);

    return {
      id,
      name: parsed.name.trim(),
      color: parsed.color,
      avatar: parsed.avatar,
      createdAt: now
    };
  }

  deletePlayer(id: string): void {
    this.appDb.sqlite.prepare('DELETE FROM saved_players WHERE id = ?').run(id);
  }

  ensureDefaultPlayers(): SavedPlayer[] {
    const existing = this.listPlayers();
    if (existing.length > 0) return existing;

    const defaults: UpsertPlayerInput[] = [
      { name: 'Spieler 1', color: '#38bdf8', avatar: '🦊' },
      { name: 'Spieler 2', color: '#f472b6', avatar: '🐼' },
      { name: 'Spieler 3', color: '#34d399', avatar: '🐯' },
      { name: 'Spieler 4', color: '#fbbf24', avatar: '🦁' }
    ];
    return defaults.map((d) => this.savePlayer(d));
  }

  recordMatch(payload: SaveMatchPayload): MatchHistoryRecord {
    const sorted = [...payload.players].sort((a, b) => {
      if (payload.gameMode === 'weakest_link') {
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        if (b.lives !== a.lives) return b.lives - a.lives;
      }
      return b.score - a.score;
    });

    const results: MatchPlayerResult[] = sorted.map((p, idx) => ({
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      score: p.score,
      lives: p.lives,
      eliminated: p.eliminated,
      rank: idx + 1
    }));

    const winnerName = results[0]?.name ?? null;
    const id = randomUUID();
    const playedAt = new Date().toISOString();

    this.appDb.sqlite
      .prepare(
        `INSERT INTO match_history (id, quiz_id, quiz_title, game_mode, winner_name, results_json, played_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        payload.quizId,
        payload.quizTitle,
        payload.gameMode,
        winnerName,
        JSON.stringify(results),
        playedAt
      );

    return {
      id,
      quizId: payload.quizId,
      quizTitle: payload.quizTitle,
      gameMode: payload.gameMode,
      winnerName,
      results,
      playedAt
    };
  }

  listMatchHistory(limit = 20): MatchHistoryRecord[] {
    const rows = this.appDb.sqlite
      .prepare('SELECT * FROM match_history ORDER BY played_at DESC LIMIT ?')
      .all(limit) as unknown as HistoryRow[];

    return rows.map((r) => ({
      id: r.id,
      quizId: r.quiz_id,
      quizTitle: r.quiz_title,
      gameMode: r.game_mode,
      winnerName: r.winner_name,
      results: JSON.parse(r.results_json) as MatchPlayerResult[],
      playedAt: r.played_at
    }));
  }
}

