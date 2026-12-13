import type { HTMLAttributes, ReactNode } from "react";

interface SurfacePanelProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export default function SurfacePanel({
  children,
  className,
  ...props
}: SurfacePanelProps) {
  return (
    <div
      {...props}
      className={`rounded-lg border border-line bg-surface-2 ${className ?? ""}`}
    >
      {children}
    </div>
  );
}
