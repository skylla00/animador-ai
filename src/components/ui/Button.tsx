import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
}

export default function Button({
  variant = "secondary",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  const variantClass =
    variant === "primary"
      ? "border-accent bg-accent text-white hover:opacity-90"
      : variant === "danger"
        ? "border-danger text-danger hover:bg-hover"
        : "border-line bg-surface-2 text-fg hover:bg-hover";

  return (
    <button
      {...props}
      type={type}
      className={`h-9 rounded-md border px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 ${variantClass} ${className ?? ""}`}
    />
  );
}
