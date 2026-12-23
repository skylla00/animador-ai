import { useBrushStore } from "../../../stores/useBrushStore";
import VerticalSlider from "./VerticalSlider";

export default function BrushControls() {
  const isEraserActive = useBrushStore(
    (state) => state.activeTool === "eraser",
  );
  const size = useBrushStore((state) =>
    isEraserActive ? state.eraserSize : state.brushSize,
  );
  const setSize = useBrushStore((state) =>
    isEraserActive ? state.setEraserSize : state.setBrushSize,
  );
  const activeBrushId = useBrushStore((state) => state.activeBrushId);
  const opacity = useBrushStore((state) =>
    isEraserActive
      ? state.eraserOpacity
      : state.brushOpacities[state.activeBrushId],
  );
  const setOpacity = useBrushStore((state) =>
    isEraserActive ? state.setEraserOpacity : state.setBrushOpacity,
  );
  const sizeLabel = isEraserActive
    ? "Tamanho da borracha"
    : `Tamanho do pincel ${activeBrushId}`;
  const opacityLabel = isEraserActive
    ? "Opacidade da borracha"
    : `Opacidade do pincel ${activeBrushId}`;

  return (
    <>
      <VerticalSlider
        className="max-h-[236px] flex-1"
        caption="Tamanho"
        valueLabel={`${Math.round(size)}px`}
        ariaLabel={sizeLabel}
        value={size}
        min={1}
        max={64}
        onChange={setSize}
      />
      <VerticalSlider
        className="max-h-[236px] flex-1"
        caption="Opacidade"
        valueLabel={`${Math.round(opacity)}%`}
        ariaLabel={opacityLabel}
        value={opacity}
        min={0}
        max={100}
        onChange={setOpacity}
      />
    </>
  );
}
