import { create } from 'zustand';
import type {
  CrowdMediaCommand,
  CrowdWindowStatus,
  FullGameSession,
  SfxName
} from '@shared/game-state';
import type { QuizDocument } from '@shared/schema';
import { playSynthesizedSfx } from '../audio/sfx';
import { createJeopardySession } from '../engine/jeopardy-engine';
import { toPublicGameState } from '../engine/public-projector';
import { createScaleSession } from '../engine/scale-engine';
import { createTop100Session } from '../engine/top100-engine';
import { createWeakestLinkSession } from '../engine/weakest-link-engine';

interface SessionStore {
  session: FullGameSession | null;
  undoStack: FullGameSession[];
  crowdStatus: CrowdWindowStatus;
  sfxMuted: boolean;

  setCrowdStatus: (status: CrowdWindowStatus) => void;
  setSfxMuted: (muted: boolean) => void;

  startSession: (
    quiz: QuizDocument,
    roster: Array<{ id: string; name: string; color: string; avatar: string }>,
    options?: {
      startingLives?: number;
      timerSeconds?: number | null;
      questionsPerRoundPerPlayer?: number;
      randomizeCrowdOrder?: boolean;
      guessesPerPlayer?: number;
    }
  ) => void;

  updateSession: (
    updater: (prev: FullGameSession) => FullGameSession,
    opts?: { recordUndo?: boolean; sfx?: SfxName }
  ) => void;

  adjustPlayerScore: (playerId: string, delta: number) => void;
  adjustPlayerLives: (playerId: string, delta: number) => void;
  toggleTimerRunning: () => void;
  resetTimer: (seconds?: number) => void;
  tickTimerSecond: () => void;
  finishSessionNow: () => void;
  undoLastAction: () => void;
  clearSession: () => void;

  triggerSfx: (sfx: SfxName) => void;
  sendMediaCommand: (
    type: 'media-play' | 'media-pause' | 'media-restart' | 'media-mute',
    muted?: boolean
  ) => void;
}

function broadcastToCrowd(session: FullGameSession | null): void {
  if (typeof window === 'undefined' || !window.quizApi) return;
  window.quizApi.pushCrowdState(session ? toPublicGameState(session) : null);
}

