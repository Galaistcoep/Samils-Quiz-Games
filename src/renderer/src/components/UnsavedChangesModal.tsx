import React from 'react';
import { AlertTriangle, Save } from 'lucide-react';

export function serializeEditorSnapshot(snapshot: unknown): string {
  return JSON.stringify(snapshot);
}

interface UnsavedChangesModalProps {
  open: boolean;
  saving?: boolean;
  onStay: () => void;
  onDiscard: () => void;
  onSaveAndLeave: () => void;
}

export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  open,
  saving = false,
  onStay,
  onDiscard,
  onSaveAndLeave
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-amber-500/40 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              Ungespeicherte Änderungen verwerfen?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Deine Änderungen wurden noch nicht gespeichert. Wenn du jetzt zum
              Hauptmenü zurückkehrst, gehen alle nicht gespeicherten Eingaben
              verloren.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onDiscard}
            className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
          >
            Ohne Speichern verlassen
          </button>
          <button
            type="button"
            onClick={onStay}
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            Weiter bearbeiten
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSaveAndLeave}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Speichert…' : 'Speichern & verlassen'}
          </button>
        </div>
      </div>
    </div>
  );
};
