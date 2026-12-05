import { useEffect, useRef, useState } from "react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { useBrushStore } from "../../stores/useBrushStore";

export default function ColorPickerButton() {
  const color = useBrushStore((state) => state.color);
  const setColor = useBrushStore((state) => state.setColor);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      style={{ position: "relative", display: "inline-flex" }}
    >
      <button
        type="button"
        aria-label="Selecionar cor do pincel"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title="Selecionar cor"
        onClick={() => setIsOpen((open) => !open)}
        style={{
          display: "inline-flex",
          width: 38,
          height: 38,
          alignItems: "center",
          justifyContent: "center",
          border: "1px solid #48494e",
          borderRadius: 8,
          background: "#303136",
          cursor: "pointer",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 20,
            height: 20,
            borderRadius: "50%",
            backgroundColor: color,
            border: "1px solid #85868b",
          }}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Seletor de cor"
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            left: 0,
            zIndex: 1000,
            display: "grid",
            gap: 10,
            padding: 12,
            border: "1px solid #d1d1d1",
            borderRadius: 6,
            background: "#ffffff",
            boxShadow: "0 4px 12px rgb(0 0 0 / 20%)",
          }}
        >
          <HexColorPicker color={color} onChange={setColor} />
          <HexColorInput
            color={color}
            onChange={setColor}
            prefixed
            aria-label="Código hexadecimal da cor"
            style={{
              boxSizing: "border-box",
              width: "100%",
              padding: "6px 8px",
              border: "1px solid #c8c8c8",
              borderRadius: 4,
            }}
          />
        </div>
      )}
    </div>
  );
}
