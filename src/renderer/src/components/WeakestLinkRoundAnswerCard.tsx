import React from 'react';
import type { WeakestLinkAnsweredQuestionRecord } from '@shared/game-state';

export type WeakestLinkRoundAnswerCardDensity =
  | 'comfortable'
  | 'compact'
  | 'dense';

interface Props {
  record: WeakestLinkAnsweredQuestionRecord;
  index: number;
  density?: WeakestLinkRoundAnswerCardDensity;
  clampLines?: number | null;
}

const DENSITY_STYLES: Record<
  WeakestLinkRoundAnswerCardDensity,
  {
    container: string;
    metaRow: string;
    badge: string;
    prompt: string;
    answerBox: string;
    answerText: string;
  }
> = {
  comfortable: {
    container: 'rounded-xl border p-3.5 space-y-2',
    metaRow: 'flex flex-wrap items-center justify-between gap-2',
    badge: 'rounded-full px-2.5 py-0.5 text-[11px] font-extrabold',
    prompt: 'text-sm font-bold leading-snug text-white break-words',
    answerBox: 'rounded-lg bg-slate-950/75 px-3 py-1.5',
    answerText: 'text-xs font-semibold text-amber-200 break-words'
  },
  compact: {
    container: 'rounded-xl border p-2.5 space-y-1.5',
    metaRow: 'flex flex-wrap items-center justify-between gap-1.5',
    badge: 'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
    prompt: 'text-xs font-bold leading-snug text-white break-words',
    answerBox: 'rounded-lg bg-slate-950/75 px-2.5 py-1',
    answerText: 'text-[11px] font-semibold text-amber-200 break-words'
  },
  dense: {
    container: 'rounded-lg border p-2 space-y-1',
    metaRow: 'flex flex-wrap items-center justify-between gap-1',
    badge: 'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold',
    prompt: 'text-[11px] font-bold leading-tight text-white break-words',
    answerBox: 'rounded-md bg-slate-950/75 px-2 py-1',
    answerText: 'text-[10px] font-semibold text-amber-200 break-words'
  }
};

/**
 * Renders one answered question card for a player inside the VOTING inspection popup.
 */
export const WeakestLinkRoundAnswerCard: React.FC<Props> = ({
  record,
  index,
  density = 'comfortable',
  clampLines = null
}) => {
  const styles = DENSITY_STYLES[density];
  const toneClass = record.isCorrect
    ? 'border-emerald-500/45 bg-emerald-950/25'
    : 'border-rose-500/50 bg-rose-950/25';
  const statusPillClass = record.isCorrect
    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
    : 'bg-rose-500/20 text-rose-300 border border-rose-500/40';

  const clampClass =
    clampLines === 2
      ? 'line-clamp-2'
      : clampLines === 3
        ? 'line-clamp-3'
        : '';

  return (
    <div
      data-voting-inspect-card="true"
      className={`${styles.container} ${toneClass}`}
    >
      <div className={styles.metaRow}>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-slate-950/80 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-300">
            Frage {index + 1}
          </span>
          {record.category && (
            <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
              {record.category}
            </span>
          )}
        </div>
        <span className={`${styles.badge} ${statusPillClass}`}>
          {record.isCorrect ? '✓ Richtig' : '✗ Falsch'}
        </span>
      </div>

      <p className={`${styles.prompt} ${clampClass}`}>{record.promptText}</p>

      <div className={styles.answerBox}>
        <p className={`${styles.answerText} ${clampLines ? 'line-clamp-2' : ''}`}>
          💡 Antwort: {record.answerText}
        </p>
      </div>
    </div>
  );
};

