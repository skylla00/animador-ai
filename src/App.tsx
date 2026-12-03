import { useState } from "react";
import DrawingCanvas from "./features/canvas/DrawingCanvas";

type Tool = "pencil" | "eraser";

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
  const [activeTool, setActiveTool] = useState<Tool>("pencil");
  const [color, setColor] = useState("#252525");
  const [size, setSize] = useState(8);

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

  const utilityButtonStyle = {
    display: "inline-flex",
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid #414247",
    borderRadius: 8,
    background: "#303136",
    color: "#777980",
    cursor: "not-allowed",
  };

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
            style={toolButtonStyle(activeTool === "pencil")}
            aria-label="Lápis"
            aria-pressed={activeTool === "pencil"}
            title="Lápis"
            onClick={() => setActiveTool("pencil")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="m4 20 4.5-1 10.9-10.9a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z" />
              <path d="m14.8 6.7 3 3" />
            </svg>
          </button>
          <button
            type="button"
            className="rounded-lg border p-2"
            style={toolButtonStyle(activeTool === "eraser")}
            aria-label="Borracha"
            aria-pressed={activeTool === "eraser"}
            title="Borracha"
            onClick={() => setActiveTool("eraser")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="m7.5 19-4-4a2.1 2.1 0 0 1 0-3l8-8a2.1 2.1 0 0 1 3 0l6 6a2.1 2.1 0 0 1 0 3l-6 6H7.5Z" />
              <path d="m10 7 7 7M7.5 19H20" />
            </svg>
          </button>
        </div>

        <div
          className="h-7 border-l"
          aria-hidden="true"
          style={{ height: 28, borderLeft: "1px solid #48494e" }}
        />

        <label
          className="flex items-center gap-2 text-sm"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: "#d5d6da",
            fontSize: 13,
          }}
        >
          Cor
          <input
            type="color"
            value={color}
            aria-label="Cor do traço"
            onChange={(event) => setColor(event.currentTarget.value)}
            style={{
              width: 34,
              height: 34,
              padding: 3,
              border: "1px solid #48494e",
              borderRadius: 8,
              background: "#303136",
              cursor: "pointer",
            }}
          />
        </label>

        <label
          className="flex min-w-40 items-center gap-3 text-sm"
          style={{
            display: "flex",
            minWidth: 160,
            alignItems: "center",
            gap: 10,
            color: "#d5d6da",
            fontSize: 13,
          }}
        >
          Espessura
          <input
            type="range"
            min={1}
            max={64}
            value={size}
            aria-label="Espessura do traço"
            onChange={(event) => setSize(Number(event.currentTarget.value))}
            className="w-28 accent-blue-400"
            style={{ width: 112, accentColor: "#8ba8ff", cursor: "pointer" }}
          />
          <output
            className="w-6 text-right tabular-nums"
            style={{ width: 24, textAlign: "right", color: "#aeb0b6" }}
          >
            {size}
          </output>
        </label>

        <div
          className="ml-auto flex items-center gap-2"
          style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: "auto" }}
          aria-label="Histórico"
        >
          <button
            type="button"
            className="rounded-lg border p-2"
            style={utilityButtonStyle}
            aria-label="Desfazer"
            title="Desfazer (indisponível nesta etapa)"
            disabled
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h9a6 6 0 0 1 0 12h-2" />
            </svg>
          </button>
          <button
            type="button"
            className="rounded-lg border p-2"
            style={utilityButtonStyle}
            aria-label="Refazer"
            title="Refazer (indisponível nesta etapa)"
            disabled
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="m15 14 5-5-5-5" />
              <path d="M20 9h-9a6 6 0 0 0 0 12h2" />
            </svg>
          </button>
        </div>
      </header>

      <DrawingCanvas />
    </main>
  );
}
