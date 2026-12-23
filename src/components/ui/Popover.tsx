import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

interface PopoverProps {
  id: string;
  trigger: ReactNode | ((isVisible: boolean) => ReactNode);
  children: ReactNode;
  onOpen?: () => void;
  onClose?: () => void;
}

/** Abre ao passar o mouse. */
export default function Popover({
  trigger,
  children,
  onOpen,
  onClose,
}: PopoverProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isVisible = isHovered;
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    if (!wasVisibleRef.current && isVisible) onOpen?.();
    if (wasVisibleRef.current && !isVisible) onClose?.();
    wasVisibleRef.current = isVisible;
  }, [isVisible, onClose, onOpen]);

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
