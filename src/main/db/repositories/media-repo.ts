import { createHash } from 'node:crypto';
import {
  copyFileSync,
  createReadStream,
  existsSync,
  statSync,
  unlinkSync
} from 'node:fs';
import { basename, extname, join } from 'node:path';
import type { MediaAssetRef, MediaType } from '@shared/schema';
import type { AppDatabase } from '../database';

const MIME_BY_EXT: Record<string, { mime: string; type: MediaType }> = {
  '.png': { mime: 'image/png', type: 'image' },
  '.jpg': { mime: 'image/jpeg', type: 'image' },
  '.jpeg': { mime: 'image/jpeg', type: 'image' },
  '.webp': { mime: 'image/webp', type: 'image' },
  '.gif': { mime: 'image/gif', type: 'image' },
  '.svg': { mime: 'image/svg+xml', type: 'image' },
  '.bmp': { mime: 'image/bmp', type: 'image' },
  '.mp3': { mime: 'audio/mpeg', type: 'audio' },
  '.wav': { mime: 'audio/wav', type: 'audio' },
  '.ogg': { mime: 'audio/ogg', type: 'audio' },
  '.m4a': { mime: 'audio/mp4', type: 'audio' },
  '.aac': { mime: 'audio/aac', type: 'audio' },
  '.flac': { mime: 'audio/flac', type: 'audio' },
  '.mp4': { mime: 'video/mp4', type: 'video' },
  '.webm': { mime: 'video/webm', type: 'video' },
  '.mov': { mime: 'video/quicktime', type: 'video' },
  '.mkv': { mime: 'video/x-matroska', type: 'video' }
};

export function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

interface MediaRow {
  id: string;
  file_name: string;
  original_name: string;
  mime_type: string;
  media_type: MediaType;
  byte_size: number;
  created_at: string;
}

function mapRow(row: MediaRow): MediaAssetRef {
  return {
    id: row.id,
    fileName: row.file_name,
    originalName: row.original_name,
    mimeType: row.mime_type,
    mediaType: row.media_type,
    byteSize: row.byte_size,
    createdAt: row.created_at
  };
}

export class MediaRepository {
  constructor(private readonly appDb: AppDatabase) {}

  async importFileFromDisk(sourcePath: string): Promise<MediaAssetRef> {
    if (!existsSync(sourcePath)) {
      throw new Error(`Mediendatei wurde nicht gefunden: ${sourcePath}`);
    }

    const rawExt = extname(sourcePath).toLowerCase();
    const detected = MIME_BY_EXT[rawExt];
    if (!detected) {
      throw new Error(
        `Nicht unterstütztes Dateiformat "${rawExt}". Unterstützt werden Bilder (.png, .jpg, .webp, .gif), Audio (.mp3, .wav, .ogg, .m4a) und Video (.mp4, .webm, .mov).`
      );
    }

    const stats = statSync(sourcePath);
    const sha256 = await computeFileSha256(sourcePath);
    const fileName = `${sha256}${rawExt}`;
    const destPath = join(this.appDb.mediaVaultDir, fileName);

    if (!existsSync(destPath)) {
      copyFileSync(sourcePath, destPath);
    }

    const now = new Date().toISOString();
    const originalName = basename(sourcePath);

    this.appDb.sqlite
      .prepare(
        `INSERT INTO media_assets (id, file_name, original_name, mime_type, media_type, byte_size, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET original_name = excluded.original_name`
      )
      .run(sha256, fileName, originalName, detected.mime, detected.type, stats.size, now);

    return {
      id: sha256,
      fileName,
      originalName,
      mimeType: detected.mime,
      mediaType: detected.type,
      byteSize: stats.size,
      createdAt: now
    };
  }

  registerImportedAsset(asset: MediaAssetRef): void {
    const now = asset.createdAt ?? new Date().toISOString();
    this.appDb.sqlite
      .prepare(
        `INSERT INTO media_assets (id, file_name, original_name, mime_type, media_type, byte_size, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO NOTHING`
      )
      .run(
        asset.id,
        asset.fileName,
        asset.originalName,
        asset.mimeType,
        asset.mediaType,
        asset.byteSize,
        now
      );
  }

  getById(id: string): MediaAssetRef | null {
    const row = this.appDb.sqlite
      .prepare('SELECT * FROM media_assets WHERE id = ?')
      .get(id) as MediaRow | undefined;
    return row ? mapRow(row) : null;
  }

  getMapByIds(ids: string[]): Record<string, MediaAssetRef> {
    const map: Record<string, MediaAssetRef> = {};
    if (ids.length === 0) return map;

    const placeholders = ids.map(() => '?').join(',');
    const rows = this.appDb.sqlite
      .prepare(`SELECT * FROM media_assets WHERE id IN (${placeholders})`)
      .all(...ids) as unknown as MediaRow[];

    for (const row of rows) {
      map[row.id] = mapRow(row);
    }
    return map;
  }

  getAssetsForQuiz(quizId: string): MediaAssetRef[] {
    const rows = this.appDb.sqlite
      .prepare(
        `SELECT DISTINCT m.* FROM media_assets m
         LEFT JOIN quiz_media_links l ON l.media_id = m.id
         LEFT JOIN quizzes q ON q.cover_media_id = m.id
         WHERE l.quiz_id = ? OR q.id = ?`
      )
      .all(quizId, quizId) as unknown as MediaRow[];

    return rows.map(mapRow);
  }

  resolveVaultFilePath(fileName: string): string {
    return join(this.appDb.mediaVaultDir, basename(fileName));
  }

  cleanupOrphanedAssets(): number {
    const orphans = this.appDb.sqlite
      .prepare(
        `SELECT m.* FROM media_assets m
         WHERE NOT EXISTS (SELECT 1 FROM quiz_media_links l WHERE l.media_id = m.id)
           AND NOT EXISTS (SELECT 1 FROM quizzes q WHERE q.cover_media_id = m.id)`
      )
      .all() as unknown as MediaRow[];

    if (orphans.length === 0) return 0;

    const deleteStmt = this.appDb.sqlite.prepare('DELETE FROM media_assets WHERE id = ?');
    for (const orphan of orphans) {
      deleteStmt.run(orphan.id);
      const filePath = this.resolveVaultFilePath(orphan.file_name);
      try {
        if (existsSync(filePath)) unlinkSync(filePath);
      } catch {
        // Ignore locked file errors during cleanup
      }
    }

    return orphans.length;
  }
}

