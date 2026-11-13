export interface FinalRevealQuestionInput {
  promptText: string;
  answerText: string;
  category?: string;
}

export interface FinalRevealLayoutInput {
  containerWidth: number;
  containerHeight: number;
  questions: FinalRevealQuestionInput[];
  player1Name?: string;
  player2Name?: string;
  tightnessLevel?: number;
}

export interface FinalRevealLayout {
  columns: number;
  rows: number;
  gapX: number;
  gapY: number;
  cellWidth: number;
  rowHeight: number;
  rowMaxHeights: number[];
  padX: number;
  padY: number;
  innerGap: number;
  badgePadX: number;
  badgePadY: number;
  answerPadX: number;
  answerPadY: number;
  playerPadX: number;
  playerPadY: number;
  playerGap: number;
  promptFontSize: number;
  answerFontSize: number;
  metaFontSize: number;
  answerPrefix: string;
  compactStatus: boolean;
  fitsWithoutClipping: boolean;
}

const BASE_FONT_STEPS = [
  20, 18.5, 17, 16, 15, 14, 13, 12, 11, 10.5, 10, 9.5, 9, 8.5, 8, 7.5, 7
];

function clamp(min: number, max: number, value: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

/**
 * Estimates wrapped line counts for mixed-case bold text with `overflow-wrap: anywhere`.
 */
export function estimateFinalRevealWrappedLines(
  text: string,
  maxTextWidth: number,
  fontSize: number,
  charWidthRatio = 0.58
): number {
  const trimmed = text.trim();
  if (!trimmed) return 1;

  const avgCharWidth = Math.max(3.5, fontSize * charWidthRatio);
  const charsPerLine = Math.max(4, Math.floor(maxTextWidth / avgCharWidth));
  const words = trimmed.split(/\s+/);

  let lines = 1;
  let currentLineLength = 0;

  for (const word of words) {
    if (word.length > charsPerLine) {
      if (currentLineLength > 0) {
        lines += 1;
        currentLineLength = 0;
      }
      const extraLines = Math.ceil(word.length / charsPerLine);
      lines += extraLines - 1;
      const remainder = word.length % charsPerLine;
      currentLineLength = remainder === 0 ? charsPerLine : remainder;
      continue;
    }

    if (currentLineLength === 0) {
      currentLineLength = word.length;
    } else if (currentLineLength + 1 + word.length <= charsPerLine) {
      currentLineLength += 1 + word.length;
    } else {
      lines += 1;
      currentLineLength = word.length;
    }
  }

  return Math.max(1, lines);
}

interface CandidateMetrics {
  layout: FinalRevealLayout;
  totalNeededHeight: number;
  maxLinesSum: number;
}

function buildCandidateMetrics(
  questions: FinalRevealQuestionInput[],
  cols: number,
  basePromptFont: number,
  innerW: number,
  innerH: number,
  tightness: number,
  p1Name: string,
  p2Name: string
): CandidateMetrics {
  const count = questions.length;
  const rows = Math.ceil(count / cols);
  const tightScale = Math.pow(0.9, tightness);
  const charWidthRatio = 0.58 + tightness * 0.03;

  const rawGapX = cols <= 1 ? 0 : cols <= 3 ? 16 : cols <= 5 ? 12 : 8;
  const gapX =
    cols <= 1
      ? 0
      : Math.min(rawGapX, Math.floor((innerW * 0.14) / (cols - 1)));
  const rawGapY = rows <= 1 ? 0 : rows <= 2 ? 14 : rows <= 3 ? 10 : 8;
  const gapY =
    rows <= 1
      ? 0
      : Math.min(rawGapY, Math.floor((innerH * 0.14) / (rows - 1)));

  const rawCellWidth = Math.floor((innerW - gapX * (cols - 1)) / cols);
  const cellWidth =
    cols === 1
      ? Math.min(rawCellWidth, 860)
      : cols === 2
        ? Math.min(rawCellWidth, 700)
        : rawCellWidth;

  const promptFontSize = roundHalf(
    Math.max(6.5, basePromptFont * tightScale)
  );
  const answerFontSize = roundHalf(Math.max(6.5, promptFontSize * 0.86));
  const metaFontSize = roundHalf(Math.max(6.5, promptFontSize * 0.74));

  const padScale = 1 - tightness * 0.04;
  const padX = clamp(6, 20, Math.round(promptFontSize * 1.15 * padScale));
  const padY = clamp(5, 18, Math.round(promptFontSize * 0.95 * padScale));
  const innerGap = clamp(3, 12, Math.round(promptFontSize * 0.55));
  const badgePadX = clamp(5, 10, Math.round(metaFontSize * 0.7));
  const badgePadY = clamp(1, 4, Math.round(metaFontSize * 0.25));
  const answerPadX = clamp(6, 14, Math.round(answerFontSize * 0.85));
  const answerPadY = clamp(3, 8, Math.round(answerFontSize * 0.45));
  const playerPadX = clamp(6, 14, Math.round(metaFontSize * 0.85));
  const playerPadY = clamp(3, 9, Math.round(metaFontSize * 0.5));
  const playerGap = clamp(4, 12, Math.round(promptFontSize * 0.6));

  const contentWidth = Math.max(60, cellWidth - padX * 2 - 2);

  const answerPrefix =
    cellWidth >= 340 && promptFontSize >= 12
      ? 'Richtige Antwort: '
      : cellWidth >= 230 && promptFontSize >= 10
        ? 'Antwort: '
        : '';

  const pillWidth = (contentWidth - playerGap) / 2;
  const longStatusWidth = 9 * metaFontSize * 0.62;
  const longestPlayerLen = Math.min(
    12,
    Math.max(p1Name.trim().length, p2Name.trim().length, 4)
  );
  const minNameWidth = Math.min(54, longestPlayerLen * metaFontSize * 0.55);
  const compactStatus =
    cellWidth < 265 ||
    promptFontSize < 10.5 ||
    pillWidth - playerPadX * 2 - longStatusWidth < minNameWidth;

  const headerH = Math.ceil(metaFontSize * 1.25) + badgePadY * 2;
  const bodyGap = Math.max(3, Math.round(innerGap * 0.85));
  const playerH = Math.ceil(metaFontSize * 1.25) + playerPadY * 2 + 2;
  const answerTextWidth = Math.max(48, contentWidth - answerPadX * 2 - 2);

  const cardHeights: number[] = [];
  let maxLinesSum = 0;

  for (const q of questions) {
    const promptLines = estimateFinalRevealWrappedLines(
      q.promptText,
      contentWidth,
      promptFontSize,
      charWidthRatio
    );
    const answerLines = estimateFinalRevealWrappedLines(
      `💡 ${answerPrefix}${q.answerText}`,
      answerTextWidth,
      answerFontSize,
      charWidthRatio
    );

    maxLinesSum += promptLines + answerLines;

    const promptH = promptLines * Math.ceil(promptFontSize * 1.25);
    const answerH =
      answerLines * Math.ceil(answerFontSize * 1.25) + answerPadY * 2 + 2;

    const cardH =
      padY * 2 +
      2 +
      headerH +
      promptH +
      bodyGap +
      answerH +
      playerH +
      innerGap * 2 +
      4;

    cardHeights.push(cardH);
  }

  const rowNeededHeights: number[] = [];
  for (let r = 0; r < rows; r += 1) {
    const slice = cardHeights.slice(r * cols, (r + 1) * cols);
    rowNeededHeights.push(Math.max(...slice));
  }

  const cardsHeightSum = rowNeededHeights.reduce((acc, h) => acc + h, 0);
  const totalNeededHeight = cardsHeightSum + gapY * (rows - 1);
  const uniformRowHeight = Math.max(
    40,
    Math.floor((innerH - gapY * (rows - 1)) / rows)
  );
  const fitsWithoutClipping = totalNeededHeight <= innerH;

  let rowMaxHeights: number[];
  if (fitsWithoutClipping) {
    const slack = innerH - totalNeededHeight;
    const extraPerRow = Math.floor(slack / rows);
    rowMaxHeights = rowNeededHeights.map((h) => h + extraPerRow);
  } else {
    const availableForCards = Math.max(
      rows * 36,
      innerH - gapY * (rows - 1)
    );
    const ratio = availableForCards / Math.max(1, cardsHeightSum);
    rowMaxHeights = rowNeededHeights.map((h) =>
      Math.max(36, Math.floor(h * ratio))
    );
  }

  return {
    layout: {
      columns: cols,
      rows,
      gapX,
      gapY,
      cellWidth,
      rowHeight: uniformRowHeight,
      rowMaxHeights,
      padX,
      padY,
      innerGap,
      badgePadX,
      badgePadY,
      answerPadX,
      answerPadY,
      playerPadX,
      playerPadY,
      playerGap,
      promptFontSize,
      answerFontSize,
      metaFontSize,
      answerPrefix,
      compactStatus,
      fitsWithoutClipping
    },
    totalNeededHeight,
    maxLinesSum
  };
}

/**
 * Computes a responsive multi-column grid layout for the Weakest Link ("Der Dümmste fliegt")
 * final reveal screen so all revealed questions & answers remain visible inside the viewport
 * without going out of bounds.
 */
export function computeWeakestLinkFinalRevealLayout(
  input: FinalRevealLayoutInput
): FinalRevealLayout {
  const innerW = Math.max(200, Math.floor(input.containerWidth) - 8);
  const innerH = Math.max(120, Math.floor(input.containerHeight) - 8);
  const count = input.questions.length;
  const tightness = clamp(0, 8, Math.floor(input.tightnessLevel ?? 0));
  const p1Name = input.player1Name ?? 'Spieler 1';
  const p2Name = input.player2Name ?? 'Spieler 2';

  if (count === 0) {
    return {
      columns: 1,
      rows: 0,
      gapX: 16,
      gapY: 14,
      cellWidth: Math.min(innerW, 860),
      rowHeight: innerH,
      rowMaxHeights: [],
      padX: 16,
      padY: 14,
      innerGap: 8,
      badgePadX: 8,
      badgePadY: 2,
      answerPadX: 10,
      answerPadY: 5,
      playerPadX: 10,
      playerPadY: 6,
      playerGap: 10,
      promptFontSize: 16,
      answerFontSize: 14,
      metaFontSize: 12,
      answerPrefix: 'Richtige Antwort: ',
      compactStatus: false,
      fitsWithoutClipping: true
    };
  }

  const maxCols = Math.min(count, Math.max(1, Math.floor(innerW / 120)));

  let bestScore = -Infinity;
  let bestFittingLayout: FinalRevealLayout | null = null;

  let bestFallbackRatio = Infinity;
  let bestFallbackLayout: FinalRevealLayout | null = null;

  for (let cols = 1; cols <= maxCols; cols += 1) {
    const rows = Math.ceil(count / cols);
    const emptySlots = cols * rows - count;

    for (const baseFont of BASE_FONT_STEPS) {
      const candidate = buildCandidateMetrics(
        input.questions,
        cols,
        baseFont,
        innerW,
        innerH,
        tightness,
        p1Name,
        p2Name
      );
      const { layout, totalNeededHeight, maxLinesSum } = candidate;

      if (layout.fitsWithoutClipping) {
        const skinnyPenalty =
          cols > 1 && layout.cellWidth < 220
            ? (220 - layout.cellWidth) * 2
            : 0;
        const statusBonus =
          count > 1 && rows > 1 && !layout.compactStatus ? 25 : 0;

        const score =
          layout.promptFontSize * 1000 -
          maxLinesSum * 8 -
          emptySlots * 35 -
          skinnyPenalty +
          statusBonus;

        if (score > bestScore) {
          bestScore = score;
          bestFittingLayout = layout;
        }
        // Smaller fonts for the same column count won't improve promptFontSize
        break;
      }

      const overflowRatio = totalNeededHeight / innerH;
      if (overflowRatio < bestFallbackRatio) {
        bestFallbackRatio = overflowRatio;
        bestFallbackLayout = layout;
      }
    }
  }

  if (bestFittingLayout) return bestFittingLayout;
  if (bestFallbackLayout) return bestFallbackLayout;

  return buildCandidateMetrics(
    input.questions,
    Math.min(count, maxCols),
    7,
    innerW,
    innerH,
    tightness,
    p1Name,
    p2Name
  ).layout;
}

