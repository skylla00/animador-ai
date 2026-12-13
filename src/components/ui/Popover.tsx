import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useWorkspaceStore } from "../../stores/useWorkspaceStore";

interface PopoverProps {
  id: string;
  trigger: ReactNode | ((isVisible: boolean) => ReactNode);
  children: ReactNode;
  onOpen?: () => void;
  onClose?: () => void;
}

/** Abre ao passar o mouse e fixa ao clicar (mesma lógica do HoverPopover antigo). */
export default function Popover({
  id,
  trigger,
  children,
  onOpen,
  onClose,
}: PopoverProps) {
  const [isHovered, setIsHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pinnedPopoverId = useWorkspaceStore((state) => state.pinnedPopoverId);
  const togglePinnedPopover = useWorkspaceStore(
    (state) => state.togglePinnedPopover,
  );
  const closePinnedPopover = useWorkspaceStore(
    (state) => state.closePinnedPopover,
  );
  const isPinned = pinnedPopoverId === id;
  const isVisible = isPinned || (isHovered && pinnedPopoverId === null);
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    if (!wasVisibleRef.current && isVisible) onOpen?.();
    if (wasVisibleRef.current && !isVisible) onClose?.();
    wasVisibleRef.current = isVisible;
  }, [isVisible, onClose, onOpen]);

  useEffect(() => {
    if (!isPinned) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        closePinnedPopover();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePinnedPopover();
    };

    document.addEventListener("pointerdown", handlePointerDown, {
      capture: true,
    });
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, {
        capture: true,
      });
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPinned, closePinnedPopover]);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => {
        if (pinnedPopoverId === null) setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      className="relative inline-flex"
    >
      <div onClickCapture={() => togglePinnedPopover(id)} className="inline-flex">
        {typeof trigger === "function" ? trigger(isVisible) : trigger}
      </div>
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
            className="absolute left-0 top-full z-[1000] pt-2"
          >
            <div className="origin-top-left rounded-xl border border-line bg-surface p-3 text-sm text-fg shadow-xl">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
