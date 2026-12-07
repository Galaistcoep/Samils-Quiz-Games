import { describe, expect, it } from 'vitest';
import { computeTop100GridLayout } from '../src/renderer/src/engine/top100-layout';

function makeEntries(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    rank: idx + 1,
    label:
      idx % 5 === 0
        ? `Längerer Beispiel-Eintrag Nummer ${idx + 1} mit Zusatz`
        : `Eintrag ${idx + 1}`,
    detail: idx % 3 === 0 ? `${100 - idx} Mio.` : undefined
  }));
}

describe('Top 100 Dynamic Crowd Grid Layout', () => {
  const counts = [0, 1, 5, 15, 40, 70, 100];
  const viewports = [
    { name: '1920x1080', width: 1860, height: 820 },
    { name: '1280x720', width: 1220, height: 500 },
    { name: '900x600', width: 840, height: 340 }
  ];

  for (const vp of viewports) {
    it(`fits 0..100 revealed items inside ${vp.name} viewport bounds without overflow`, () => {
      for (const count of counts) {
        const entries = makeEntries(count);
        const layout = computeTop100GridLayout({
          containerWidth: vp.width,
          containerHeight: vp.height,
          entries
        });

        expect(layout.fitsWithoutClipping).toBe(true);

        if (count === 0) {
          expect(layout.rows).toBe(0);
          continue;
        }

        const totalGridWidth =
          layout.columns * layout.cellWidth +
          Math.max(0, layout.columns - 1) * layout.gapX;
        const totalGridHeight =
          layout.rows * layout.rowHeight +
          Math.max(0, layout.rows - 1) * layout.gapY;

        expect(totalGridWidth).toBeLessThanOrEqual(vp.width);
        expect(totalGridHeight).toBeLessThanOrEqual(vp.height);
        expect(layout.columns * layout.rows).toBeGreaterThanOrEqual(count);
      }
    });
  }
});
