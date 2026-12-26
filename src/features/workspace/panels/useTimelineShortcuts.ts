import { useEffect } from "react";

// "," volta um quadro e "." avança.
export function useTimelineShortcuts(
  disabled: boolean,
  selectPrevious: () => void,
  selectNext: () => void,
  saveProject: () => Promise<void>,
) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveProject().catch((error: unknown) => {
          console.error("Falha ao salvar o projeto:", error);
        });
        return;
      }
      if (disabled || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (event.key === ",") {
        event.preventDefault();
        selectPrevious();
      } else if (event.key === ".") {
        event.preventDefault();
        selectNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disabled, saveProject, selectNext, selectPrevious]);
}
