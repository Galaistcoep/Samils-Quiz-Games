import React, { useEffect, useState } from 'react';
import type { GameMode, QuizDocument } from '@shared/schema';
import { CrowdShell } from './views/crowd/CrowdShell';
import { JeopardyEditor } from './views/editors/JeopardyEditor';
import { ScaleEditor } from './views/editors/ScaleEditor';
import { Top100Editor } from './views/editors/Top100Editor';
import { WeakestLinkEditor } from './views/editors/WeakestLinkEditor';
import { HomeView } from './views/HomeView';
import { LobbyView } from './views/LobbyView';
import { ModeratorShell } from './views/moderator/ModeratorShell';

type ModeratorScreen =
  | { kind: 'home' }
  | { kind: 'create'; mode: GameMode }
  | { kind: 'edit'; quiz: QuizDocument }
  | { kind: 'lobby'; quiz: QuizDocument }
  | { kind: 'live' };

export const App: React.FC = () => {
  const [isCrowdRoute, setIsCrowdRoute] = useState<boolean>(() =>
    window.location.hash.startsWith('#/crowd')
  );
  const [screen, setScreen] = useState<ModeratorScreen>({ kind: 'home' });

  useEffect(() => {
    const onHash = (): void => {
      setIsCrowdRoute(window.location.hash.startsWith('#/crowd'));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (isCrowdRoute) {
    return <CrowdShell />;
  }

  const openEditorForQuiz = async (quizId: string): Promise<void> => {
    const doc = await window.quizApi.getQuiz(quizId);
    if (doc) {
      setScreen({ kind: 'edit', quiz: doc });
    }
  };

  const openLobbyForQuiz = async (quizId: string): Promise<void> => {
    const doc = await window.quizApi.getQuiz(quizId);
    if (doc) {
      setScreen({ kind: 'lobby', quiz: doc });
    }
  };

  if (screen.kind === 'create') {
    if (screen.mode === 'jeopardy') {
      return (
        <JeopardyEditor
          existing={null}
          onCancel={() => setScreen({ kind: 'home' })}
          onSaved={() => setScreen({ kind: 'home' })}
        />
      );
    }
    if (screen.mode === 'scale') {
      return (
        <ScaleEditor
          existing={null}
          onCancel={() => setScreen({ kind: 'home' })}
          onSaved={() => setScreen({ kind: 'home' })}
        />
      );
    }
    if (screen.mode === 'top_100') {
      return (
        <Top100Editor
          existing={null}
          onCancel={() => setScreen({ kind: 'home' })}
          onSaved={() => setScreen({ kind: 'home' })}
        />
      );
    }
    return (
      <WeakestLinkEditor
        existing={null}
        onCancel={() => setScreen({ kind: 'home' })}
        onSaved={() => setScreen({ kind: 'home' })}
      />
    );
  }

  if (screen.kind === 'edit') {
    const { quiz } = screen;
    if (quiz.config.mode === 'jeopardy') {
      return (
        <JeopardyEditor
          existing={quiz}
          onCancel={() => setScreen({ kind: 'home' })}
          onSaved={() => setScreen({ kind: 'home' })}
        />
      );
    }
    if (quiz.config.mode === 'scale') {
      return (
        <ScaleEditor
          existing={quiz}
          onCancel={() => setScreen({ kind: 'home' })}
          onSaved={() => setScreen({ kind: 'home' })}
        />
      );
    }
    if (quiz.config.mode === 'top_100') {
      return (
        <Top100Editor
          existing={quiz}
          onCancel={() => setScreen({ kind: 'home' })}
          onSaved={() => setScreen({ kind: 'home' })}
        />
      );
    }
    return (
      <WeakestLinkEditor
        existing={quiz}
        onCancel={() => setScreen({ kind: 'home' })}
        onSaved={() => setScreen({ kind: 'home' })}
      />
    );
  }

  if (screen.kind === 'lobby') {
    return (
      <LobbyView
        quiz={screen.quiz}
        onBack={() => setScreen({ kind: 'home' })}
        onMatchStarted={() => setScreen({ kind: 'live' })}
      />
    );
  }

  if (screen.kind === 'live') {
    return (
      <ModeratorShell onExitToLibrary={() => setScreen({ kind: 'home' })} />
    );
  }

  return (
    <HomeView
      onCreateNew={(mode) => setScreen({ kind: 'create', mode })}
      onEditQuiz={(id) => void openEditorForQuiz(id)}
      onPlayQuiz={(id) => void openLobbyForQuiz(id)}
    />
  );
};

