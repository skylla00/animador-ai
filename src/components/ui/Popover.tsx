import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useLayoutStore } from "../../stores/useLayoutStore";
import { useWorkspaceStore } from "../../stores/useWorkspaceStore";

interface PopoverProps {
  id: string;
  trigger: ReactNode | ((isVisible: boolean) => ReactNode);
  children: ReactNode;
  onOpen?: () => void;
  onClose?: () => void;
}

/** Abre ao passar o mouse. */
export default function Popover({
  id,
  trigger,
  children,
  onOpen,
  onClose,
}: PopoverProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isPinned = useWorkspaceStore(
    (state) => state.pinnedPopoverId === id,
  );
  const closeRequest = useWorkspaceStore((state) => state.closeRequest);
  const isVisible = isHovered || isPinned;
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    if (!wasVisibleRef.current && isVisible) onOpen?.();
    if (wasVisibleRef.current && !isVisible) onClose?.();
    wasVisibleRef.current = isVisible;
  }, [isVisible, onClose, onOpen]);

  useEffect(() => {
    setIsHovered(false);
  }, [closeRequest]);

  const isToolbarOpen = useLayoutStore((state) => state.isToolbarOpen);
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [floating, setFloating] = useState<{ left: number; top: number } | null>(
    null,
  );

  // Com a barra recolhida o gatilho fica cortado e inerte: o painel sai dela.
  useLayoutEffect(() => {
    if (!isVisible) return;
    const place = () => {
      const anchor = anchorRef.current;
      if (!anchor?.closest("[inert]")) {
        setFloating(null);
        return;
      }
      const maxLeft = window.innerWidth - (panelRef.current?.offsetWidth ?? 0) - 8;
      const left = Math.max(8, Math.min(anchor.getBoundingClientRect().left, maxLeft));
      setFloating({ left, top: 16 });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [isVisible, isToolbarOpen]);

  const renderPanel = (panel: ReactNode) =>
    floating ? createPortal(panel, document.body) : panel;

  return (
    <div
      ref={anchorRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative inline-flex"
    >
      <div className="inline-flex">
        {typeof trigger === "function" ? trigger(isVisible) : trigger}
      </div>
      {renderPanel(<AnimatePresence>
        {isVisible && (
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: -10, scale: 0.9, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, scale: 0.9, filter: "blur(6px)", transition: { duration: 0.14 } }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            style={{ transformOrigin: "top left", ...floating }}
            className={`z-[1000] pt-2 ${floating ? "fixed" : "absolute left-0 top-full"}`}
          >
            <div
              style={floating ? { maxHeight: "calc(100dvh - 40px)", overflowY: "auto" } : undefined}
              className="rounded-2xl border border-line bg-surface p-4 text-sm text-fg shadow-[0_12px_32px_rgb(0_0_0/0.16)]"
            >
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>)}
    </div>
  );
}