export const useSessionStore = create<SessionStore>((set, get) => ({
  session: null,
  undoStack: [],
  crowdStatus: { isOpen: false, isFullscreen: false, displayId: null },
  sfxMuted: false,

  setCrowdStatus: (status) => set({ crowdStatus: status }),
  setSfxMuted: (muted) => set({ sfxMuted: muted }),

  startSession: (quiz, roster, options) => {
    let initial: FullGameSession;
    if (quiz.config.mode === 'jeopardy') {
      initial = createJeopardySession(
        quiz.id,
        quiz.title,
        quiz.config,
        quiz.mediaMap,
        roster
      );
    } else if (quiz.config.mode === 'scale') {
      initial = createScaleSession(
        quiz.id,
        quiz.title,
        quiz.config,
        quiz.mediaMap,
        roster,
        options?.startingLives,
        options?.timerSeconds,
        options?.randomizeCrowdOrder
      );
    } else if (quiz.config.mode === 'top_100') {
      initial = createTop100Session(
        quiz.id,
        quiz.title,
        quiz.config,
        quiz.mediaMap,
        roster,
        options?.guessesPerPlayer
      );
    } else {
      initial = createWeakestLinkSession(
        quiz.id,
        quiz.title,
        quiz.config,
        quiz.mediaMap,
        roster,
        options?.startingLives,
        options?.questionsPerRoundPerPlayer
      );
    }

    set({ session: initial, undoStack: [] });
    broadcastToCrowd(initial);
  },

  updateSession: (updater, opts) => {
    const prev = get().session;
    if (!prev) return;

    const next = updater(prev);
    const shouldUndo = opts?.recordUndo ?? true;
    const undoStack = shouldUndo
      ? [...get().undoStack.slice(-24), prev]
      : get().undoStack;

    set({ session: next, undoStack });
    broadcastToCrowd(next);

    if (opts?.sfx) {
      get().triggerSfx(opts.sfx);
    }
  },

  adjustPlayerScore: (playerId, delta) => {
    get().updateSession((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.id === playerId ? { ...p, score: p.score + delta } : p
      )
    }));
  },

  adjustPlayerLives: (playerId, delta) => {
    get().updateSession((prev) => {
      const players = prev.players.map((p) => {
        if (p.id !== playerId) return p;
        const nextLives = Math.max(0, p.lives + delta);
        return {
          ...p,
          lives: nextLives,
          maxLives: Math.max(p.maxLives, nextLives),
          eliminated: nextLives === 0
        };
      });

      if (prev.mode === 'scale') {
        const eliminationCycleByPlayerId = {
          ...prev.eliminationCycleByPlayerId
        };
        const target = players.find((p) => p.id === playerId);
        if (target) {
          if (target.eliminated) {
            eliminationCycleByPlayerId[playerId] = prev.turnCycle;
          } else {
            delete eliminationCycleByPlayerId[playerId];
          }
        }
        return {
          ...prev,
          players,
          eliminationCycleByPlayerId
        };
      }

      return {
        ...prev,
        players
      };
    });
  },

  toggleTimerRunning: () => {
    get().updateSession(
      (prev) => {
        if (!prev.timer) return prev;
        return {
          ...prev,
          timer: { ...prev.timer, running: !prev.timer.running }
        };
      },
      { recordUndo: false }
    );
  },

  resetTimer: (seconds) => {
    get().updateSession(
      (prev) => {
        const total = seconds ?? prev.timer?.totalSeconds ?? 60;
        return {
          ...prev,
          timer: { remainingSeconds: total, totalSeconds: total, running: false }
        };
      },
      { recordUndo: false }
    );
  },

  tickTimerSecond: () => {
    const prev = get().session;
    if (!prev || !prev.timer || !prev.timer.running) return;

    const nextRemaining = Math.max(0, prev.timer.remainingSeconds - 1);
    const stillRunning = nextRemaining > 0;
    const next: FullGameSession = {
      ...prev,
      timer: {
        ...prev.timer,
        remainingSeconds: nextRemaining,
        running: stillRunning
      }
    };

    set({ session: next });
    broadcastToCrowd(next);

    if (nextRemaining === 0) {
      get().triggerSfx('buzzer');
    } else if (nextRemaining <= 5) {
      get().triggerSfx('tick');
    }
  },

  finishSessionNow: () => {
    get().updateSession(
      (prev) => ({
        ...prev,
        phase: 'FINISHED'
      }),
      { sfx: 'fanfare' }
    );
  },

  undoLastAction: () => {
    const stack = get().undoStack;
    if (stack.length === 0) return;
    const restored = stack[stack.length - 1];
    set({ session: restored, undoStack: stack.slice(0, -1) });
    broadcastToCrowd(restored);
  },

  clearSession: () => {
    set({ session: null, undoStack: [] });
    broadcastToCrowd(null);
  },

  triggerSfx: (sfx) => {
    if (get().sfxMuted) return;
    const { crowdStatus } = get();
    // Play audio in Crowd Window if open to avoid echo; fallback to Moderator Window if closed
    if (crowdStatus.isOpen && typeof window !== 'undefined' && window.quizApi) {
      const cmd: CrowdMediaCommand = {
        commandId: `${Date.now()}-${Math.random()}`,
        type: 'sfx',
        sfx
      };
      window.quizApi.sendCrowdCommand(cmd);
    } else {
      playSynthesizedSfx(sfx);
    }
  },

  sendMediaCommand: (type, muted) => {
    if (typeof window === 'undefined' || !window.quizApi) return;
    window.quizApi.sendCrowdCommand({
      commandId: `${Date.now()}-${Math.random()}`,
      type,
      muted
    });
  }
}));

