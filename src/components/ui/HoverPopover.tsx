import { useState } from "react";
import type { ReactNode } from "react";
import { useWorkspaceStore } from "../../stores/useWorkspaceStore";

interface HoverPopoverProps {
  id: string;
  trigger: ReactNode;
  children: ReactNode;
}

export default function HoverPopover({
  id,
  trigger,
  children,
}: HoverPopoverProps) {
  const [isHovered, setIsHovered] = useState(false);
  const pinnedPopoverId = useWorkspaceStore(
    (state) => state.pinnedPopoverId,
  );
  const togglePinnedPopover = useWorkspaceStore(
    (state) => state.togglePinnedPopover,
  );
  const isPinned = pinnedPopoverId === id;

  return (
    <div
      onMouseEnter={() => {
        if (pinnedPopoverId === null) setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      style={{ position: "relative", display: "inline-flex" }}
    >
      <div
        onClickCapture={() => togglePinnedPopover(id)}
        style={{ display: "inline-flex" }}
      >
        {trigger}
      </div>
      {(isPinned || (isHovered && pinnedPopoverId === null)) && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            zIndex: 1000,
            paddingTop: 8,
          }}
        >
          <div
            style={{
              padding: 12,
              border: "1px solid #d1d1d1",
              borderRadius: 6,
              background: "#ffffff",
              boxShadow: "0 4px 12px rgb(0 0 0 / 20%)",
            }}
          >
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
