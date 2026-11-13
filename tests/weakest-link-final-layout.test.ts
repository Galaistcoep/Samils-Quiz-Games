import { describe, expect, it } from 'vitest';
import {
  computeWeakestLinkFinalRevealLayout,
  estimateFinalRevealWrappedLines
} from '../src/renderer/src/engine/weakest-link-final-layout';
import { BUILTIN_FINAL_QUESTIONS } from '../src/shared/schema';

describe('Der Dümmste fliegt Final Reveal Layout', () => {
  it('fits all 5 built-in final questions inside small, default, and HD crowd viewports without going out of bounds', () => {
    const gridViewports = [
      { name: 'min 800x500', width: 768, height: 356 },
      { name: 'default 1280x720', width: 1232, height: 544 },
      { name: 'fullhd 1920x1080', width: 1760, height: 890 }
    ];

    for (const vp of gridViewports) {
      const layout = computeWeakestLinkFinalRevealLayout({
        containerWidth: vp.width,
        containerHeight: vp.height,
        questions: BUILTIN_FINAL_QUESTIONS,
        player1Name: 'Alice',
        player2Name: 'Bob'
      });

      const totalWidth =
        layout.columns * layout.cellWidth +
        Math.max(0, layout.columns - 1) * layout.gapX;
      const totalHeight =
        layout.rowMaxHeights.reduce((sum, h) => sum + h, 0) +
        Math.max(0, layout.rows - 1) * layout.gapY;

      expect(layout.columns * layout.rows).toBeGreaterThanOrEqual(
        BUILTIN_FINAL_QUESTIONS.length
      );
      expect(layout.fitsWithoutClipping).toBe(true);
      expect(totalWidth).toBeLessThanOrEqual(vp.width);
      expect(totalHeight).toBeLessThanOrEqual(vp.height);
      expect(layout.promptFontSize).toBeGreaterThanOrEqual(11);
    }
  });

  it('fits 1 up to 20 final questions across 720p and 1080p viewports without vertical or horizontal overflow', () => {
    const gridViewports = [
      { width: 1232, height: 544 },
      { width: 1760, height: 890 }
    ];
    const counts = [1, 2, 3, 4, 5, 8, 10, 12, 15, 20];

    for (const vp of gridViewports) {
      for (const count of counts) {
        const questions = Array.from({ length: count }, (_, i) => ({
          promptText: `Finalfrage Nummer ${i + 1}: Wie lautet die gesuchte Antwort auf diese Wissensfrage?`,
          answerText: `Antwort ${i + 1}`,
          category: 'Allgemeinwissen'
        }));

        const layout = computeWeakestLinkFinalRevealLayout({
          containerWidth: vp.width,
          containerHeight: vp.height,
          questions,
          player1Name: 'Maximilian',
          player2Name: 'Alexandra'
        });

        const totalWidth =
          layout.columns * layout.cellWidth +
          Math.max(0, layout.columns - 1) * layout.gapX;
        const totalHeight =
          layout.rowMaxHeights.reduce((sum, h) => sum + h, 0) +
          Math.max(0, layout.rows - 1) * layout.gapY;

        expect(layout.columns * layout.rows).toBeGreaterThanOrEqual(count);
        expect(layout.fitsWithoutClipping).toBe(true);
        expect(totalWidth).toBeLessThanOrEqual(vp.width);
        expect(totalHeight).toBeLessThanOrEqual(vp.height);
      }
    }
  });

  it('keeps bounds intact even for very long questions, long unbroken words, and tight viewports', () => {
    const longQuestions = Array.from({ length: 10 }, (_, i) => ({
      promptText: `Frage ${i + 1}: Welches ungewöhnlich lange Wort wie Donaudampfschifffahrtsgesellschaftskapitän passt genau in diesen Kontext hinein?`,
      answerText: `Die vollständige Musterlösung für Aufgabe ${i + 1} mit zusätzlicher Erklärung`,
      category: 'Sonderkategorie'
    }));

    const layout = computeWeakestLinkFinalRevealLayout({
      containerWidth: 768,
      containerHeight: 356,
      questions: longQuestions,
      player1Name: 'Spieler Eins',
      player2Name: 'Spieler Zwei'
    });

    const totalWidth =
      layout.columns * layout.cellWidth +
      Math.max(0, layout.columns - 1) * layout.gapX;
    const totalHeight =
      layout.rowMaxHeights.reduce((sum, h) => sum + h, 0) +
      Math.max(0, layout.rows - 1) * layout.gapY;

    expect(totalWidth).toBeLessThanOrEqual(768);
    expect(totalHeight).toBeLessThanOrEqual(356);
    expect(layout.rowMaxHeights).toHaveLength(layout.rows);
    expect(layout.compactStatus).toBe(true);
  });

  it('tightens font sizes monotonically when tightnessLevel increases for DOM overflow fallback', () => {
    const base = computeWeakestLinkFinalRevealLayout({
      containerWidth: 1232,
      containerHeight: 544,
      questions: BUILTIN_FINAL_QUESTIONS,
      tightnessLevel: 0
    });
    const tighter = computeWeakestLinkFinalRevealLayout({
      containerWidth: 1232,
      containerHeight: 544,
      questions: BUILTIN_FINAL_QUESTIONS,
      tightnessLevel: 2
    });

    expect(tighter.promptFontSize).toBeLessThan(base.promptFontSize);
    expect(tighter.fitsWithoutClipping).toBe(true);
  });

  it('handles empty question lists and estimates wrapped lines cleanly', () => {
    const empty = computeWeakestLinkFinalRevealLayout({
      containerWidth: 1200,
      containerHeight: 500,
      questions: []
    });

    expect(empty.rows).toBe(0);
    expect(empty.rowMaxHeights).toEqual([]);
    expect(empty.fitsWithoutClipping).toBe(true);

    expect(estimateFinalRevealWrappedLines('Kurz', 200, 14)).toBe(1);
    expect(
      estimateFinalRevealWrappedLines(
        'Eine etwas längere Frage die auf mehrere Zeilen umgebrochen wird',
        150,
        14
      )
    ).toBeGreaterThanOrEqual(3);
  });
});

