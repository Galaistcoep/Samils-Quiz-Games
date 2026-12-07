export interface Top100GridEntryInput {
  rank: number;
  label: string;
  detail?: string;
}

export interface Top100GridLayoutInput {
  containerWidth: number;
  containerHeight: number;
  entries: Top100GridEntryInput[];
  tightnessLevel?: number;
}

export interface Top100GridLayout {
  columns: number;
  rows: number;
  gapX: number;
  gapY: number;
  cellWidth: number;
  rowHeight: number;
  padX: number;
  padY: number;
  rankFontSize: number;
  labelFontSize: number;
  metaFontSize: number;
  showDetail: boolean;
  showAvatar: boolean;
  singleLineLabel: boolean;
  compactMode: boolean;
  fitsWithoutClipping: boolean;
}

const FONT_STEPS = [
  20, 18.5, 17, 16, 15, 14, 13, 12, 11.5, 11, 10.5, 10, 9.5, 9, 8.5, 8
];

function clamp(min: number, max: number, value: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

function estimateSingleRowWrappedLines(
  text: string,
  maxWidth: number,
  fontSize: number
): number {
  const trimmed = text.trim();
  if (!trimmed) return 1;
  const charW = Math.max(3.8, fontSize * 0.56);
  const charsPerLine = Math.max(4, Math.floor(maxWidth / charW));
  return Math.max(1, Math.ceil(trimmed.length / charsPerLine));
}

/**
 * Computes a responsive column-major grid layout for the Top 100 Crowd board so
 * anywhere from 1 to 100 revealed entries fit cleanly inside the viewport without
 * scrollbars or out-of-bounds overflow.
 */
export function computeTop100GridLayout(
  input: Top100GridLayoutInput
): Top100GridLayout {
  const innerW = Math.max(240, Math.floor(input.containerWidth) - 8);
  const innerH = Math.max(140, Math.floor(input.containerHeight) - 8);
  const count = input.entries.length;
  const tightness = clamp(0, 8, Math.floor(input.tightnessLevel ?? 0));

  if (count === 0) {
    return {
      columns: 1,
      rows: 0,
      gapX: 12,
      gapY: 10,
      cellWidth: Math.min(innerW, 760),
      rowHeight: innerH,
      padX: 16,
      padY: 12,
      rankFontSize: 18,
      labelFontSize: 18,
      metaFontSize: 13,
      showDetail: true,
      showAvatar: true,
      singleLineLabel: false,
      compactMode: false,
      fitsWithoutClipping: true
    };
  }

  const tightScale = Math.pow(0.92, tightness);
  const hasAnyDetail = input.entries.some((e) => Boolean(e.detail?.trim()));
  const minCellWidth = count >= 55 ? 72 : count >= 25 ? 104 : 140;
  const maxCols = Math.min(
    count,
    Math.max(1, Math.floor(innerW / minCellWidth))
  );

  let bestScore = -Infinity;
  let bestFitting: Top100GridLayout | null = null;
  let bestFallbackOverflow = Infinity;
  let bestFallback: Top100GridLayout | null = null;

  for (let cols = 1; cols <= maxCols; cols += 1) {
    const rows = Math.ceil(count / cols);
    const rawGapX = cols <= 1 ? 0 : cols <= 3 ? 14 : cols <= 6 ? 10 : 6;
    const gapX =
      cols <= 1
        ? 0
        : Math.min(rawGapX, Math.floor((innerW * 0.14) / (cols - 1)));
    const rawGapY = rows <= 4 ? 10 : rows <= 8 ? 7 : rows <= 12 ? 5 : 3;
    const gapY =
      rows <= 1
        ? 0
        : Math.min(rawGapY, Math.floor((innerH * 0.14) / (rows - 1)));

    const rawCellWidth = Math.floor((innerW - gapX * (cols - 1)) / cols);
    const cellWidth =
      cols === 1
        ? Math.min(rawCellWidth, 860)
        : cols === 2
          ? Math.min(rawCellWidth, 620)
          : rawCellWidth;
    const maxRowHeight = Math.floor((innerH - gapY * (rows - 1)) / rows);

    if (cellWidth < 68 || maxRowHeight < 14) continue;

    for (const baseFont of FONT_STEPS) {
      const labelFontSize = roundHalf(Math.max(7.5, baseFont * tightScale));
      const rankFontSize = roundHalf(
        Math.max(7.5, labelFontSize * (cols >= 7 ? 0.92 : 0.96))
      );
      const metaFontSize = roundHalf(Math.max(7, labelFontSize * 0.8));

      const padY = clamp(1, 12, Math.floor(maxRowHeight * 0.14));
      const padX = clamp(4, 14, Math.round(labelFontSize * 0.72));
      const lineH = Math.ceil(labelFontSize * 1.2);
      const singleLineMinRowH = lineH + padY * 2 + 2;

      const compactMode = maxRowHeight < 30 || cellWidth < 135;
      const showAvatar = cellWidth >= 112;
      const showDetail =
        hasAnyDetail && maxRowHeight >= 38 && cellWidth >= 195 && !compactMode;
      const singleLineLabel =
        maxRowHeight < lineH * 2 + padY * 2 + 2 || cols >= 5 || tightness > 0;

      const badgeReserve =
        (cols >= 7 ? 26 : 36) +
        (showAvatar ? 24 : 0) +
        (cols >= 7 ? 28 : 44) +
        padX * 2;
      const textWidth = Math.max(24, cellWidth - badgeReserve);

      let neededRowHeight = singleLineMinRowH;
      if (!singleLineLabel) {
        let maxLines = 1;
        for (const entry of input.entries) {
          const lines = Math.min(
            2,
            estimateSingleRowWrappedLines(entry.label, textWidth, labelFontSize)
          );
          if (lines > maxLines) maxLines = lines;
        }
        const detailExtra = showDetail ? Math.ceil(metaFontSize * 1.2) + 2 : 0;
        neededRowHeight =
          Math.max(1, maxLines) * lineH + detailExtra + padY * 2 + 2;
      }

      const fits = neededRowHeight <= maxRowHeight;
      const totalUsedHeight =
        rows * maxRowHeight + Math.max(0, rows - 1) * gapY;
      const totalUsedWidth =
        cols * cellWidth + Math.max(0, cols - 1) * gapX;

      const rowHeight = fits
        ? Math.min(maxRowHeight, Math.max(neededRowHeight, Math.min(64, maxRowHeight)))
        : maxRowHeight;

      const candidateLayout: Top100GridLayout = {
        columns: cols,
        rows,
        gapX,
        gapY,
        cellWidth,
        rowHeight,
        padX,
        padY,
        rankFontSize,
        labelFontSize,
        metaFontSize,
        showDetail,
        showAvatar,
        singleLineLabel,
        compactMode,
        fitsWithoutClipping:
          fits && totalUsedWidth <= innerW && totalUsedHeight <= innerH
      };

      if (candidateLayout.fitsWithoutClipping) {
        const emptySlots = cols * rows - count;
        const skinnyPenalty =
          cols > 1 && cellWidth < 150 ? (150 - cellWidth) * 3 : 0;
        const multiColBonus =
          count >= 12 && cols >= 2 && rowHeight >= 24 ? 120 : 0;
        const wrapBonus = singleLineLabel ? 0 : 40;
        const score =
          labelFontSize * 1000 +
          rowHeight * 8 -
          emptySlots * 20 -
          skinnyPenalty +
          multiColBonus +
          wrapBonus;

        if (score > bestScore) {
          bestScore = score;
          bestFitting = candidateLayout;
        }
        // Largest fitting font found for this column count
        break;
      }

      const overflowRatio = neededRowHeight / Math.max(1, maxRowHeight);
      if (overflowRatio < bestFallbackOverflow) {
        bestFallbackOverflow = overflowRatio;
        bestFallback = candidateLayout;
      }
    }
  }

  if (bestFitting) return bestFitting;
  if (bestFallback) return bestFallback;

  const fallbackCols = Math.min(count, Math.max(1, maxCols));
  const fallbackRows = Math.ceil(count / fallbackCols);
  const gapX = fallbackCols > 1 ? 4 : 0;
  const gapY = fallbackRows > 1 ? 2 : 0;
  return {
    columns: fallbackCols,
    rows: fallbackRows,
    gapX,
    gapY,
    cellWidth: Math.max(
      40,
      Math.floor((innerW - gapX * (fallbackCols - 1)) / fallbackCols)
    ),
    rowHeight: Math.max(
      14,
      Math.floor((innerH - gapY * (fallbackRows - 1)) / fallbackRows)
    ),
    padX: 4,
    padY: 1,
    rankFontSize: 7.5,
    labelFontSize: 8,
    metaFontSize: 7,
    showDetail: false,
    showAvatar: false,
    singleLineLabel: true,
    compactMode: true,
    fitsWithoutClipping: true
  };
}
