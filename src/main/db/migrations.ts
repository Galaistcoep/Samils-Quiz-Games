import type { DatabaseSync } from 'node:sqlite';

export interface Migration {
  version: number;
  name: string;
  disableForeignKeys?: boolean;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS media_assets (
        id TEXT PRIMARY KEY,
        file_name TEXT NOT NULL,
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        media_type TEXT NOT NULL CHECK (media_type IN ('image', 'audio', 'video')),
        byte_size INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS quizzes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        author TEXT NOT NULL DEFAULT '',
        game_mode TEXT NOT NULL CHECK (game_mode IN ('jeopardy', 'scale', 'weakest_link')),
        cover_media_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
        config_json TEXT NOT NULL,
        question_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS quiz_media_links (
        quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
        media_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
        PRIMARY KEY (quiz_id, media_id)
      );

      CREATE TABLE IF NOT EXISTS saved_players (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        avatar TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS match_history (
        id TEXT PRIMARY KEY,
        quiz_id TEXT REFERENCES quizzes(id) ON DELETE SET NULL,
        quiz_title TEXT NOT NULL,
        game_mode TEXT NOT NULL,
        winner_name TEXT,
        results_json TEXT NOT NULL,
        played_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_quizzes_mode ON quizzes(game_mode);
      CREATE INDEX IF NOT EXISTS idx_quizzes_updated ON quizzes(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_quiz_media_media_id ON quiz_media_links(media_id);
    `
  },
  {
    version: 2,
    name: 'add_top_100_game_mode',
    disableForeignKeys: true,
    sql: `
      CREATE TABLE quizzes_new (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        author TEXT NOT NULL DEFAULT '',
        game_mode TEXT NOT NULL CHECK (game_mode IN ('jeopardy', 'scale', 'weakest_link', 'top_100')),
        cover_media_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
        config_json TEXT NOT NULL,
        question_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO quizzes_new (
        id, title, description, author, game_mode, cover_media_id, config_json, question_count, created_at, updated_at
      )
      SELECT
        id, title, description, author, game_mode, cover_media_id, config_json, question_count, created_at, updated_at
      FROM quizzes;

      DROP TABLE quizzes;
      ALTER TABLE quizzes_new RENAME TO quizzes;

      CREATE INDEX IF NOT EXISTS idx_quizzes_mode ON quizzes(game_mode);
      CREATE INDEX IF NOT EXISTS idx_quizzes_updated ON quizzes(updated_at DESC);
    `
  }
];

export function runMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations ORDER BY version ASC')
    .all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((r) => r.version));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;

    if (migration.disableForeignKeys) {
      db.exec('PRAGMA foreign_keys = OFF;');
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.exec(migration.sql);
        db.prepare(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
        ).run(migration.version, migration.name, new Date().toISOString());
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    } finally {
      if (migration.disableForeignKeys) {
        db.exec('PRAGMA foreign_keys = ON;');
      }
    }
  }
}

