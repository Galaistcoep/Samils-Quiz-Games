import { describe, expect, it } from 'vitest';
import {
  computeScalePoolLayout,
  computeScaleRowLayout,
  estimateWrappedLines
} from '../src/renderer/src/engine/scale-layout';

describe('Scale Layout Math', () => {
  it('fits up to 20 placed items in a single horizontal row without overflowing container width', () => {
    const viewports = [
      { width: 740, height: 500 },
      { width: 1200, height: 720 },
      { width: 1560, height: 1080 }
    ];
    const counts = [1, 5, 10, 15, 20];

    for (const vp of viewports) {
      for (const count of counts) {
        const labels = Array.from(
          { length: count },
          (_, i) => `Langer Elementname Nummer ${i + 1}`
        );
        const layout = computeScaleRowLayout({
          containerWidth: vp.width,
          stageHeight: vp.height,
          itemCount: count,
          poolCount: Math.max(0, 20 - count),
          labels,
          showValues: true
        });

        const totalWidth =
          count * layout.cardWidth + Math.max(0, count - 1) * layout.gap;

        expect(totalWidth).toBeLessThanOrEqual(vp.width);
        expect(layout.imageSize).toBeGreaterThanOrEqual(24);
        expect(layout.imageSize).toBeLessThanOrEqual(layout.cardWidth);
        expect(layout.fontSize).toBeGreaterThanOrEqual(8.5);
      }
    }
  });

  it('gives labels extra breathing room beyond imageSize when few items are placed', () => {
    const layout = computeScaleRowLayout({
      containerWidth: 1200,
      stageHeight: 720,
      itemCount: 3,
      poolCount: 8,
      labels: ['Vereinigtes Königreich', 'Deutschland', 'Frankreich'],
      showValues: true
    });

    expect(layout.cardWidth).toBeGreaterThan(layout.imageSize);
    expect(3 * layout.cardWidth + 2 * layout.gap).toBeLessThanOrEqual(1200);
  });

  it('fits all items in ROUND_SUMMARY on one horizontal row without clipping', () => {
    const labels = Array.from(
      { length: 18 },
      (_, i) => `Option ${i + 1}`
    );
    const layout = computeScaleRowLayout({
      containerWidth: 1200,
      stageHeight: 720,
      itemCount: labels.length,
      poolCount: 0,
      labels,
      showValues: true,
      isSummary: true
    });

    expect(
      labels.length * layout.cardWidth +
        (labels.length - 1) * layout.gap
    ).toBeLessThanOrEqual(1200);
    expect(layout.imageSize).toBeGreaterThanOrEqual(32);
  });

  it('fits all pool items within container bounds without scrolling across screen sizes', () => {
    const poolBounds = [
      { width: 740, height: 210 }, // ~800x500 minimum crowd window
      { width: 1200, height: 340 }, // 1280x720 default crowd window
      { width: 1560, height: 520 } // 1920x1080 desktop/TV
    ];
    const poolCounts = [4, 10, 18, 24];

    for (const bounds of poolBounds) {
      for (const count of poolCounts) {
        const labels = Array.from(
          { length: count },
          (_, i) => `Sehenswürdigkeit Nr. ${i + 1}`
        );
        const layout = computeScalePoolLayout({
          containerWidth: bounds.width,
          containerHeight: bounds.height,
          itemCount: count,
          labels
        });

        const totalWidth =
          layout.columns * layout.cellWidth +
          Math.max(0, layout.columns - 1) * layout.gapX;
        const totalHeight =
          layout.rows * layout.rowHeight +
          Math.max(0, layout.rows - 1) * layout.gapY;

        expect(layout.columns * layout.rows).toBeGreaterThanOrEqual(count);
        expect(totalWidth).toBeLessThanOrEqual(bounds.width - 16);
        expect(totalHeight).toBeLessThanOrEqual(bounds.height - 16);
        expect(layout.imageSize).toBeGreaterThanOrEqual(18);
        expect(layout.imageSize).toBeLessThan(layout.rowHeight);
      }
    }
  });

  it('handles empty pool cleanly and accurately estimates wrapped label lines', () => {
    const emptyLayout = computeScalePoolLayout({
      containerWidth: 1200,
      containerHeight: 340,
      itemCount: 0,
      labels: []
    });
    expect(emptyLayout.rows).toBe(0);
    expect(emptyLayout.imageSize).toBeGreaterThan(0);

    expect(estimateWrappedLines('Hund', 120, 11)).toBe(1);
    expect(
      estimateWrappedLines('Außergewöhnliches Bauwerk in Europa', 70, 10)
    ).toBeGreaterThanOrEqual(3);
  });
});

