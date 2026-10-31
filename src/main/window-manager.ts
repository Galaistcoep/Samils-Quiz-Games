import { join } from 'node:path';
import { BrowserWindow, screen, shell } from 'electron';
import type {
  CrowdMediaCommand,
  CrowdWindowStatus,
  DisplayInfo,
  PublicGameState
} from '@shared/game-state';
import { IPC_CHANNELS } from '@shared/ipc-channels';

export class WindowManager {
  private moderatorWindow: BrowserWindow | null = null;
  private crowdWindow: BrowserWindow | null = null;
  private latestPublicState: PublicGameState | null = null;
  private currentCrowdDisplayId: number | null = null;

  constructor(private readonly preloadPath: string) {}

  private loadRendererRoute(win: BrowserWindow, hashRoute: string): void {
    const devUrl = process.env['ELECTRON_RENDERER_URL'];
    if (devUrl) {
      void win.loadURL(`${devUrl}#${hashRoute}`);
    } else {
      void win.loadFile(join(__dirname, '../renderer/index.html'), {
        hash: hashRoute
      });
    }
  }

  createModeratorWindow(): BrowserWindow {
    if (this.moderatorWindow && !this.moderatorWindow.isDestroyed()) {
      this.moderatorWindow.focus();
      return this.moderatorWindow;
    }

    const win = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1024,
      minHeight: 680,
      title: "Samil's Quiz Games — Moderator",
      backgroundColor: '#090d16',
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        preload: this.preloadPath,
        sandbox: false,
        contextIsolation: true
      }
    });

    win.on('ready-to-show', () => {
      win.show();
    });

    win.webContents.setWindowOpenHandler((details) => {
      void shell.openExternal(details.url);
      return { action: 'deny' };
    });

    win.on('closed', () => {
      this.moderatorWindow = null;
      // Close the Crowd Window when the Moderator closes the main app
      if (this.crowdWindow && !this.crowdWindow.isDestroyed()) {
        this.crowdWindow.close();
      }
    });

    this.moderatorWindow = win;
    this.loadRendererRoute(win, '/');
    return win;
  }

  getModeratorWindow(): BrowserWindow | null {
    return this.moderatorWindow && !this.moderatorWindow.isDestroyed()
      ? this.moderatorWindow
      : null;
  }

  listDisplays(): DisplayInfo[] {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d, idx) => ({
      id: d.id,
      label:
        d.id === primaryId
          ? `Bildschirm ${idx + 1} (${d.bounds.width}×${d.bounds.height} • Hauptbildschirm)`
          : `Bildschirm ${idx + 1} (${d.bounds.width}×${d.bounds.height})`,
      bounds: d.bounds,
      isPrimary: d.id === primaryId
    }));
  }

  openCrowdWindow(options?: { displayId?: number | null; fullscreen?: boolean }): CrowdWindowStatus {
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    const secondary = displays.find((d) => d.id !== primary.id);
    const chosenDisplay =
      (options?.displayId != null ? displays.find((d) => d.id === options.displayId) : undefined) ??
      secondary ??
      primary;

    this.currentCrowdDisplayId = chosenDisplay.id;

    if (this.crowdWindow && !this.crowdWindow.isDestroyed()) {
      if (options?.displayId != null) {
        this.crowdWindow.setFullScreen(false);
        this.crowdWindow.setBounds({
          x: chosenDisplay.bounds.x + 60,
          y: chosenDisplay.bounds.y + 40,
          width: Math.min(1280, chosenDisplay.bounds.width - 120),
          height: Math.min(720, chosenDisplay.bounds.height - 80)
        });
      }
      if (typeof options?.fullscreen === 'boolean') {
        this.crowdWindow.setFullScreen(options.fullscreen);
      }
      this.crowdWindow.focus();
      this.notifyCrowdStatus();
      return this.getCrowdStatus();
    }

    const startFullscreen = options?.fullscreen ?? Boolean(secondary);

    const win = new BrowserWindow({
      x: chosenDisplay.bounds.x + 60,
      y: chosenDisplay.bounds.y + 40,
      width: Math.min(1280, chosenDisplay.bounds.width - 120),
      height: Math.min(720, chosenDisplay.bounds.height - 80),
      minWidth: 800,
      minHeight: 500,
      title: "Samil's Quiz Games — Publikums-Ansicht",
      backgroundColor: '#050811',
      autoHideMenuBar: true,
      fullscreen: startFullscreen,
      show: false,
      webPreferences: {
        preload: this.preloadPath,
        sandbox: false,
        contextIsolation: true
      }
    });

    win.on('ready-to-show', () => {
      win.show();
      if (this.latestPublicState) {
        win.webContents.send(IPC_CHANNELS.CROWD_STATE_UPDATED, this.latestPublicState);
      }
      this.notifyCrowdStatus();
    });

    win.on('enter-full-screen', () => this.notifyCrowdStatus());
    win.on('leave-full-screen', () => this.notifyCrowdStatus());

    win.on('closed', () => {
      this.crowdWindow = null;
      this.notifyCrowdStatus();
    });

    this.crowdWindow = win;
    this.loadRendererRoute(win, '/crowd');
    return this.getCrowdStatus();
  }

  closeCrowdWindow(): CrowdWindowStatus {
    if (this.crowdWindow && !this.crowdWindow.isDestroyed()) {
      this.crowdWindow.close();
      this.crowdWindow = null;
    }
    const status = this.getCrowdStatus();
    this.notifyCrowdStatus();
    return status;
  }

  setCrowdFullscreen(fullscreen: boolean): CrowdWindowStatus {
    if (this.crowdWindow && !this.crowdWindow.isDestroyed()) {
      this.crowdWindow.setFullScreen(fullscreen);
    }
    this.notifyCrowdStatus();
    return this.getCrowdStatus();
  }

  getCrowdStatus(): CrowdWindowStatus {
    const open = Boolean(this.crowdWindow && !this.crowdWindow.isDestroyed());
    return {
      isOpen: open,
      isFullscreen: open ? Boolean(this.crowdWindow?.isFullScreen()) : false,
      displayId: open ? this.currentCrowdDisplayId : null
    };
  }

  pushPublicState(state: PublicGameState | null): void {
    this.latestPublicState = state;
    if (this.crowdWindow && !this.crowdWindow.isDestroyed()) {
      this.crowdWindow.webContents.send(IPC_CHANNELS.CROWD_STATE_UPDATED, state);
    }
  }

  getLatestPublicState(): PublicGameState | null {
    return this.latestPublicState;
  }

  sendCrowdCommand(command: CrowdMediaCommand): void {
    if (this.crowdWindow && !this.crowdWindow.isDestroyed()) {
      this.crowdWindow.webContents.send(IPC_CHANNELS.CROWD_COMMAND_RECEIVED, command);
    }
  }

  notifyExternalSqzImported(quizId: string): void {
    if (this.moderatorWindow && !this.moderatorWindow.isDestroyed()) {
      this.moderatorWindow.webContents.send(IPC_CHANNELS.SQZ_EXTERNAL_OPENED, quizId);
    }
  }

  private notifyCrowdStatus(): void {
    if (this.moderatorWindow && !this.moderatorWindow.isDestroyed()) {
      this.moderatorWindow.webContents.send(
        IPC_CHANNELS.CROWD_STATUS_CHANGED,
        this.getCrowdStatus()
      );
    }
  }
}

