import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openAppDatabase } from '../src/main/db/database';
import { MediaRepository } from '../src/main/db/repositories/media-repo';
import { PlayerRepository } from '../src/main/db/repositories/player-repo';
import { QuizRepository } from '../src/main/db/repositories/quiz-repo';
import { exportQuizToSqz, importQuizFromSqz } from '../src/main/sqz/sqz-archive';

const tempDirs: string[] = [];

function makeTempWorkspace(): string {
  const dir = mkdtempSync(join(tmpdir(), 'samils-quiz-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d && existsSync(d)) {
      rmSync(d, { recursive: true, force: true });
    }
  }
});

describe('SQLite Repositories, Media Vault & .sqz Sharing', () => {
  it('seeds all 3 game modes, persists players, and records match history', () => {
    const dir = makeTempWorkspace();
    const db = openAppDatabase(join(dir, 'library.db'), join(dir, 'media'));
    const mediaRepo = new MediaRepository(db);
    const quizRepo = new QuizRepository(db, mediaRepo);
    const playerRepo = new PlayerRepository(db);

    const defaults = playerRepo.ensureDefaultPlayers();
    expect(defaults).toHaveLength(4);

    const seeded = quizRepo.seedSampleQuizzes();
    expect(seeded).toHaveLength(3);
    expect(seeded.map((q) => q.gameMode).sort()).toEqual([
      'jeopardy',
      'scale',
      'weakest_link'
    ]);

    const history = playerRepo.recordMatch({
      quizId: seeded[0].id,
      quizTitle: seeded[0].title,
      gameMode: seeded[0].gameMode,
      players: [
        {
          id: 'p1',
          name: 'Samil',
          avatar: '🦊',
          color: '#38bdf8',
          score: 900,
          lives: 1,
          maxLives: 1,
          eliminated: false
        },
        {
          id: 'p2',
          name: 'Alex',
          avatar: '🐼',
          color: '#f472b6',
          score: 500,
          lives: 1,
          maxLives: 1,
          eliminated: false
        }
      ]
    });

    expect(history.winnerName).toBe('Samil');
    expect(playerRepo.listMatchHistory()).toHaveLength(1);

    db.close();
  });

  it('deduplicates media by SHA-256 and garbage-collects orphaned media on quiz deletion', async () => {
    const dir = makeTempWorkspace();
    const db = openAppDatabase(join(dir, 'library.db'), join(dir, 'media'));
    const mediaRepo = new MediaRepository(db);
    const quizRepo = new QuizRepository(db, mediaRepo);

    const imgSource = join(dir, 'sample.png');
    writeFileSync(imgSource, Buffer.from('fake-png-binary-content-12345'));

    const asset1 = await mediaRepo.importFileFromDisk(imgSource);
    const asset2 = await mediaRepo.importFileFromDisk(imgSource);
    expect(asset1.id).toBe(asset2.id);

    const saved = quizRepo.saveQuiz({
      title: 'Bilder-Quiz',
      description: 'Test',
      author: 'Samil',
      coverMediaId: asset1.id,
      config: {
        mode: 'weakest_link',
        settings: {
          defaultLives: 3,
          roundDurationSeconds: 60,
          shuffleQuestions: false,
          questionsPerRoundPerPlayer: 3
        },
        questions: [
          {
            id: 'q1',
            promptText: 'Was zeigt das Bild?',
            promptMediaId: asset1.id,
            answerText: 'Ein Testbild'
          }
        ],
        tieBreakers: []
      }
    });

    expect(existsSync(mediaRepo.resolveVaultFilePath(asset1.fileName))).toBe(true);

    quizRepo.deleteQuiz(saved.id);
    expect(mediaRepo.getById(asset1.id)).toBeNull();
    expect(existsSync(mediaRepo.resolveVaultFilePath(asset1.fileName))).toBe(false);

    db.close();
  });

  it('exports a multimedia quiz (image + audio + video) to .sqz and imports losslessly into a fresh database', async () => {
    const sourceWorkspace = makeTempWorkspace();
    const targetWorkspace = makeTempWorkspace();

    const dbA = openAppDatabase(
      join(sourceWorkspace, 'a.db'),
      join(sourceWorkspace, 'mediaA')
    );
    const mediaA = new MediaRepository(dbA);
    const quizA = new QuizRepository(dbA, mediaA);

    const rawImg = join(sourceWorkspace, 'clue.png');
    const rawAud = join(sourceWorkspace, 'theme.mp3');
    const rawVid = join(sourceWorkspace, 'clip.mp4');
    writeFileSync(rawImg, Buffer.from('PNG_BYTES_PAYLOAD_ABC'));
    writeFileSync(rawAud, Buffer.from('MP3_AUDIO_STREAM_XYZ'));
    writeFileSync(rawVid, Buffer.alloc(64 * 1024, 7)); // 64 KB mock video

    const imgAsset = await mediaA.importFileFromDisk(rawImg);
    const audAsset = await mediaA.importFileFromDisk(rawAud);
    const vidAsset = await mediaA.importFileFromDisk(rawVid);

    const created = quizA.saveQuiz({
      title: 'Multimedia Jeopardy Paket',
      description: 'Mit Bild, Audio & Video',
      author: 'Samil',
      coverMediaId: imgAsset.id,
      config: {
        mode: 'jeopardy',
        settings: { deductOnWrong: true, timerSeconds: 25 },
        boards: [
          {
            id: 'board-1',
            title: '1. Board (Standard)',
            isDoublePoints: false,
            categories: [
              {
                id: 'cat-1',
                name: 'Multimedia',
                clues: [
                  {
                    id: 'c-1',
                    points: 100,
                    promptText: 'Höre genau hin!',
                    promptMediaId: audAsset.id,
                    answerText: 'Titelmelodie'
                  },
                  {
                    id: 'c-2',
                    points: 200,
                    promptText: 'Welche Szene ist das?',
                    promptMediaId: vidAsset.id,
                    answerText: 'Filmszene',
                    answerMediaId: imgAsset.id
                  }
                ]
              }
            ]
          }
        ]
      }
    });

    const sqzPath = join(sourceWorkspace, 'exported-pack.sqz');
    await exportQuizToSqz(created.id, sqzPath, quizA, mediaA, '1.0.0');
    expect(existsSync(sqzPath)).toBe(true);

    // Import into completely isolated target DB & media vault (simulating a friend's PC)
    const targetMediaDir = join(targetWorkspace, 'mediaB');
    const dbB = openAppDatabase(join(targetWorkspace, 'b.db'), targetMediaDir);
    const mediaB = new MediaRepository(dbB);
    const quizB = new QuizRepository(dbB, mediaB);

    const imported = await importQuizFromSqz(
      sqzPath,
      quizB,
      mediaB,
      targetMediaDir
    );

    expect(imported.title).toBe('Multimedia Jeopardy Paket');
    expect(imported.gameMode).toBe('jeopardy');
    expect(Object.keys(imported.mediaMap)).toHaveLength(3);
    expect(existsSync(join(targetMediaDir, imgAsset.fileName))).toBe(true);
    expect(existsSync(join(targetMediaDir, audAsset.fileName))).toBe(true);
    expect(existsSync(join(targetMediaDir, vidAsset.fileName))).toBe(true);

    dbA.close();
    dbB.close();
  });
});

