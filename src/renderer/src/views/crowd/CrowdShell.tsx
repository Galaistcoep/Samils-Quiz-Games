import React, { useEffect, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import type { CrowdMediaCommand, PublicGameState } from '@shared/game-state';
import { playSynthesizedSfx } from '../../audio/sfx';
import { JeopardyCrowd } from './JeopardyCrowd';
import { PodiumCrowd } from './PodiumCrowd';
import { ScaleCrowd } from './ScaleCrowd';
import { Top100Crowd } from './Top100Crowd';
import { WeakestLinkCrowd } from './WeakestLinkCrowd';

export const CrowdShell: React.FC = () => {
  const [state, setState] = useState<PublicGameState | null>(null);
  const [incomingCommand, setIncomingCommand] =
    useState<CrowdMediaCommand | null>(null);

  useEffect(() => {
    void window.quizApi.getCrowdState().then(setState);

    const unsubState = window.quizApi.onCrowdStateUpdated((next) => {
      setState(next);
    });

    const unsubCmd = window.quizApi.onCrowdCommand((cmd) => {
      if (cmd.type === 'sfx' && cmd.sfx) {
        playSynthesizedSfx(cmd.sfx);
      } else {
        setIncomingCommand(cmd);
      }
    });

    return () => {
      unsubState();
      unsubCmd();
    };
  }, []);

  return (
    <div className="h-full w-full select-none overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/60 via-slate-950 to-black text-white">
      {!state ? (
        <div className="flex h-full flex-col items-center justify-center p-10 text-center">
          <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-2xl shadow-indigo-600/40">
            <Gamepad2 className="h-12 w-12" />
          </div>
          <h1 className="text-5xl font-black tracking-tight text-white">
            Samil&apos;s Quiz Games
          </h1>
          <p className="mt-3 text-lg font-medium text-indigo-300">
            Publikums-Bühne verbunden • Gleich geht&apos;s los!
          </p>
        </div>
      ) : state.phase === 'FINISHED' ? (
        <PodiumCrowd state={state} />
      ) : state.mode === 'jeopardy' ? (
        <JeopardyCrowd state={state} incomingCommand={incomingCommand} />
      ) : state.mode === 'scale' ? (
        <ScaleCrowd state={state} incomingCommand={incomingCommand} />
      ) : state.mode === 'top_100' ? (
        <Top100Crowd state={state} />
      ) : (
        <WeakestLinkCrowd state={state} incomingCommand={incomingCommand} />
      )}
    </div>
  );
};

