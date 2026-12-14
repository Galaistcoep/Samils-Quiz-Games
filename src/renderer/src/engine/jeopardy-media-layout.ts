import type { MediaType } from '@shared/schema';

export interface JeopardyClueMediaLayoutInput {
  stageWidth: number;
  stageHeight: number;
  bodyAvailH: number;
  bodyGap: number;
  promptTextH: number;
  answerTextH: number;
  hasPromptText: boolean;
  hasAnswerBox: boolean;
  promptMediaTypes: MediaType[];
  answerMediaType: MediaType | null;
}

export interface JeopardyClueMediaLayout {
  isSplitLayout: boolean;
  isShortWideQuestion: boolean;
  promptVisualLayout: 'single' | 'side-by-side' | 'stacked';
  promptVisualMaxH: number | null;
  promptAudioSlim: boolean;
  promptAudioReserveH: number;
  answerMediaMaxH: number | null;
}

/**
 * Computes responsive pixel height budgets and arrangement for 0, 1, or 2
 * prompt media items (plus optional answer medium) so audio + image/video
 * combinations never overflow the Jeopardy Crowd clue card.
 */
export function computeJeopardyClueMediaLayout(
  input: JeopardyClueMediaLayoutInput
): JeopardyClueMediaLayout {
  const {
    stageWidth,
    stageHeight,
    bodyAvailH,
    bodyGap,
    promptTextH,
    answerTextH,
    hasPromptText,
    hasAnswerBox,
    promptMediaTypes,
    answerMediaType
  } = input;

  const visualCount = promptMediaTypes.filter((t) => t !== 'audio').length;
  const audioCount = promptMediaTypes.filter((t) => t === 'audio').length;
  const hasPromptMedia = promptMediaTypes.length > 0;
  const hasAnswerMedia = answerMediaType !== null;

  const isSplitLayout =
    hasAnswerBox && (hasPromptMedia || hasAnswerMedia) && stageWidth >= 680;
  const isShortWideQuestion =
    !hasAnswerBox &&
    visualCount > 0 &&
    hasPromptText &&
    stageHeight < 380 &&
    stageWidth >= 700;

  const promptAudioSlim =
    audioCount > 0 &&
    (visualCount > 0 || audioCount > 1 || isSplitLayout || stageHeight < 480);

  let totalPromptBudget = 0;
  let answerMediaMaxH: number | null = null;

  if (isShortWideQuestion) {
    totalPromptBudget = Math.max(96, Math.floor(bodyAvailH - 6));
  } else if (isSplitLayout) {
    const panelPadV = stageHeight < 520 ? 30 : 48;
    const colInnerGap = stageHeight < 520 ? 10 : 14;

    if (hasPromptMedia) {
      totalPromptBudget = Math.max(
        88,
        Math.floor(
          bodyAvailH -
            panelPadV -
            promptTextH -
            (promptTextH > 0 ? colInnerGap : 0)
        )
      );
    }
    if (hasAnswerMedia) {
      answerMediaMaxH = Math.max(
        88,
        Math.floor(
          bodyAvailH -
            panelPadV -
            answerTextH -
            (answerTextH > 0 ? colInnerGap : 0)
        )
      );
    }
  } else if (!hasAnswerBox) {
    if (hasPromptMedia) {
      totalPromptBudget = Math.max(
        96,
        Math.floor(bodyAvailH - promptTextH - (promptTextH > 0 ? bodyGap : 0) - 4)
      );
    }
  } else {
    const answerPanelChrome = 40;
    const nonMediaH = promptTextH + answerTextH + answerPanelChrome + bodyGap * 2;
    const mediaBudget = Math.max(120, Math.floor(bodyAvailH - nonMediaH));
    if (hasPromptMedia && hasAnswerMedia) {
      totalPromptBudget = Math.max(84, Math.floor(mediaBudget * 0.48));
      answerMediaMaxH = Math.max(84, Math.floor(mediaBudget * 0.48));
    } else if (hasPromptMedia) {
      totalPromptBudget = Math.max(88, mediaBudget);
    } else if (hasAnswerMedia) {
      answerMediaMaxH = Math.max(88, mediaBudget);
    }
  }

  // Two audio pills render side-by-side in one compact row, so audio uses 1 row max
  const innerMediaGap = stageHeight < 520 ? 8 : 10;
  const promptAudioReserveH =
    audioCount > 0 ? (promptAudioSlim ? 50 : 78) : 0;

  let promptVisualMaxH: number | null = null;
  let promptVisualLayout: 'single' | 'side-by-side' | 'stacked' = 'single';

  if (visualCount > 0) {
    const audioOffset =
      audioCount > 0 ? promptAudioReserveH + innerMediaGap : 0;
    const visualAvailH = Math.max(72, totalPromptBudget - audioOffset);

    if (visualCount === 2) {
      const promptColW =
        isSplitLayout || isShortWideQuestion
          ? Math.floor(stageWidth / 2) - 48
          : stageWidth - 64;
      if (promptColW >= 320) {
        promptVisualLayout = 'side-by-side';
        promptVisualMaxH = Math.max(72, visualAvailH);
      } else {
        promptVisualLayout = 'stacked';
        promptVisualMaxH = Math.max(64, Math.floor((visualAvailH - 8) / 2));
      }
    } else {
      promptVisualLayout = 'single';
      promptVisualMaxH = Math.max(72, visualAvailH);
    }
  }

  return {
    isSplitLayout,
    isShortWideQuestion,
    promptVisualLayout,
    promptVisualMaxH,
    promptAudioSlim,
    promptAudioReserveH,
    answerMediaMaxH
  };
}
