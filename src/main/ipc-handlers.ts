import { app, dialog, ipcMain } from 'electron';
import type {
  CrowdMediaCommand,
  PublicGameState,
  SaveMatchPayload
} from '@shared/game-state';
import { IPC_CHANNELS } from '@shared/ipc-channels';
import type { MediaType, UpsertPlayerInput, UpsertQuizInput } from '@shared/schema';
import type { MediaRepository } from './db/repositories/media-repo';
import type { PlayerRepository } from './db/repositories/player-repo';
import type { QuizRepository } from './db/repositories/quiz-repo';
import { exportQuizToSqz, importQuizFromSqz } from './sqz/sqz-archive';
import type { WindowManager } from './window-manager';

interface HandlerDeps {
  quizRepo: QuizRepository;
  mediaRepo: MediaRepository;
  playerRepo: PlayerRepository;
  windowManager: WindowManager;
  mediaVaultDir: string;
}

export function registerIpcHandlers(deps: HandlerDeps): void {
  const { quizRepo, mediaRepo, playerRepo, windowManager, mediaVaultDir } = deps;

  // Quizzes
  ipcMain.handle(IPC_CHANNELS.QUIZ_LIST, () => quizRepo.listQuizzes());
  ipcMain.handle(IPC_CHANNELS.QUIZ_GET, (_e, id: string) => quizRepo.getQuizById(id));
  ipcMain.handle(IPC_CHANNELS.QUIZ_SAVE, (_e, input: UpsertQuizInput) =>
    quizRepo.saveQuiz(input)
  );
  ipcMain.handle(IPC_CHANNELS.QUIZ_DELETE, (_e, id: string) => {
    quizRepo.deleteQuiz(id);
    return true;
  });
  ipcMain.handle(IPC_CHANNELS.QUIZ_DUPLICATE, (_e, id: string) =>
    quizRepo.duplicateQuiz(id)
  );
  ipcMain.handle(IPC_CHANNELS.QUIZ_SEED_SAMPLES, () => {
    playerRepo.ensureDefaultPlayers();
    return quizRepo.seedSampleQuizzes();
  });

  // Media Import
  ipcMain.handle(
    IPC_CHANNELS.MEDIA_IMPORT_DIALOG,
    async (_e, allowedTypes?: MediaType[]) => {
      const filters = [];
      if (!allowedTypes || allowedTypes.length === 3) {
        filters.push({
          name: 'Alle unterstützten Medien',
          extensions: [
            'png',
            'jpg',
            'jpeg',
            'webp',
            'gif',
            'svg',
            'mp3',
            'wav',
            'ogg',
            'm4a',
            'flac',
            'mp4',
            'webm',
            'mov'
          ]
        });
      } else {
        if (allowedTypes.includes('image')) {
          filters.push({
            name: 'Bilder',
            extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg']
          });
        }
        if (allowedTypes.includes('audio')) {
          filters.push({
            name: 'Audio',
            extensions: ['mp3', 'wav', 'ogg', 'm4a', 'flac']
          });
        }
        if (allowedTypes.includes('video')) {
          filters.push({
            name: 'Video',
            extensions: ['mp4', 'webm', 'mov']
          });
        }
      }

      const parent = windowManager.getModeratorWindow();
      const result = parent
        ? await dialog.showOpenDialog(parent, {
            title: 'Mediendatei auswählen',
            properties: ['openFile'],
            filters
          })
        : await dialog.showOpenDialog({
            title: 'Mediendatei auswählen',
            properties: ['openFile'],
            filters
          });

      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }

      return mediaRepo.importFileFromDisk(result.filePaths[0]);
    }
  );

  ipcMain.handle(IPC_CHANNELS.MEDIA_IMPORT_PATH, async (_e, filePath: string) =>
    mediaRepo.importFileFromDisk(filePath)
  );

  // .sqz Export & Import
  ipcMain.handle(IPC_CHANNELS.SQZ_EXPORT_DIALOG, async (_e, quizId: string) => {
    const quiz = quizRepo.getQuizById(quizId);
    if (!quiz) throw new Error('Quiz nicht gefunden.');

    const safeFileTitle = quiz.title
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
      .replace(/\s+/g, '_')
      .slice(0, 60);

    const parent = windowManager.getModeratorWindow();
    const saveRes = parent
      ? await dialog.showSaveDialog(parent, {
          title: 'Quiz als .sqz Datei exportieren',
          defaultPath: `${safeFileTitle || 'quiz'}.sqz`,
          filters: [{ name: "Samil's Quiz Paket (.sqz)", extensions: ['sqz'] }]
        })
      : await dialog.showSaveDialog({
          title: 'Quiz als .sqz Datei exportieren',
          defaultPath: `${safeFileTitle || 'quiz'}.sqz`,
          filters: [{ name: "Samil's Quiz Paket (.sqz)", extensions: ['sqz'] }]
        });

    if (saveRes.canceled || !saveRes.filePath) {
      return { exported: false, filePath: null };
    }

    await exportQuizToSqz(
      quizId,
      saveRes.filePath,
      quizRepo,
      mediaRepo,
      app.getVersion()
    );
    return { exported: true, filePath: saveRes.filePath };
  });

  ipcMain.handle(IPC_CHANNELS.SQZ_IMPORT_DIALOG, async () => {
    const parent = windowManager.getModeratorWindow();
    const openRes = parent
      ? await dialog.showOpenDialog(parent, {
          title: 'Quiz-Paket (.sqz) importieren',
          properties: ['openFile'],
          filters: [{ name: "Samil's Quiz Paket (.sqz)", extensions: ['sqz'] }]
        })
      : await dialog.showOpenDialog({
          title: 'Quiz-Paket (.sqz) importieren',
          properties: ['openFile'],
          filters: [{ name: "Samil's Quiz Paket (.sqz)", extensions: ['sqz'] }]
        });

    if (openRes.canceled || openRes.filePaths.length === 0) {
      return null;
    }

    return importQuizFromSqz(
      openRes.filePaths[0],
      quizRepo,
      mediaRepo,
      mediaVaultDir
    );
  });

  ipcMain.handle(IPC_CHANNELS.SQZ_IMPORT_PATH, async (_e, filePath: string) =>
    importQuizFromSqz(filePath, quizRepo, mediaRepo, mediaVaultDir)
  );

  // Players & Match History
  ipcMain.handle(IPC_CHANNELS.PLAYERS_LIST, () => playerRepo.listPlayers());
  ipcMain.handle(IPC_CHANNELS.PLAYERS_SAVE, (_e, input: UpsertPlayerInput) =>
    playerRepo.savePlayer(input)
  );
  ipcMain.handle(IPC_CHANNELS.PLAYERS_DELETE, (_e, id: string) => {
    playerRepo.deletePlayer(id);
    return true;
  });
  ipcMain.handle(IPC_CHANNELS.HISTORY_LIST, () => playerRepo.listMatchHistory());
  ipcMain.handle(IPC_CHANNELS.HISTORY_RECORD, (_e, payload: SaveMatchPayload) =>
    playerRepo.recordMatch(payload)
  );

  // Crowd Window & Dual-Screen Sync
  ipcMain.handle(IPC_CHANNELS.DISPLAYS_LIST, () => windowManager.listDisplays());
  ipcMain.handle(
    IPC_CHANNELS.CROWD_OPEN,
    (_e, opts?: { displayId?: number | null; fullscreen?: boolean }) =>
      windowManager.openCrowdWindow(opts)
  );
  ipcMain.handle(IPC_CHANNELS.CROWD_CLOSE, () => windowManager.closeCrowdWindow());
  ipcMain.handle(IPC_CHANNELS.CROWD_SET_FULLSCREEN, (_e, fullscreen: boolean) =>
    windowManager.setCrowdFullscreen(fullscreen)
  );
  ipcMain.handle(IPC_CHANNELS.CROWD_GET_STATUS, () => windowManager.getCrowdStatus());
  ipcMain.handle(IPC_CHANNELS.CROWD_GET_STATE, () =>
    windowManager.getLatestPublicState()
  );

  ipcMain.on(IPC_CHANNELS.CROWD_PUSH_STATE, (_e, state: PublicGameState | null) => {
    windowManager.pushPublicState(state);
  });

  ipcMain.on(IPC_CHANNELS.CROWD_SEND_COMMAND, (_e, cmd: CrowdMediaCommand) => {
    windowManager.sendCrowdCommand(cmd);
  });
}

