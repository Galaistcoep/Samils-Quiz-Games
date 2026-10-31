import type { QuizDesktopApi } from '../../preload/index';

declare global {
  interface Window {
    quizApi: QuizDesktopApi;
  }
}

