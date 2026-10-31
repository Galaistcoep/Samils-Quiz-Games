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
  incomingCommand?: CrowdMediaCommand | null;
}

export const StageMediaView: React.FC<StageMediaViewProps> = ({
  asset,
  isCrowdStage = false,
  mutedByDefault = false,
  autoPlay = true,
  maxHeightClass = 'max-h-[42vh]',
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
    return (
      <div className="flex items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60 p-2 shadow-xl">
        <img
          src={url}
          alt={asset.originalName}
          className={`${maxHeightClass} w-auto max-w-full rounded-xl object-contain`}
        />
      </div>
    );
  }

  if (asset.mediaType === 'video') {
    return (
      <div className="flex items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black shadow-xl">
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
          className={`${maxHeightClass} w-auto max-w-full object-contain`}
        />
      </div>
    );
  }

  // Audio
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-950/30 px-6 py-5 shadow-lg">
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

