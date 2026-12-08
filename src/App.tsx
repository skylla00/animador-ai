import BrushToolButton from "./components/ui/BrushToolButton";
import ColorPickerButton from "./components/ui/ColorPickerButton";
import FillToolButton from "./components/ui/FillToolButton";
import HandToolButton from "./components/ui/HandToolButton";
import LayerPanel from "./components/ui/LayerPanel";
import SelectToolButton from "./components/ui/SelectToolButton";
import TimelineBar from "./components/ui/TimelineBar";
import DrawingCanvas from "./features/canvas/DrawingCanvas";
import { useCanvasEngine } from "./features/canvas/useCanvasEngine";
import { useBrushStore } from "./stores/useBrushStore";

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

  const canvasEngine = useCanvasEngine();
  const { clearActiveLayer } = canvasEngine;
  const activeTool = useBrushStore((state) => state.activeTool);
  const setActiveTool = useBrushStore((state) => state.setActiveTool);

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
          <BrushToolButton
            tool="brush"
            label="Lápis"
            icon={
              <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
                <path d="m4 20 4.5-1 10.9-10.9a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z" />
                <path d="m14.8 6.7 3 3" />
              </svg>
            }
          />
          <BrushToolButton
            tool="eraser"
            label="Borracha"
            icon={
              <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
                <path d="m7.5 19-4-4a2.1 2.1 0 0 1 0-3l8-8a2.1 2.1 0 0 1 3 0l6 6a2.1 2.1 0 0 1 0 3l-6 6H7.5Z" />
                <path d="m10 7 7 7M7.5 19H20" />
              </svg>
            }
          />
          <HandToolButton engine={canvasEngine} />
          <FillToolButton />
          <button
            type="button"
            aria-label="Conta-Gotas"
            aria-pressed={activeTool === "eyedropper"}
            title="Conta-Gotas (ou Alt + Clique)"
            onClick={() => setActiveTool("eyedropper")}
            style={{
              display: "inline-flex",
              width: 38,
              height: 38,
              alignItems: "center",
              justifyContent: "center",
              border: "1px solid",
              borderColor: activeTool === "eyedropper" ? "#7c9cff" : "#48494e",
              borderRadius: 8,
              background: activeTool === "eyedropper" ? "#39445f" : "#303136",
              color: activeTool === "eyedropper" ? "#ffffff" : "#c8c9ce",
              cursor: "pointer",
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="m14 7 3 3" />
              <path d="m16.5 4.5 3 3-2.5 2.5-3-3 2.5-2.5Z" />
              <path d="m14 7-8.5 8.5a2.1 2.1 0 0 0 3 3L17 10" />
              <path d="m4 20 3-1" />
            </svg>
          </button>
          <SelectToolButton
            onFlipHorizontal={canvasEngine.flipSelectionHorizontal}
            onFlipVertical={canvasEngine.flipSelectionVertical}
          />
          <ColorPickerButton />
          <LayerPanel mergeLayerDown={canvasEngine.mergeLayerDown} />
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
          <button
            type="button"
            className="rounded-lg border p-2"
            style={utilityButtonStyle(true)}
            aria-label="Limpar Camada"
            title="Limpar Camada"
            onClick={clearActiveLayer}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style={iconStyle}>
              <path d="M4 7h16" />
              <path d="m6 7 1 13h10l1-13" />
              <path d="M9 7V4h6v3M10 11v5M14 11v5" />
            </svg>
          </button>
        </div>
      </header>

      <div
        style={{
          display: "flex",
          flex: 1,
          minHeight: 0,
          paddingBottom: 68,
          boxSizing: "border-box",
        }}
      >
        <DrawingCanvas engine={canvasEngine} />
      </div>
      <TimelineBar
        onTogglePlay={canvasEngine.togglePlay}
        onSelectFrame={canvasEngine.selectFrame}
        onCreateFrame={canvasEngine.createFrame}
        onDuplicateFrame={canvasEngine.duplicateFrame}
        onDeleteFrame={canvasEngine.deleteFrame}
      />
    </main>
  );
}
