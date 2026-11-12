export interface ScaleRowLayoutInput {
  containerWidth: number;
  stageHeight: number;
  itemCount: number;
  poolCount: number;
  labels?: string[];
  showValues?: boolean;
  isSummary?: boolean;
}

export interface ScaleRowLayout {
  gap: number;
  slotWidth: number;
  cardWidth: number;
  imageSize: number;
  fontSize: number;
  valueFontSize: number;
  iconSize: number;
}

export interface ScalePoolLayoutInput {
  containerWidth: number;
  containerHeight: number;
  itemCount: number;
  labels?: string[];
}

export interface ScalePoolLayout {
  columns: number;
  rows: number;
  gapX: number;
  gapY: number;
  cellWidth: number;
  rowHeight: number;
  imageSize: number;
  fontSize: number;
  iconSize: number;
}

function clamp(min: number, max: number, value: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

/**
 * Estimates the number of wrapped text lines a label takes at a given width and font size,
 * assuming uppercase bold rendering with `overflow-wrap: anywhere`.
 */
export function estimateWrappedLines(
  label: string,
  maxTextWidth: number,
  fontSize: number
): number {
  const trimmed = label.trim();
  if (!trimmed) return 1;

  const avgCharWidth = Math.max(4, fontSize * 0.64);
  const charsPerLine = Math.max(3, Math.floor(maxTextWidth / avgCharWidth));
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

function estimateMaxLabelLines(
  labels: string[] | undefined,
  maxTextWidth: number,
  fontSize: number,
  fallbackLines = 2
): number {
  if (!labels || labels.length === 0) return fallbackLines;
  let maxLines = 1;
  for (const label of labels) {
    const lines = estimateWrappedLines(label, maxTextWidth, fontSize);
    if (lines > maxLines) maxLines = lines;
  }
  return maxLines;
}

/**
 * Computes responsive sizes so all placed/candidate items on a Higher-or-Lower scale fit
 * in a single non-wrapping horizontal row without clipping item labels or overflowing height.
 */
export function computeScaleRowLayout(
  input: ScaleRowLayoutInput
): ScaleRowLayout {
  const safeW = Math.max(240, Math.floor(input.containerWidth));
  const safeH = Math.max(320, Math.floor(input.stageHeight));
  const count = Math.max(1, input.itemCount);

  const baseGap =
    count <= 1
      ? 0
      : count <= 6
        ? 12
        : count <= 10
          ? 8
          : count <= 15
            ? 5
            : 4;
  const gap =
    count <= 1
      ? 0
      : Math.min(baseGap, Math.floor((safeW * 0.16) / (count - 1)));

  const slotWidth = Math.max(
    28,
    Math.floor((safeW - gap * (count - 1)) / count)
  );

  // Reserve more pool height when many unplaced items remain below.
  const heightBudgetRatio = input.isSummary
    ? 0.42
    : input.poolCount === 0
      ? 0.36
      : input.poolCount <= 8
        ? 0.29
        : input.poolCount <= 16
          ? 0.26
          : 0.23;

  const totalRowHeightBudget = Math.round(safeH * heightBudgetRatio);
  const tentativeFontSize = roundHalf(
    clamp(8.5, 13, 8 + (slotWidth - 42) * 0.055)
  );
  const maxLines = estimateMaxLabelLines(
    input.labels,
    slotWidth,
    tentativeFontSize,
    2
  );
  const labelHeightReserve =
    Math.min(4, maxLines) * Math.ceil(tentativeFontSize * 1.2) + 8;
  const valueHeightReserve = input.showValues ? 22 : 0;

  const maxImageFromHeight = clamp(
    28,
    input.isSummary ? 148 : 132,
    totalRowHeightBudget - labelHeightReserve - valueHeightReserve
  );
  const maxImageFromWidth = Math.max(
    24,
    slotWidth >= 72 ? slotWidth - 8 : slotWidth - 2
  );

  const imageSize = Math.max(
    24,
    Math.min(maxImageFromWidth, maxImageFromHeight)
  );

  // Let labels expand up to slotWidth so multi-word names don't needlessly squeeze or truncate.
  const cardWidth = Math.min(
    slotWidth,
    Math.max(imageSize + 12, Math.round(imageSize * 1.55), 130)
  );

  const fontSize = roundHalf(clamp(8.5, 13, 8 + (cardWidth - 42) * 0.055));
  const valueFontSize = roundHalf(clamp(8.5, 13.5, fontSize + 0.5));
  const iconSize = Math.max(14, Math.round(imageSize * 0.42));

  return {
    gap,
    slotWidth,
    cardWidth,
    imageSize,
    fontSize,
    valueFontSize,
    iconSize
  };
}

/**
 * Solves for the best grid column count and uniform square tile size so every unplaced item
 * fits inside the pool container without scrollbars or truncated names.
 */
export function computeScalePoolLayout(
  input: ScalePoolLayoutInput
): ScalePoolLayout {
  const count = Math.max(0, input.itemCount);
  const innerW = Math.max(160, Math.floor(input.containerWidth) - 16);
  const innerH = Math.max(80, Math.floor(input.containerHeight) - 16);

  if (count === 0) {
    return {
      columns: 1,
      rows: 0,
      gapX: 12,
      gapY: 12,
      cellWidth: 100,
      rowHeight: 120,
      imageSize: 80,
      fontSize: 11,
      iconSize: 32
    };
  }

  const maxAllowedImage = clamp(36, 120, Math.round(innerH * 0.65));

  let bestScore = -Infinity;
  let bestLayout: ScalePoolLayout = {
    columns: Math.min(count, 6),
    rows: Math.ceil(count / Math.min(count, 6)),
    gapX: 8,
    gapY: 8,
    cellWidth: 64,
    rowHeight: 88,
    imageSize: 48,
    fontSize: 9,
    iconSize: 20
  };

  for (let cols = 1; cols <= count; cols += 1) {
    const rows = Math.ceil(count / cols);
    const rawGapX = cols <= 1 ? 0 : cols <= 5 ? 16 : cols <= 9 ? 10 : 6;
    const gapX =
      cols <= 1
        ? 0
        : Math.min(rawGapX, Math.floor((innerW * 0.16) / (cols - 1)));
    const rawGapY = rows <= 1 ? 0 : rows <= 2 ? 12 : rows <= 3 ? 8 : 5;
    const gapY =
      rows <= 1
        ? 0
        : Math.min(rawGapY, Math.floor((innerH * 0.16) / (rows - 1)));

    const cellWidth = Math.floor((innerW - gapX * (cols - 1)) / cols);
    const maxRowHeight = Math.floor((innerH - gapY * (rows - 1)) / rows);

    if (cellWidth < 28 || maxRowHeight < 36) continue;

    const initialFont = roundHalf(
      clamp(8, 12.5, 7.5 + (Math.min(cellWidth, maxRowHeight) - 42) * 0.055)
    );
    const initialLines = estimateMaxLabelLines(
      input.labels,
      cellWidth,
      initialFont,
      2
    );
    const initialLabelHeight =
      initialLines * Math.ceil(initialFont * 1.18) + 8;

    const maxImageFromWidth = Math.max(
      20,
      cellWidth - (cellWidth > 88 ? 16 : cellWidth > 58 ? 8 : 2)
    );
    const roughImage = Math.max(
      20,
      Math.min(
        maxAllowedImage,
        maxImageFromWidth,
        maxRowHeight - initialLabelHeight
      )
    );

    const fontSize = roundHalf(
      clamp(8, 12.5, 8 + (Math.min(cellWidth, roughImage + 10) - 38) * 0.055)
    );
    const worstLines = estimateMaxLabelLines(
      input.labels,
      cellWidth,
      fontSize,
      2
    );
    const labelHeight = worstLines * Math.ceil(fontSize * 1.18) + 8;

    const imageSize = Math.min(
      maxAllowedImage,
      maxImageFromWidth,
      maxRowHeight - labelHeight
    );
    if (imageSize < 18) continue;

    const rowHeight = Math.min(maxRowHeight, imageSize + labelHeight);

    const score =
      imageSize * 1000 +
      Math.min(cellWidth, imageSize + 64) * 12 -
      worstLines * 60 +
      (rows >= 1 && rows <= 3 ? 20 : 0) -
      (count <= 5 && rows > 1 ? 80 : 0);

    if (score > bestScore) {
      bestScore = score;
      bestLayout = {
        columns: cols,
        rows,
        gapX,
        gapY,
        cellWidth,
        rowHeight,
        imageSize,
        fontSize,
        iconSize: Math.max(12, Math.round(imageSize * 0.42))
      };
    }
  }

  return bestLayout;
}

