import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow } from 'electron';
import { openAppDatabase, type AppDatabase } from './db/database';
import { MediaRepository } from './db/repositories/media-repo';
import { PlayerRepository } from './db/repositories/player-repo';
import { QuizRepository } from './db/repositories/quiz-repo';
import { registerIpcHandlers } from './ipc-handlers';
import {
  registerMediaProtocolHandler,
  registerMediaSchemePrivileges
} from './media-protocol';
import { importQuizFromSqz } from './sqz/sqz-archive';
import { WindowManager } from './window-manager';

registerMediaSchemePrivileges();

let appDb: AppDatabase | null = null;
let pendingSqzFilePath: string | null = null;

function findSqzArg(argv: string[]): string | null {
  for (const arg of argv.slice(1)) {
    if (arg.toLowerCase().endsWith('.sqz') && existsSync(arg)) {
      return arg;
    }
  }
  return null;
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  pendingSqzFilePath = findSqzArg(process.argv);

  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (filePath.toLowerCase().endsWith('.sqz')) {
      pendingSqzFilePath = filePath;
    }
  });

  void app.whenReady().then(async () => {
    const userDataDir = app.getPath('userData');
    const dbPath = join(userDataDir, 'library.db');
    const mediaVaultDir = join(userDataDir, 'media');

    appDb = openAppDatabase(dbPath, mediaVaultDir);
    const mediaRepo = new MediaRepository(appDb);
    const quizRepo = new QuizRepository(appDb, mediaRepo);
    const playerRepo = new PlayerRepository(appDb);

    // Seed default players on very first launch so the Lobby works out of the box
    playerRepo.ensureDefaultPlayers();

    registerMediaProtocolHandler(mediaVaultDir);

    const preloadPath = join(__dirname, '../preload/index.js');
    const windowManager = new WindowManager(preloadPath);

    registerIpcHandlers({
      quizRepo,
      mediaRepo,
      playerRepo,
      windowManager,
      mediaVaultDir
    });

    const modWin = windowManager.createModeratorWindow();

    if (pendingSqzFilePath) {
      const pathToImport = pendingSqzFilePath;
      pendingSqzFilePath = null;
      modWin.webContents.once('did-finish-load', () => {
        void importQuizFromSqz(pathToImport, quizRepo, mediaRepo, mediaVaultDir)
          .then((imported) => windowManager.notifyExternalSqzImported(imported.id))
          .catch(() => undefined);
      });
    }

    app.on('second-instance', (_event, commandLine) => {
      const mainWin = windowManager.createModeratorWindow();
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.focus();

      const sqzFile = findSqzArg(commandLine);
      if (sqzFile) {
        void importQuizFromSqz(sqzFile, quizRepo, mediaRepo, mediaVaultDir)
          .then((imported) => windowManager.notifyExternalSqzImported(imported.id))
          .catch(() => undefined);
      }
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        windowManager.createModeratorWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', () => {
    appDb?.close();
  });
}

