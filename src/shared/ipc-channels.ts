export const IPC_CHANNELS = {
  // Quizzes
  QUIZ_LIST: 'quiz:list',
  QUIZ_GET: 'quiz:get',
  QUIZ_SAVE: 'quiz:save',
  QUIZ_DELETE: 'quiz:delete',
  QUIZ_DUPLICATE: 'quiz:duplicate',
  QUIZ_SEED_SAMPLES: 'quiz:seed-samples',

  // Media Vault
  MEDIA_IMPORT_DIALOG: 'media:import-dialog',
  MEDIA_IMPORT_PATH: 'media:import-path',

  // .sqz Export & Import
  SQZ_EXPORT_DIALOG: 'sqz:export-dialog',
  SQZ_IMPORT_DIALOG: 'sqz:import-dialog',
  SQZ_IMPORT_PATH: 'sqz:import-path',
  SQZ_EXTERNAL_OPENED: 'sqz:external-opened',

  // Saved Players & Match History
  PLAYERS_LIST: 'players:list',
  PLAYERS_SAVE: 'players:save',
  PLAYERS_DELETE: 'players:delete',
  HISTORY_LIST: 'history:list',
  HISTORY_RECORD: 'history:record',

  // Crowd Window & Dual-Screen Sync
  DISPLAYS_LIST: 'crowd:displays-list',
  CROWD_OPEN: 'crowd:open',
  CROWD_CLOSE: 'crowd:close',
  CROWD_SET_FULLSCREEN: 'crowd:set-fullscreen',
  CROWD_GET_STATUS: 'crowd:get-status',
  CROWD_STATUS_CHANGED: 'crowd:status-changed',
  CROWD_PUSH_STATE: 'crowd:push-state',
  CROWD_GET_STATE: 'crowd:get-state',
  CROWD_STATE_UPDATED: 'crowd:state-updated',
  CROWD_SEND_COMMAND: 'crowd:send-command',
  CROWD_COMMAND_RECEIVED: 'crowd:command-received'
} as const;

