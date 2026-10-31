import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type {
  CrowdMediaCommand,
  CrowdWindowStatus,
  DisplayInfo,
  PublicGameState,
  SaveMatchPayload
} from '@shared/game-state';
import { IPC_CHANNELS } from '@shared/ipc-channels';
import type {
  MatchHistoryRecord,
  MediaAssetRef,
  MediaType,
  QuizDocument,
  QuizSummary,
  SavedPlayer,
  UpsertPlayerInput,
  UpsertQuizInput
} from '@shared/schema';

export interface QuizDesktopApi {
  // Quizzes
  listQuizzes: () => Promise<QuizSummary[]>;
  getQuiz: (id: string) => Promise<QuizDocument | null>;
  saveQuiz: (input: UpsertQuizInput) => Promise<QuizDocument>;
  deleteQuiz: (id: string) => Promise<boolean>;
  duplicateQuiz: (id: string) => Promise<QuizDocument>;
  seedSampleQuizzes: () => Promise<QuizSummary[]>;

  // Media
  importMediaDialog: (allowedTypes?: MediaType[]) => Promise<MediaAssetRef | null>;
  importMediaPath: (filePath: string) => Promise<MediaAssetRef>;
  getPathForDroppedFile: (file: File) => string;

  // .sqz Sharing
  exportQuizSqz: (
    quizId: string
  ) => Promise<{ exported: boolean; filePath: string | null }>;
  importQuizSqzDialog: () => Promise<QuizDocument | null>;
  importQuizSqzPath: (filePath: string) => Promise<QuizDocument>;
  onExternalSqzOpened: (cb: (quizId: string) => void) => () => void;

  // Players & History
  listPlayers: () => Promise<SavedPlayer[]>;
  savePlayer: (input: UpsertPlayerInput) => Promise<SavedPlayer>;
  deletePlayer: (id: string) => Promise<boolean>;
  listHistory: () => Promise<MatchHistoryRecord[]>;
  recordMatch: (payload: SaveMatchPayload) => Promise<MatchHistoryRecord>;

  // Dual-Window Crowd Stage
  listDisplays: () => Promise<DisplayInfo[]>;
  openCrowdWindow: (opts?: {
    displayId?: number | null;
    fullscreen?: boolean;
  }) => Promise<CrowdWindowStatus>;
  closeCrowdWindow: () => Promise<CrowdWindowStatus>;
  setCrowdFullscreen: (fullscreen: boolean) => Promise<CrowdWindowStatus>;
  getCrowdStatus: () => Promise<CrowdWindowStatus>;
  onCrowdStatusChanged: (cb: (status: CrowdWindowStatus) => void) => () => void;

  pushCrowdState: (state: PublicGameState | null) => void;
  getCrowdState: () => Promise<PublicGameState | null>;
  onCrowdStateUpdated: (cb: (state: PublicGameState | null) => void) => () => void;

  sendCrowdCommand: (command: CrowdMediaCommand) => void;
  onCrowdCommand: (cb: (command: CrowdMediaCommand) => void) => () => void;
}

const quizApi: QuizDesktopApi = {
  listQuizzes: () => ipcRenderer.invoke(IPC_CHANNELS.QUIZ_LIST),
  getQuiz: (id) => ipcRenderer.invoke(IPC_CHANNELS.QUIZ_GET, id),
  saveQuiz: (input) => ipcRenderer.invoke(IPC_CHANNELS.QUIZ_SAVE, input),
  deleteQuiz: (id) => ipcRenderer.invoke(IPC_CHANNELS.QUIZ_DELETE, id),
  duplicateQuiz: (id) => ipcRenderer.invoke(IPC_CHANNELS.QUIZ_DUPLICATE, id),
  seedSampleQuizzes: () => ipcRenderer.invoke(IPC_CHANNELS.QUIZ_SEED_SAMPLES),

  importMediaDialog: (allowedTypes) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_IMPORT_DIALOG, allowedTypes),
  importMediaPath: (filePath) =>
    ipcRenderer.invoke(IPC_CHANNELS.MEDIA_IMPORT_PATH, filePath),
  getPathForDroppedFile: (file) => webUtils.getPathForFile(file),

  exportQuizSqz: (quizId) => ipcRenderer.invoke(IPC_CHANNELS.SQZ_EXPORT_DIALOG, quizId),
  importQuizSqzDialog: () => ipcRenderer.invoke(IPC_CHANNELS.SQZ_IMPORT_DIALOG),
  importQuizSqzPath: (filePath) =>
    ipcRenderer.invoke(IPC_CHANNELS.SQZ_IMPORT_PATH, filePath),
  onExternalSqzOpened: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, quizId: string) => cb(quizId);
    ipcRenderer.on(IPC_CHANNELS.SQZ_EXTERNAL_OPENED, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SQZ_EXTERNAL_OPENED, handler);
  },

  listPlayers: () => ipcRenderer.invoke(IPC_CHANNELS.PLAYERS_LIST),
  savePlayer: (input) => ipcRenderer.invoke(IPC_CHANNELS.PLAYERS_SAVE, input),
  deletePlayer: (id) => ipcRenderer.invoke(IPC_CHANNELS.PLAYERS_DELETE, id),
  listHistory: () => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_LIST),
  recordMatch: (payload) => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_RECORD, payload),

  listDisplays: () => ipcRenderer.invoke(IPC_CHANNELS.DISPLAYS_LIST),
  openCrowdWindow: (opts) => ipcRenderer.invoke(IPC_CHANNELS.CROWD_OPEN, opts),
  closeCrowdWindow: () => ipcRenderer.invoke(IPC_CHANNELS.CROWD_CLOSE),
  setCrowdFullscreen: (fullscreen) =>
    ipcRenderer.invoke(IPC_CHANNELS.CROWD_SET_FULLSCREEN, fullscreen),
  getCrowdStatus: () => ipcRenderer.invoke(IPC_CHANNELS.CROWD_GET_STATUS),
  onCrowdStatusChanged: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, status: CrowdWindowStatus) =>
      cb(status);
    ipcRenderer.on(IPC_CHANNELS.CROWD_STATUS_CHANGED, handler);
    return () =>
      ipcRenderer.removeListener(IPC_CHANNELS.CROWD_STATUS_CHANGED, handler);
  },

  pushCrowdState: (state) => ipcRenderer.send(IPC_CHANNELS.CROWD_PUSH_STATE, state),
  getCrowdState: () => ipcRenderer.invoke(IPC_CHANNELS.CROWD_GET_STATE),
  onCrowdStateUpdated: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, state: PublicGameState | null) =>
      cb(state);
    ipcRenderer.on(IPC_CHANNELS.CROWD_STATE_UPDATED, handler);
    return () =>
      ipcRenderer.removeListener(IPC_CHANNELS.CROWD_STATE_UPDATED, handler);
  },

  sendCrowdCommand: (command) =>
    ipcRenderer.send(IPC_CHANNELS.CROWD_SEND_COMMAND, command),
  onCrowdCommand: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, cmd: CrowdMediaCommand) => cb(cmd);
    ipcRenderer.on(IPC_CHANNELS.CROWD_COMMAND_RECEIVED, handler);
    return () =>
      ipcRenderer.removeListener(IPC_CHANNELS.CROWD_COMMAND_RECEIVED, handler);
  }
};

contextBridge.exposeInMainWorld('quizApi', quizApi);

