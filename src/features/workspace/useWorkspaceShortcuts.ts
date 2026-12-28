import { useEffect } from "react";
import { BRUSH_PRESETS } from "../canvas/brushes";
import type { useCanvasEngine } from "../canvas/useCanvasEngine";
import { useBrushStore } from "../../stores/useBrushStore";
import type { ToolType } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";
import { useWorkspaceStore } from "../../stores/useWorkspaceStore";

/** `popover`: apertar de novo com a ferramenta ativa abre ou fecha o painel. */
const TOOL_KEYS: Record<string, { tool: ToolType; popover?: string }> = {
  b: { tool: "brush", popover: "brush" },
  e: { tool: "eraser", popover: "eraser" },
  g: { tool: "fill", popover: "fill" },
  m: { tool: "select", popover: "select" },
  i: { tool: "eyedropper" },
  h: { tool: "hand" },
};

const POPOVER_KEYS: Record<string, string> = { c: "color", l: "layers" };

// Sliders (range) ficam com foco depois do uso e não podem travar os atalhos.
const TEXT_FIELDS =
  'input:not([type="range"]), textarea, select, [contenteditable="true"]';

export function useWorkspaceShortcuts(
  engine: ReturnType<typeof useCanvasEngine>,
  onOpenStartMenu: () => void,
) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const isModalOpen = document.querySelector('[aria-modal="true"]') !== null;

      if ((event.ctrlKey || event.metaKey) && key === "o") {
        event.preventDefault();
        if (!isModalOpen) onOpenStartMenu();
        return;
      }

      if (
        isModalOpen ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.target instanceof HTMLElement &&
          event.target.closest(TEXT_FIELDS))
      ) {
        return;
      }

      const brush = useBrushStore.getState();
      const workspace = useWorkspaceStore.getState();

      // Único atalho que repete ao segurar a tecla.
      if (key === "[" || key === "]") {
        const isEraser = brush.activeTool === "eraser";
        const size = isEraser ? brush.eraserSize : brush.brushSize;
        const next = Math.max(1, Math.min(64, size + (key === "]" ? 1 : -1)));
        if (isEraser) brush.setEraserSize(next);
        else brush.setBrushSize(next);
        return;
      }

      // Shift+H espelha a tela (useCamera).
      if (event.repeat || (key === "h" && event.shiftKey)) return;

      const toolKey = TOOL_KEYS[key];
      const preset = BRUSH_PRESETS[Number(key) - 1];

      if (key === "escape") {
        workspace.closePopover();
      } else if (POPOVER_KEYS[key]) {
        workspace.togglePopover(POPOVER_KEYS[key]);
      } else if (toolKey) {
        if (brush.activeTool === toolKey.tool && toolKey.popover) {
          workspace.togglePopover(toolKey.popover);
        } else {
          brush.setActiveTool(toolKey.tool);
          workspace.closePopover();
        }
      } else if (preset) {
        brush.setActiveBrush(preset.id);
        brush.setActiveTool("brush");
        workspace.closePopover();
      } else if (key === "o") {
        useProjectStore.getState().toggleOnionSkin();
      } else if (
        key === "n" &&
        useProjectStore.getState().projectMode === "animation"
      ) {
        engine.createFrame();
      } else {
        return;
      }
      event.preventDefault();
    };

    // Clique fora do painel aberto (ou do botão dele) fecha o painel.
    const handlePointerDown = (event: PointerEvent) => {
      const { openPopoverId, closePopover } = useWorkspaceStore.getState();
      if (!openPopoverId || !(event.target instanceof Element)) return;
      if (!event.target.closest(`[data-popover="${openPopoverId}"]`)) {
        closePopover();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [engine, onOpenStartMenu]);
}
