import { createHash } from 'node:crypto';
import {
  createWriteStream,
  existsSync,
  renameSync,
  unlinkSync
} from 'node:fs';
import { basename, join } from 'node:path';
import type { Readable } from 'node:stream';
import archiver from 'archiver';
import yauzl from 'yauzl';
import {
  type QuizDocument,
  type SqzManifest,
  SqzManifestSchema,
  type SqzQuizPayload,
  SqzQuizPayloadSchema,
  migrateLegacyJeopardyConfig
} from '@shared/schema';
import type { MediaRepository } from '../db/repositories/media-repo';
import type { QuizRepository } from '../db/repositories/quiz-repo';

const ALREADY_COMPRESSED_EXT = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.mkv',
  '.mp3',
  '.ogg',
  '.m4a',
  '.aac',
  '.flac',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif'
]);

export async function exportQuizToSqz(
  quizId: string,
  destinationPath: string,
  quizRepo: QuizRepository,
  mediaRepo: MediaRepository,
  appVersion = '1.0.0'
): Promise<void> {
  const quiz = quizRepo.getQuizById(quizId);
  if (!quiz) {
    throw new Error('Quiz wurde nicht gefunden.');
  }

  const assets = Object.values(quiz.mediaMap);

  const manifest: SqzManifest = {
    format: 'samils-quiz-pack',
    schemaVersion: 1,
    appVersion,
    exportedAt: new Date().toISOString(),
    gameMode: quiz.gameMode,
    title: quiz.title
  };

  const payload: SqzQuizPayload = {
    title: quiz.title,
    description: quiz.description,
    author: quiz.author,
    coverMediaId: quiz.coverMediaId,
    config: quiz.config,
    assets
  };

  await new Promise<void>((resolve, reject) => {
    const output = createWriteStream(destinationPath);
    const archive = archiver('zip', { zlib: { level: 6 } });

    output.on('close', () => resolve());
    output.on('error', reject);
    archive.on('error', reject);

    archive.pipe(output);

    archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });
    archive.append(JSON.stringify(payload, null, 2), { name: 'quiz.json' });

    for (const asset of assets) {
      const fullPath = mediaRepo.resolveVaultFilePath(asset.fileName);
      if (!existsSync(fullPath)) {
        reject(new Error(`Mediendatei fehlt im lokalen Speicher: ${asset.originalName}`));
        return;
      }
      const dotIdx = asset.fileName.lastIndexOf('.');
      const ext = dotIdx >= 0 ? asset.fileName.slice(dotIdx).toLowerCase() : '';
      archive.file(fullPath, {
        name: `assets/${basename(asset.fileName)}`,
        store: ALREADY_COMPRESSED_EXT.has(ext)
      } as archiver.ZipEntryData);
    }

    void archive.finalize();
  });
}

function readStreamToBuffer(stream: Readable, maxBytes = 25 * 1024 * 1024): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    stream.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        stream.destroy(new Error('JSON-Eintrag im Quiz-Paket ist zu groß.'));
        return;
      }
      chunks.push(chunk);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

function streamEntryToVerifiedVaultFile(
  stream: Readable,
  vaultDir: string,
  targetFileName: string
): Promise<{ sha256: string; byteSize: number }> {
  const safeName = basename(targetFileName);
  const finalPath = join(vaultDir, safeName);
  const tempPath = join(
    vaultDir,
    `.tmp-${Date.now()}-${Math.random().toString(16).slice(2)}-${safeName}`
  );

  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const out = createWriteStream(tempPath);
    let byteSize = 0;

    stream.on('data', (chunk: Buffer) => {
      byteSize += chunk.length;
      hash.update(chunk);
    });

    stream.on('error', (err) => {
      out.destroy();
      if (existsSync(tempPath)) unlinkSync(tempPath);
      reject(err);
    });

    out.on('error', (err) => {
      if (existsSync(tempPath)) unlinkSync(tempPath);
      reject(err);
    });

    out.on('finish', () => {
      const sha256 = hash.digest('hex');
      if (!safeName.startsWith(sha256)) {
        if (existsSync(tempPath)) unlinkSync(tempPath);
        reject(
          new Error(
            `Prüfsummenfehler bei Mediendatei "${safeName}" (erwartet Präfix aus SHA-256).`
          )
        );
        return;
      }

      if (existsSync(finalPath)) {
        unlinkSync(tempPath);
      } else {
        renameSync(tempPath, finalPath);
      }
      resolve({ sha256, byteSize });
    });

    stream.pipe(out);
  });
}

