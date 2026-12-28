import { useEffect } from "react";
import type { RefObject } from "react";
import { useWorkspaceStore } from "../../stores/useWorkspaceStore";

/** Fecha o popover `id` com clique fora dos elementos em `refs` ou com Escape. */
export function useCloseOnOutside(
  id: string,
  ...refs: RefObject<HTMLElement | null>[]
) {
  const isOpen = useWorkspaceStore((state) => state.openPopoverId === id);
  const closePopover = useWorkspaceStore((state) => state.closePopover);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const isInside = refs.some((ref) =>
        ref.current?.contains(event.target as Node),
      );
      if (!isInside) closePopover(id);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePopover(id);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
    // Os refs são estáveis: não precisam entrar nas dependências.
  }, [isOpen, id, closePopover]);
}
