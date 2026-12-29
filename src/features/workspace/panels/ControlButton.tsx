import type { ReactNode } from "react";
import { motion } from "motion/react";

interface ControlButtonProps {
  label: string;
  shortcut?: string;
  onClick: () => void;
  variant?: "default" | "primary";
  isActive?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

export default function ControlButton({
  label,
  shortcut,
  onClick,
  variant = "default",
  isActive,
  disabled,
  children,
}: ControlButtonProps) {
  const style =
    variant === "primary"
      ? "border-accent bg-accent text-white hover:brightness-110"
      : isActive
        ? "border-accent bg-surface text-accent"
        : "border-line bg-surface text-fg hover:bg-hover";

  return (
    <motion.button
      type="button"
      aria-label={label}
      title={shortcut ? undefined : label}
      data-hint={shortcut ? label : undefined}
      data-shortcut={shortcut}
      aria-pressed={isActive}
      disabled={disabled}
      onClick={onClick}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={{ duration: 0.12 }}
      className={`inline-flex items-center justify-center h-[38px] w-[38px] [&>svg]:size-4 shrink-0 rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${style}`}
    >
      {children}
    </motion.button>
  );
}
