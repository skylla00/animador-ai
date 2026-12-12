import type { ButtonHTMLAttributes } from "react";

interface MiniButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isActive?: boolean;
  isDanger?: boolean;
}

export default function MiniButton({
  isActive,
  isDanger = false,
  className = "",
  ...props
}: MiniButtonProps) {
  const tone = isActive
    ? "border-accent/40 bg-accent-soft text-accent"
    : `border-line bg-surface-2 text-muted hover:bg-hover ${
        isDanger ? "hover:text-danger" : "hover:text-fg"
      }`;

  return (
    <button
      type="button"
      aria-pressed={isActive}
      {...props}
      className={`inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-md border px-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface-2 ${tone} ${className}`}
    />
  );
}
