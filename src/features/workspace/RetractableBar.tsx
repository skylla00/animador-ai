import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { ChevronDown, ChevronUp } from "lucide-react";

interface RetractableBarProps {
  edge: "top" | "bottom";
  isOpen: boolean;
  onToggle: () => void;
  label: string;
  children: ReactNode;
}

export default function RetractableBar({
  edge,
  isOpen,
  onToggle,
  label,
  children,
}: RetractableBarProps) {
  const isTop = edge === "top";
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  // Só corta o conteúdo durante a animação ou fechada, para os popovers
  // das ferramentas poderem sair da barra quando ela está aberta.
  const [isClipped, setIsClipped] = useState(!isOpen);
  const Chevron = isTop === isOpen ? ChevronUp : ChevronDown;

  return (
    <div className="relative z-30 shrink-0">
      <motion.div
        role="region"
        aria-label={label}
        inert={!isOpen}
        initial={false}
        animate={{ height: isOpen ? "auto" : 0 }}
        transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
        onAnimationStart={() => setIsClipped(true)}
        onAnimationComplete={() => setIsClipped(!isOpenRef.current)}
        className={isClipped ? "overflow-hidden" : "overflow-visible"}
      >
        <div
          className={`border-line bg-surface ${isTop ? "border-b" : "border-t"}`}
        >
          {children}
        </div>
      </motion.div>

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-label={`${isOpen ? "Recolher" : "Expandir"} ${label}`}
        title={`${isOpen ? "Recolher" : "Expandir"} ${label}`}
        className={`absolute left-1/2 flex h-4 w-12 -translate-x-1/2 items-center justify-center border border-line bg-surface text-muted opacity-60 shadow-sm transition-opacity hover:opacity-100 focus-visible:opacity-100 ${
          isTop ? "top-full rounded-b-lg border-t-0" : "bottom-full rounded-t-lg border-b-0"
        }`}
      >
        <Chevron size={14} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
