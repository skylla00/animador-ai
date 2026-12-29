import { useEffect } from "react";
import type { ReactNode } from "react";
import SurfacePanel from "./SurfacePanel";

interface ModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  closeDisabled?: boolean;
  onClose: () => void;
}

export default function Modal({
  isOpen,
  title,
  description,
  children,
  footer,
  closeDisabled = false,
  onClose,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !closeDisabled) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeDisabled, isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) {
          onClose();
        }
      }}
    >
      <SurfacePanel
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        aria-describedby={description ? "export-modal-description" : undefined}
        className="flex max-h-full w-full max-w-[400px] flex-col overflow-hidden rounded-xl! shadow-[0_20px_60px_rgb(0_0_0/0.3)]"
      >
        <header className="flex items-start justify-between gap-4 px-4 pt-3.5 pb-1">
          <div>
            <h2 id="export-modal-title" className="text-[15px] font-semibold text-fg">
              {title}
            </h2>
            {description && (
              <p
                id="export-modal-description"
                className="mt-0.5 text-xs leading-4 text-muted"
              >
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={closeDisabled}
            aria-label="Fechar"
            onClick={onClose}
            className="grid size-6 shrink-0 place-items-center rounded-full text-lg text-muted hover:bg-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
          >
            ×
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto px-4 py-3">{children}</div>
        {footer && (
          <footer className="border-t border-line px-4 py-3">{footer}</footer>
        )}
      </SurfacePanel>
    </div>
  );
}
