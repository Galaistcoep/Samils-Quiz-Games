import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runMigrations } from './migrations';

export interface AppDatabase {
  sqlite: DatabaseSync;
  dbPath: string;
  mediaVaultDir: string;
  close: () => void;
}

export function openAppDatabase(dbPath: string, mediaVaultDir: string): AppDatabase {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  mkdirSync(mediaVaultDir, { recursive: true });

  const sqlite = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    sqlite.exec('PRAGMA journal_mode = WAL;');
  }
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA busy_timeout = 5000;');

  runMigrations(sqlite);

  return {
    sqlite,
    dbPath,
    mediaVaultDir,
    close: () => sqlite.close()
  };
}

export function withTransaction<T>(sqlite: DatabaseSync, fn: () => T): T {
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    sqlite.exec('COMMIT');
    return result;
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw error;
  }
}

