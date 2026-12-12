import type { ButtonHTMLAttributes, ReactNode } from "react";

export const TOOL_ICON_PROPS = { size: 18, strokeWidth: 1.75 } as const;

interface ToolButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: ReactNode;
  label: string;
  isActive?: boolean;
  isDanger?: boolean;
}

export default function ToolButton({
  icon,
  label,
  isActive,
  isDanger = false,
  className = "",
  title,
  ...props
}: ToolButtonProps) {
  const tone = isActive
    ? "border-accent/40 bg-accent-soft text-accent"
    : `border-transparent text-muted hover:bg-hover ${
        isDanger ? "hover:text-danger" : "hover:text-fg"
      }`;

  return (
    <button
      type="button"
      aria-pressed={isActive}
      aria-label={label}
      title={title ?? label}
      {...props}
      className={`inline-flex h-[54px] min-w-[60px] flex-col items-center justify-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium leading-none transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent ${tone} ${className}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
