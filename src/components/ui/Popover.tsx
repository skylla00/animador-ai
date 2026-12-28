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

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative inline-flex"
    >
      <div className="inline-flex">
        {typeof trigger === "function" ? trigger(isVisible) : trigger}
      </div>
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.9, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, scale: 0.9, filter: "blur(6px)", transition: { duration: 0.14 } }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            style={{ transformOrigin: "top left" }}
            className="absolute left-0 top-full z-[1000] pt-2"
          >
            <div className="rounded-2xl border border-line bg-surface p-4 text-sm text-fg shadow-[0_12px_32px_rgb(0_0_0/0.16)]">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}