export async function importQuizFromSqz(
  sourcePath: string,
  quizRepo: QuizRepository,
  mediaRepo: MediaRepository,
  mediaVaultDir: string
): Promise<QuizDocument> {
  if (!existsSync(sourcePath)) {
    throw new Error(`Datei wurde nicht gefunden: ${sourcePath}`);
  }

  let manifestRaw: string | null = null;
  let quizRaw: string | null = null;
  const extractedFiles = new Map<string, { sha256: string; byteSize: number }>();

  await new Promise<void>((resolve, reject) => {
    yauzl.open(sourcePath, { lazyEntries: true }, (err, zipfile) => {
      if (err || !zipfile) {
        reject(err ?? new Error('Ungültige .sqz Archivdatei.'));
        return;
      }

      zipfile.readEntry();

      zipfile.on('entry', (entry: yauzl.Entry) => {
        if (/\/$/.test(entry.fileName)) {
          zipfile.readEntry();
          return;
        }

        zipfile.openReadStream(entry, (streamErr, readStream) => {
          if (streamErr || !readStream) {
            zipfile.close();
            reject(streamErr ?? new Error('Fehler beim Lesen des Archiv-Eintrags.'));
            return;
          }

          if (entry.fileName === 'manifest.json') {
            readStreamToBuffer(readStream)
              .then((buf) => {
                manifestRaw = buf.toString('utf-8');
                zipfile.readEntry();
              })
              .catch((e) => {
                zipfile.close();
                reject(e);
              });
          } else if (entry.fileName === 'quiz.json') {
            readStreamToBuffer(readStream)
              .then((buf) => {
                quizRaw = buf.toString('utf-8');
                zipfile.readEntry();
              })
              .catch((e) => {
                zipfile.close();
                reject(e);
              });
          } else if (entry.fileName.startsWith('assets/')) {
            const targetFileName = basename(entry.fileName);
            streamEntryToVerifiedVaultFile(readStream, mediaVaultDir, targetFileName)
              .then((info) => {
                extractedFiles.set(targetFileName, info);
                zipfile.readEntry();
              })
              .catch((e) => {
                zipfile.close();
                reject(e);
              });
          } else {
            readStream.resume();
            readStream.on('end', () => zipfile.readEntry());
          }
        });
      });

      zipfile.on('end', () => resolve());
      zipfile.on('error', reject);
    });
  });

  if (!manifestRaw || !quizRaw) {
    throw new Error('Ungültiges .sqz Paket: manifest.json oder quiz.json fehlt.');
  }

  SqzManifestSchema.parse(JSON.parse(manifestRaw));
  const rawPayload = JSON.parse(quizRaw) as { config?: unknown };
  if (rawPayload && typeof rawPayload === 'object' && 'config' in rawPayload) {
    rawPayload.config = migrateLegacyJeopardyConfig(rawPayload.config);
  }
  const payload = SqzQuizPayloadSchema.parse(rawPayload);

  for (const asset of payload.assets) {
    const safeFileName = basename(asset.fileName);
    const fullVaultPath = mediaRepo.resolveVaultFilePath(safeFileName);
    if (!extractedFiles.has(safeFileName) && !existsSync(fullVaultPath)) {
      throw new Error(`Mediendatei "${asset.originalName}" fehlt im .sqz Paket.`);
    }
    mediaRepo.registerImportedAsset({
      ...asset,
      fileName: safeFileName
    });
  }

  return quizRepo.saveQuiz({
    title: payload.title,
    description: payload.description,
    author: payload.author,
    coverMediaId: payload.coverMediaId ?? null,
    config: payload.config
  });
}
