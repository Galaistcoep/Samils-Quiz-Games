import React, { useEffect, useRef } from 'react';
import { Music } from 'lucide-react';
import type { CrowdMediaCommand } from '@shared/game-state';
import { type MediaAssetRef, getMediaAssetUrl } from '@shared/schema';

interface StageMediaViewProps {
  asset: MediaAssetRef | null | undefined;
  isCrowdStage?: boolean;
  mutedByDefault?: boolean;
  autoPlay?: boolean;
  maxHeightClass?: string;
  maxHeightPx?: number | null;
  compact?: boolean;
  slimAudio?: boolean;
  className?: string;
  incomingCommand?: CrowdMediaCommand | null;
}

export const StageMediaView: React.FC<StageMediaViewProps> = ({
  asset,
  isCrowdStage = false,
  mutedByDefault = false,
  autoPlay = true,
  maxHeightClass = 'max-h-[42vh]',
  maxHeightPx = null,
  compact = false,
  slimAudio = false,
  className = '',
  incomingCommand = null
}) => {
  const mediaElRef = useRef<HTMLMediaElement | null>(null);

  useEffect(() => {
    const el = mediaElRef.current;
    if (!el || !incomingCommand) return;

    if (incomingCommand.type === 'media-play') {
      void el.play().catch(() => undefined);
    } else if (incomingCommand.type === 'media-pause') {
      el.pause();
    } else if (incomingCommand.type === 'media-restart') {
      el.currentTime = 0;
      void el.play().catch(() => undefined);
    } else if (incomingCommand.type === 'media-mute') {
      el.muted = Boolean(incomingCommand.muted);
    }
  }, [incomingCommand]);

  if (!asset) return null;

  const url = getMediaAssetUrl(asset.fileName);

  if (asset.mediaType === 'image') {
    const framePad = compact ? 10 : 18;
    const innerMaxHeightStyle =
      typeof maxHeightPx === 'number' && maxHeightPx > 0
        ? { maxHeight: `${Math.max(48, Math.floor(maxHeightPx) - framePad)}px` }
        : undefined;

    return (
      <div
        className={`inline-flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60 shadow-xl ${
          compact ? 'p-1' : 'p-1.5 sm:p-2'
        } ${className}`}
      >
        <img
          src={url}
          alt={asset.originalName}
          style={innerMaxHeightStyle}
          className={`${innerMaxHeightStyle ? '' : maxHeightClass} h-auto w-auto max-w-full rounded-xl object-contain`}
        />
      </div>
    );
  }

  if (asset.mediaType === 'video') {
    const videoMaxHeightStyle =
      typeof maxHeightPx === 'number' && maxHeightPx > 0
        ? { maxHeight: `${Math.max(60, Math.floor(maxHeightPx) - 4)}px` }
        : undefined;

    return (
      <div
        className={`inline-flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black shadow-xl ${className}`}
      >
        <video
          key={asset.id}
          ref={(node) => {
            mediaElRef.current = node;
          }}
          src={url}
          autoPlay={autoPlay}
          muted={mutedByDefault}
          controls={!isCrowdStage}
          playsInline
          style={videoMaxHeightStyle}
          className={`${videoMaxHeightStyle ? '' : maxHeightClass} h-auto w-auto max-w-full object-contain`}
        />
      </div>
    );
  }

  // Audio
  if (slimAudio) {
    return (
      <div
        className={`flex max-w-full items-center gap-2.5 rounded-xl border border-indigo-500/35 bg-indigo-950/40 px-3.5 py-2 shadow-md ${className}`}
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/25 text-indigo-300 ring-1 ring-indigo-400/40">
          <Music className="h-3.5 w-3.5 animate-pulse" />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="truncate text-xs font-bold text-indigo-100">
            Audio-Hinweis
          </p>
          <p className="truncate text-[11px] text-slate-300">
            {isCrowdStage ? 'Wiedergabe läuft…' : asset.originalName}
          </p>
        </div>
        <audio
          key={asset.id}
          ref={(node) => {
            mediaElRef.current = node;
          }}
          src={url}
          autoPlay={autoPlay}
          muted={mutedByDefault}
          controls={!isCrowdStage}
          className={isCrowdStage ? 'hidden' : 'h-8 max-w-[200px]'}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex max-w-full flex-col items-center justify-center gap-2.5 rounded-2xl border border-indigo-500/30 bg-indigo-950/30 shadow-lg ${
        compact ? 'px-4 py-3' : 'px-5 py-4 sm:px-6 sm:py-5'
      } ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300 ring-2 ring-indigo-400/30">
          <Music className="h-6 w-6 animate-pulse" />
        </div>
        <div>
          <p className="text-sm font-semibold text-indigo-200">Audio-Hinweis</p>
          <p className="text-xs text-slate-400">
            {isCrowdStage ? 'Wiedergabe läuft…' : asset.originalName}
          </p>
        </div>
      </div>
      <audio
        key={asset.id}
        ref={(node) => {
          mediaElRef.current = node;
        }}
        src={url}
        autoPlay={autoPlay}
        muted={mutedByDefault}
        controls={!isCrowdStage}
        className={isCrowdStage ? 'hidden' : 'h-9 w-full max-w-sm'}
      />
    </div>
  );
};

