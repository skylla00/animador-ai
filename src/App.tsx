import { useState } from "react";
import ColorPickerButton from "./components/ui/ColorPickerButton";
import DrawingCanvas from "./features/canvas/DrawingCanvas";
import { useCanvasEngine } from "./features/canvas/useCanvasEngine";
import type { CanvasTool } from "./features/canvas/types";

const iconStyle = {
  width: 18,
  height: 18,
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  strokeWidth: 1.8,
};

export default function App() {
  const [tool, setTool] = useState<CanvasTool | null>("pen");

  const toolButtonStyle = (isActive: boolean) => ({
    display: "inline-flex",
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid",
    borderColor: isActive ? "#7c9cff" : "#48494e",
    borderRadius: 8,
    background: isActive ? "#39445f" : "#303136",
    color: isActive ? "#ffffff" : "#c8c9ce",
    cursor: "pointer",
  });

  const utilityButtonStyle = (isEnabled: boolean) => ({
    display: "inline-flex",
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    border: `1px solid ${isEnabled ? "#48494e" : "#414247"}`,
    borderRadius: 8,
    background: isEnabled ? "#303136" : "#292a2e",
    color: isEnabled ? "#c8c9ce" : "#777980",
    cursor: isEnabled ? "pointer" : "not-allowed",
  });

  const canvasEngine = useCanvasEngine(tool);

  return (
    <main
      className="flex h-screen w-screen flex-col overflow-hidden bg-neutral-900 text-neutral-100"
      style={{
        display: "flex",
        width: "100vw",
        height: "100dvh",
        flexDirection: "column",
        overflow: "hidden",
        background: "#202125",
        color: "#f5f5f7",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <header
        className="flex items-center gap-3 border-b px-4 py-3"
        style={{
          display: "flex",
          minHeight: 62,
          flexWrap: "wrap",
          alignItems: "center",
          gap: 12,
          padding: "12px 18px",
          borderBottom: "1px solid #3a3b40",
          background: "#2a2b30",
        }}
      >
        <div
          className="flex items-center gap-2"
          style={{ display: "flex", alignItems: "center", gap: 8 }}
          aria-label="Ferramentas"
        >
          <button
            type="button"
            className="rounded-lg border p-2"
            style={toolButtonStyle(tool === "pen")}
            aria-label="Lápis"
            aria-pressed={tool === "pen"}
            title="Lápis"
            onClick={() => setTool((current) => current === "pen" ? null : "pen")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="m4 20 4.5-1 10.9-10.9a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z" />
              <path d="m14.8 6.7 3 3" />
            </svg>
          </button>
          <button
            type="button"
            className="rounded-lg border p-2"
            style={toolButtonStyle(tool === "eraser")}
            aria-label="Borracha"
            aria-pressed={tool === "eraser"}
            title="Borracha"
            onClick={() =>
              setTool((current) => current === "eraser" ? null : "eraser")
            }
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="m7.5 19-4-4a2.1 2.1 0 0 1 0-3l8-8a2.1 2.1 0 0 1 3 0l6 6a2.1 2.1 0 0 1 0 3l-6 6H7.5Z" />
              <path d="m10 7 7 7M7.5 19H20" />
            </svg>
          </button>
          <ColorPickerButton />
        </div>

        <div
          className="ml-auto flex items-center gap-2"
          style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: "auto" }}
          aria-label="Histórico"
        >
          <button
            type="button"
            className="rounded-lg border p-2"
            style={utilityButtonStyle(canvasEngine.canUndo)}
            aria-label="Desfazer"
            title="Desfazer (Ctrl+Z)"
            disabled={!canvasEngine.canUndo}
            onClick={canvasEngine.undo}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h9a6 6 0 0 1 0 12h-2" />
            </svg>
          </button>
          <button
            type="button"
            className="rounded-lg border p-2"
            style={utilityButtonStyle(canvasEngine.canRedo)}
            aria-label="Refazer"
            title="Refazer (Ctrl+Y)"
            disabled={!canvasEngine.canRedo}
            onClick={canvasEngine.redo}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="m15 14 5-5-5-5" />
              <path d="M20 9h-9a6 6 0 0 0 0 12h2" />
            </svg>
          </button>
        </div>
      </header>

      <DrawingCanvas engine={canvasEngine} />
    </main>
  );
}
