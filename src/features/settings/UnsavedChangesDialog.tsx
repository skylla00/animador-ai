import SurfacePanel from "../../components/ui/SurfacePanel";

interface UnsavedChangesDialogProps {
  isOpen: boolean;
  isSaving: boolean;
  error: string | null;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export default function UnsavedChangesDialog({
  isOpen,
  isSaving,
  error,
  onSave,
  onDiscard,
  onCancel,
}: UnsavedChangesDialogProps) {
  if (!isOpen) return null;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 p-6"
    >
      <SurfacePanel
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        className="w-full max-w-sm bg-surface-2 p-5 shadow-[0_24px_80px_rgb(0_0_0/0.24)]"
      >
        <h2
          id="unsaved-changes-title"
          className="text-base font-semibold text-fg"
        >
          Alterações não salvas
        </h2>
        <p className="mt-2 text-sm leading-5 text-muted">
          Deseja salvar o projeto antes de voltar ao Menu Iniciar?
        </p>
        {error && <p className="mt-3 text-xs text-danger">{error}</p>}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="h-9 rounded-md border border-line bg-surface-2 px-3 text-sm text-muted hover:bg-hover hover:text-fg disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onDiscard}
            className="h-9 rounded-md border border-line bg-surface-2 px-3 text-sm text-danger hover:bg-hover disabled:opacity-40"
          >
            Descartar alterações
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onSave}
            className="h-9 rounded-md border border-accent bg-accent px-3 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            {isSaving ? "Salvando…" : "Salvar antes de sair"}
          </button>
        </div>
      </SurfacePanel>
    </div>
  );
}
