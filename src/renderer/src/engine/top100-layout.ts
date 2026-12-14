export interface Top100BoardLayoutInput {
  containerWidth: number;
  containerHeight: number;
  totalSlots: number;
  hasDetails?: boolean;
  tightnessLevel?: number;
}

export interface Top100BoardLayout {
  columns: number;
  rows: number;
  gapX: number;
  gapY: number;
  cellWidth: number;
  rowHeight: number;
  padX: number;
  padY: number;
  rankBadgeWidth: number;
  rankFontSize: number;
  baseLabelFontSize: number;
  baseDetailFontSize: number;
  avatarSize: number;
  stackedMode: boolean;
  fitsWithoutClipping: boolean;
}

export interface Top100SlotTypographyInput {
  label: string;
  detail?: string;
  availableTextWidth: number;
  rowHeight: number;
  padY: number;
  baseLabelFontSize: number;
  baseDetailFontSize: number;
  stackedMode: boolean;
}

export interface Top100SlotTypography {
  labelFontSize: number;
  detailFontSize: number;
  useTwoLines: boolean;
  labelLineClamp: number;
}

function clamp(min: number, max: number, value: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

/**
 * Estimates single-line text pixel width conservatively (slightly generous for
 * uppercase / wide Latin glyphs so per-slot auto-shrinking prevents clipping).
 */
export function estimateTop100TextWidth(
  text: string,
  fontSize: number,
  bold: boolean
): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.length * fontSize * (bold ? 0.6 : 0.54);
}

/**
 * Computes an equal-sized column-major fixed board layout for ranks #1..#N so all
 * slots stay visible in stable positions without overflowing the Crowd viewport.
 */
export function computeTop100BoardLayout(
  input: Top100BoardLayoutInput
): Top100BoardLayout {
  const innerW = Math.max(240, Math.floor(input.containerWidth) - 4);
  const innerH = Math.max(160, Math.floor(input.containerHeight) - 4);
  const totalSlots = Math.max(0, Math.floor(input.totalSlots));
  const tightness = clamp(0, 8, Math.floor(input.tightnessLevel ?? 0));
  const hasDetails = Boolean(input.hasDetails);

  if (totalSlots === 0) {
    return {
      columns: 1,
      rows: 0,
      gapX: 10,
      gapY: 8,
      cellWidth: Math.min(innerW, 720),
      rowHeight: innerH,
      padX: 12,
      padY: 8,
      rankBadgeWidth: 40,
      rankFontSize: 15,
      baseLabelFontSize: 18,
      baseDetailFontSize: 13,
      avatarSize: 20,
      stackedMode: hasDetails,
      fitsWithoutClipping: true
    };
  }

  const minColWidth = totalSlots >= 50 ? 155 : 190;
  const maxCols = Math.min(
    totalSlots,
    Math.max(1, Math.floor(innerW / minColWidth))
  );
  const tightScale = Math.pow(0.93, tightness);

  let bestScore = -Infinity;
  let bestLayout: Top100BoardLayout | null = null;

  for (let cols = 1; cols <= maxCols; cols += 1) {
    const rows = Math.ceil(totalSlots / cols);
    const rawGapX = cols <= 1 ? 0 : cols <= 3 ? 10 : cols <= 5 ? 6 : 4;
    const gapX =
      cols <= 1
        ? 0
        : Math.min(rawGapX, Math.floor((innerW * 0.1) / (cols - 1)));
    const rawGapY =
      rows <= 6 ? 8 : rows <= 12 ? 5 : rows <= 20 ? 3 : 2;
    const gapY =
      rows <= 1
        ? 0
        : Math.min(rawGapY, Math.floor((innerH * 0.12) / (rows - 1)));

    const cellWidth = Math.floor((innerW - gapX * (cols - 1)) / cols);
    const rowHeight = Math.floor((innerH - gapY * (rows - 1)) / rows);

    if (rowHeight < 13) continue;

    const stackedMode = hasDetails && rowHeight >= 32 && cellWidth >= 175;
    const padY = clamp(1, 8, Math.floor(rowHeight * 0.12));
    const padX = clamp(5, 12, Math.round(cellWidth * 0.032));
    const usableRowH = Math.max(8, rowHeight - padY * 2 - 2);

    const baseLabelFontSize = roundHalf(
      clamp(
        8.5,
        18,
        Math.min(
          usableRowH * (stackedMode ? 0.48 : 0.66),
          cellWidth * 0.068
        ) * tightScale
      )
    );
    const baseDetailFontSize = roundHalf(
      clamp(7.5, 13, baseLabelFontSize * 0.82)
    );
    const rankFontSize = roundHalf(
      clamp(8, 15, baseLabelFontSize * 0.92)
    );
    const rankBadgeWidth =
      Math.ceil((totalSlots >= 100 ? 4 : 3) * rankFontSize * 0.68) + 8;
    const avatarSize = Math.round(
      clamp(12, 22, Math.min(rowHeight - padY * 2, baseLabelFontSize * 1.25))
    );

    const totalUsedW = cols * cellWidth + Math.max(0, cols - 1) * gapX;
    const totalUsedH = rows * rowHeight + Math.max(0, rows - 1) * gapY;
    const fitsWithoutClipping = totalUsedW <= innerW && totalUsedH <= innerH;

    if (!fitsWithoutClipping) continue;

    const emptyRemainder = cols * rows - totalSlots;
    const narrowPenalty = cellWidth < 210 ? (210 - cellWidth) * 14 : 0;
    const excessiveColsPenalty =
      cols > 5 && totalSlots <= 100 ? (cols - 5) * 3200 : 0;
    const evenGridBonus = emptyRemainder === 0 ? 500 : 0;
    const stackedBonus = stackedMode ? 90 : 0;

    const score =
      baseLabelFontSize * 900 +
      Math.min(cellWidth, 380) * 3.5 +
      rowHeight * 14 +
      evenGridBonus +
      stackedBonus -
      emptyRemainder * 35 -
      narrowPenalty -
      excessiveColsPenalty;

    if (score > bestScore) {
      bestScore = score;
      bestLayout = {
        columns: cols,
        rows,
        gapX,
        gapY,
        cellWidth,
        rowHeight,
        padX,
        padY,
        rankBadgeWidth,
        rankFontSize,
        baseLabelFontSize,
        baseDetailFontSize,
        avatarSize,
        stackedMode,
        fitsWithoutClipping: true
      };
    }
  }

  if (bestLayout) return bestLayout;

  // Ultra-compact viewport fallback: guarantee equal cells never exceed innerW x innerH
  const fallbackCols = Math.min(totalSlots, Math.max(1, maxCols));
  const fallbackRows = Math.ceil(totalSlots / fallbackCols);
  const gapX = fallbackCols > 1 ? 4 : 0;
  const gapY = fallbackRows > 1 ? 2 : 0;
  const cellWidth = Math.max(
    110,
    Math.floor((innerW - gapX * (fallbackCols - 1)) / fallbackCols)
  );
  const rowHeight = Math.max(
    12,
    Math.floor((innerH - gapY * (fallbackRows - 1)) / fallbackRows)
  );

  return {
    columns: fallbackCols,
    rows: fallbackRows,
    gapX,
    gapY,
    cellWidth,
    rowHeight,
    padX: 5,
    padY: 1,
    rankBadgeWidth: 30,
    rankFontSize: 8,
    baseLabelFontSize: 8.5,
    baseDetailFontSize: 7.5,
    avatarSize: 12,
    stackedMode: false,
    fitsWithoutClipping: true
  };
}

