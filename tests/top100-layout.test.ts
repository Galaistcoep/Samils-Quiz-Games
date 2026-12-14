import { describe, expect, it } from 'vitest';
import {
  computeTop100BoardLayout,
  computeTop100SlotTypography,
  estimateTop100TextWidth
} from '../src/renderer/src/engine/top100-layout';

describe('Top 100 Fixed Equal-Slot Board Layout', () => {
  const slotCounts = [10, 20, 50, 100];
  const viewports = [
    { name: '1920x1080', width: 1890, height: 880 },
    { name: '1280x720', width: 1250, height: 530 },
    { name: '900x600', width: 860, height: 360 }
  ];

  for (const vp of viewports) {
    it(`fits 10..100 equal slots cleanly inside ${vp.name} viewport without skinny columns or overflow`, () => {
      for (const totalSlots of slotCounts) {
        const layout = computeTop100BoardLayout({
          containerWidth: vp.width,
          containerHeight: vp.height,
          totalSlots,
          hasDetails: true
        });

        expect(layout.fitsWithoutClipping).toBe(true);
        expect(layout.columns * layout.rows).toBeGreaterThanOrEqual(totalSlots);
        expect(layout.cellWidth).toBeGreaterThanOrEqual(150);

        const totalGridWidth =
          layout.columns * layout.cellWidth +
          Math.max(0, layout.columns - 1) * layout.gapX;
        const totalGridHeight =
          layout.rows * layout.rowHeight +
          Math.max(0, layout.rows - 1) * layout.gapY;

        expect(totalGridWidth).toBeLessThanOrEqual(vp.width);
        expect(totalGridHeight).toBeLessThanOrEqual(vp.height);

        // On 16:9 screens with 100 entries, grid stays 4 or 5 wide columns (never 8 skinny cols)
        if (totalSlots === 100 && vp.width >= 1200) {
          expect(layout.columns).toBeGreaterThanOrEqual(4);
          expect(layout.columns).toBeLessThanOrEqual(5);
        }
      }
    });
  }

  it('auto-shrinks or switches to 2-line per-slot typography so long names and details never get cut off', () => {
    const shortSlot = computeTop100SlotTypography({
      label: 'Belarus',
      detail: '9,2 Mio.',
      availableTextWidth: 190,
      rowHeight: 24,
      padY: 2,
      baseLabelFontSize: 12,
      baseDetailFontSize: 10,
      stackedMode: false
    });
    expect(shortSlot.labelFontSize).toBe(12);
    expect(shortSlot.useTwoLines).toBe(false);

    const longInlineSlot = computeTop100SlotTypography({
      label: 'Demokratische Republik Kongo',
      detail: '99,0 Mio. Einwohner',
      availableTextWidth: 165,
      rowHeight: 24,
      padY: 2,
      baseLabelFontSize: 12,
      baseDetailFontSize: 10,
      stackedMode: false
    });
    expect(longInlineSlot.labelFontSize).toBeLessThan(12);

    const stackedTallSlot = computeTop100SlotTypography({
      label: 'Vereinigte Staaten von Amerika',
      detail: '335 Millionen Einwohner',
      availableTextWidth: 190,
      rowHeight: 38,
      padY: 4,
      baseLabelFontSize: 14,
      baseDetailFontSize: 11.5,
      stackedMode: true
    });
    expect(stackedTallSlot.useTwoLines).toBe(true);
    expect(
      estimateTop100TextWidth(
        '335 Millionen Einwohner',
        stackedTallSlot.detailFontSize,
        false
      )
    ).toBeLessThanOrEqual(190);
  });
});
