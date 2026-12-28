import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useLayoutStore } from "../../stores/useLayoutStore";
import { useWorkspaceStore } from "../../stores/useWorkspaceStore";
import { useCloseOnOutside } from "./useCloseOnOutside";

interface PopoverProps {
  id: string;
  trigger: ReactNode | ((isVisible: boolean) => ReactNode);
  children: ReactNode;
  onOpen?: () => void;
  onClose?: () => void;
}

/** Abre com o mouse ou pelo teclado. */
export default function Popover({
  id,
  trigger,
  children,
  onOpen,
  onClose,
}: PopoverProps) {
  const isVisible = useWorkspaceStore((state) => state.openPopoverId === id);
  const openPopover = useWorkspaceStore((state) => state.openPopover);
  const closePopover = useWorkspaceStore((state) => state.closePopover);
  const isToolbarOpen = useLayoutStore((state) => state.isToolbarOpen);
  const wasVisibleRef = useRef(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // O painel pode estar num portal, fora do elemento do gatilho.
  useCloseOnOutside(id, anchorRef, panelRef);

  useEffect(() => {
    if (!wasVisibleRef.current && isVisible) onOpen?.();
    if (wasVisibleRef.current && !isVisible) onClose?.();
    wasVisibleRef.current = isVisible;
  }, [isVisible, onClose, onOpen]);

  const panel = (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          ref={panelRef}
          initial={{ opacity: 0, y: -10, scale: 0.9, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -10, scale: 0.9, filter: "blur(6px)", transition: { duration: 0.14 } }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          style={{ transformOrigin: isToolbarOpen ? "top left" : "top center" }}
          className={
            isToolbarOpen
              ? "absolute left-0 top-full z-[1000] pt-2"
              : "pointer-events-auto"
          }
        >
          <div className="max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-sm text-fg shadow-[0_12px_32px_rgb(0_0_0/0.16)]">
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div
      ref={anchorRef}
      onMouseEnter={() => openPopover(id)}
      onMouseLeave={() => closePopover(id)}
      className="relative inline-flex"
    >
      <div className="inline-flex">
        {typeof trigger === "function" ? trigger(isVisible) : trigger}
      </div>
      {/* Barra recolhida corta o conteúdo: o painel vai para o topo da tela. */}
      {isToolbarOpen
        ? panel
        : createPortal(
            <div className="pointer-events-none fixed inset-x-0 top-6 z-[1000] flex justify-center">
              {panel}
            </div>,
            document.body,
          )}
    </div>
  );
}