/**
 * Computes per-slot font sizes and inline/2-line layout so long names and
 * additional info scale cleanly into the slot without ellipsis truncation.
 */
export function computeTop100SlotTypography(
  input: Top100SlotTypographyInput
): Top100SlotTypography {
  const safeWidth = Math.max(40, input.availableTextWidth);
  const usableH = Math.max(10, input.rowHeight - input.padY * 2 - 2);
  const cleanDetail = input.detail?.trim() ?? '';
  const hasDetail = cleanDetail.length > 0;

  if (input.stackedMode && hasDetail) {
    let labelSize = input.baseLabelFontSize;
    while (
      labelSize > 7 &&
      estimateTop100TextWidth(input.label, labelSize, true) > safeWidth
    ) {
      labelSize = roundHalf(labelSize - 0.5);
    }

    let detailSize = input.baseDetailFontSize;
    while (
      detailSize > 6.5 &&
      estimateTop100TextWidth(cleanDetail, detailSize, false) > safeWidth
    ) {
      detailSize = roundHalf(detailSize - 0.5);
    }

    const canWrapTwoLabelLines =
      usableH >= labelSize * 2.2 + detailSize * 1.15 + 2;

    return {
      labelFontSize: labelSize,
      detailFontSize: detailSize,
      useTwoLines: true,
      labelLineClamp: canWrapTwoLabelLines ? 2 : 1
    };
  }

  // Inline layout (`Name` or `Name · Detail` on 1 line) unless 2 lines fit cleanly
  let labelSize = input.baseLabelFontSize;
  let detailSize = input.baseDetailFontSize;

  const fitsInlineAt = (lSize: number, dSize: number): boolean => {
    const labelW = estimateTop100TextWidth(input.label, lSize, true);
    if (!hasDetail) return labelW <= safeWidth;
    const sepW = estimateTop100TextWidth(' · ', dSize, false);
    const detailW = estimateTop100TextWidth(cleanDetail, dSize, false);
    return labelW + sepW + detailW <= safeWidth;
  };

  if (fitsInlineAt(labelSize, detailSize)) {
    return {
      labelFontSize: labelSize,
      detailFontSize: detailSize,
      useTwoLines: false,
      labelLineClamp: 1
    };
  }

  // If tall enough for a compact 2-line split, use 2 lines before shrinking below 9px
  if (hasDetail && usableH >= 21) {
    let stackedLabel = Math.min(labelSize, roundHalf(usableH * 0.48));
    let stackedDetail = Math.min(detailSize, roundHalf(usableH * 0.38));
    while (
      stackedLabel > 7 &&
      estimateTop100TextWidth(input.label, stackedLabel, true) > safeWidth
    ) {
      stackedLabel = roundHalf(stackedLabel - 0.5);
    }
    while (
      stackedDetail > 6.5 &&
      estimateTop100TextWidth(cleanDetail, stackedDetail, false) > safeWidth
    ) {
      stackedDetail = roundHalf(stackedDetail - 0.5);
    }
    if (
      estimateTop100TextWidth(input.label, stackedLabel, true) <= safeWidth &&
      estimateTop100TextWidth(cleanDetail, stackedDetail, false) <= safeWidth
    ) {
      return {
        labelFontSize: stackedLabel,
        detailFontSize: stackedDetail,
        useTwoLines: true,
        labelLineClamp: 1
      };
    }
  }

  // Otherwise proportionally shrink single-line inline font down to 6.5px
  while (labelSize > 6.5 && !fitsInlineAt(labelSize, detailSize)) {
    labelSize = roundHalf(labelSize - 0.5);
    detailSize = roundHalf(Math.max(6, labelSize * 0.85));
  }

  return {
    labelFontSize: labelSize,
    detailFontSize: detailSize,
    useTwoLines: false,
    labelLineClamp: 1
  };
}
