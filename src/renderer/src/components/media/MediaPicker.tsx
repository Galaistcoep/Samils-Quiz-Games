import React, { useState } from 'react';
import { Film, ImageIcon, Music, Trash2, Upload } from 'lucide-react';
import {
  type MediaAssetRef,
  type MediaType,
  getMediaAssetUrl
} from '@shared/schema';

interface MediaPickerProps {
  label?: string;
  asset: MediaAssetRef | null;
  onChange: (asset: MediaAssetRef | null) => void;
  allowedTypes?: MediaType[];
  compact?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const MediaPicker: React.FC<MediaPickerProps> = ({
  label = 'Medium (Bild / Audio / Video)',
  asset,
  onChange,
  allowedTypes,
  compact = false
}) => {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBrowse = async (): Promise<void> => {
    setError(null);
    try {
      const picked = await window.quizApi.importMediaDialog(allowedTypes);
      if (picked) {
        onChange(picked);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Medien-Import');
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>): Promise<void> => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    setError(null);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    try {
      const filePath = window.quizApi.getPathForDroppedFile(file);
      if (!filePath) return;
      const imported = await window.quizApi.importMediaPath(filePath);
      onChange(imported);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Datei konnte nicht geladen werden');
    }
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-medium text-slate-400">{label}</label>
      )}

      {!asset ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => void handleDrop(e)}
          onClick={() => void handleBrowse()}
          className={`cursor-pointer rounded-xl border border-dashed transition-all ${
            dragging
              ? 'border-indigo-400 bg-indigo-500/15 text-indigo-200'
              : 'border-slate-700/80 bg-slate-900/60 text-slate-400 hover:border-slate-500 hover:bg-slate-800/60 hover:text-slate-200'
          } ${compact ? 'px-3 py-2' : 'px-4 py-3.5'}`}
        >
          <div className="flex items-center justify-center gap-2 text-xs">
            <Upload className="h-4 w-4 shrink-0 text-indigo-400" />
            <span>
              {compact
                ? 'Medien hinzufügen'
                : 'Klicken oder Bild, Audio oder Video hierher ziehen'}
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {asset.mediaType === 'image' && (
                <ImageIcon className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              {asset.mediaType === 'audio' && (
                <Music className="h-4 w-4 shrink-0 text-amber-400" />
              )}
              {asset.mediaType === 'video' && (
                <Film className="h-4 w-4 shrink-0 text-sky-400" />
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-200">
                  {asset.originalName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {asset.mediaType.toUpperCase()} • {formatBytes(asset.byteSize)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleBrowse()}
                className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700"
              >
                Ändern
              </button>
              <button
                type="button"
                onClick={() => onChange(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                title="Medium entfernen"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {!compact && (
            <div className="mt-2 overflow-hidden rounded-lg bg-slate-950/80">
              {asset.mediaType === 'image' && (
                <img
                  src={getMediaAssetUrl(asset.fileName)}
                  alt={asset.originalName}
                  className="max-h-36 w-full object-contain"
                />
              )}
              {asset.mediaType === 'audio' && (
                <audio
                  controls
                  src={getMediaAssetUrl(asset.fileName)}
                  className="h-9 w-full"
                />
              )}
              {asset.mediaType === 'video' && (
                <video
                  controls
                  src={getMediaAssetUrl(asset.fileName)}
                  className="max-h-40 w-full object-contain"
                />
              )}
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
};

