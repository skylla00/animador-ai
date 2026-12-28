import { useEffect, useRef } from "react";
import { BRUSH_PRESETS } from "../canvas/brushes";
import type { useCanvasEngine } from "../canvas/useCanvasEngine";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";
import { useWorkspaceStore } from "../../stores/useWorkspaceStore";

type CanvasEngine = ReturnType<typeof useCanvasEngine>;

const TOOL_POPOVERS = {
  b: { tool: "brush", popoverId: "brush" },
  e: { tool: "eraser", popoverId: "eraser" },
  g: { tool: "fill", popoverId: "fill" },
  m: { tool: "select", popoverId: "select" },
} as const;

const isBlockingModalOpen = () =>
  document.querySelector('[aria-modal="true"]') !== null;

const isEditingText = () => {
  const activeElement = document.activeElement;
  if (!(activeElement instanceof HTMLElement)) return false;

  return (
    activeElement.tagName === "INPUT" ||
    activeElement.tagName === "TEXTAREA" ||
    activeElement.tagName === "SELECT" ||
    activeElement.isContentEditable ||
    activeElement.getAttribute("contenteditable") === "true"
  );
};

export function useWorkspaceShortcuts(
  engine: CanvasEngine,
  onOpenStartMenu: () => void,
) {
  const temporaryHandPreviousToolRef = useRef<
    ReturnType<typeof useBrushStore.getState>["activeTool"] | null
  >(null);

  useEffect(() => {
    const restoreTemporaryHand = () => {
      const previousTool = temporaryHandPreviousToolRef.current;
      if (previousTool !== null) {
        useBrushStore.getState().setActiveTool(previousTool);
        temporaryHandPreviousToolRef.current = null;
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "o"
      ) {
        if (isBlockingModalOpen()) return;
        event.preventDefault();
        onOpenStartMenu();
        return;
      }

      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.repeat ||
        isEditingText() ||
        isBlockingModalOpen()
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      const brushStore = useBrushStore.getState();
      const workspaceStore = useWorkspaceStore.getState();

      if (key === " " || event.code === "Space") {
        event.preventDefault();
        if (temporaryHandPreviousToolRef.current === null) {
          temporaryHandPreviousToolRef.current = brushStore.activeTool;
          brushStore.setActiveTool("hand");
        }
        return;
      }

      if (key === "escape") {
        event.preventDefault();
        workspaceStore.closePinnedPopover();
        return;
      }

      if (key === "c") {
        event.preventDefault();
        workspaceStore.togglePinnedPopover("color");
        return;
      }

      if (key === "l") {
        event.preventDefault();
        workspaceStore.togglePinnedPopover("layers");
        return;
      }

      const toolPopover = TOOL_POPOVERS[key as keyof typeof TOOL_POPOVERS];
      if (toolPopover) {
        event.preventDefault();
        const isActive = brushStore.activeTool === toolPopover.tool;
        if (isActive) {
          workspaceStore.togglePinnedPopover(toolPopover.popoverId);
        } else {
          brushStore.setActiveTool(toolPopover.tool);
          workspaceStore.closePinnedPopover();
        }
        return;
      }

      if (key === "i") {
        event.preventDefault();
        brushStore.setActiveTool("eyedropper");
        workspaceStore.closePinnedPopover();
        return;
      }

      if (key === "h") {
        event.preventDefault();
        brushStore.setActiveTool("hand");
        workspaceStore.closePinnedPopover();
        return;
      }

      const brushIndex = Number(key) - 1;
      if (
        Number.isInteger(brushIndex) &&
        brushIndex >= 0 &&
        brushIndex < BRUSH_PRESETS.length
      ) {
        event.preventDefault();
        const preset = BRUSH_PRESETS[brushIndex];
        brushStore.setActiveBrush(preset.id);
        brushStore.setActiveTool("brush");
        workspaceStore.closePinnedPopover();
        return;
      }

      if (event.key === "[") {
        event.preventDefault();
        brushStore.setBrushSize(Math.max(1, brushStore.brushSize - 1));
        return;
      }

      if (event.key === "]") {
        event.preventDefault();
        brushStore.setBrushSize(Math.min(64, brushStore.brushSize + 1));
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        engine.clearActiveLayer();
        return;
      }

      if (key === "o") {
        event.preventDefault();
        useProjectStore.getState().toggleOnionSkin();
        return;
      }

      if (
        key === "n" &&
        useProjectStore.getState().projectMode === "animation"
      ) {
        event.preventDefault();
        engine.createFrame();
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space" || event.key === " ") {
        restoreTemporaryHand();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", restoreTemporaryHand);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", restoreTemporaryHand);
      restoreTemporaryHand();
    };
  }, [engine, onOpenStartMenu]);
}
