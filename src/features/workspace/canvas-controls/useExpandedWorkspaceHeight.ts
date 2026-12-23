import { useLayoutEffect, useState } from "react";
import type { RefObject } from "react";

// Altura da área de desenho com as barras abertas: os controles laterais
// não mudam de tamanho quando uma barra é recolhida.
export function useExpandedWorkspaceHeight(
  mainRef: RefObject<HTMLElement | null>,
) {
  const [expandedWorkspaceHeight, setExpandedWorkspaceHeight] =
    useState<number>();

  useLayoutEffect(() => {
    const main = mainRef.current;
    const toolbar = main?.querySelector<HTMLElement>(
      '[aria-label="barra de ferramentas"]',
    );
    const timeline = main?.querySelector<HTMLElement>(
      '[aria-label="barra de animação"]',
    );
    if (!main || !toolbar || !timeline) return;

    const updateExpandedHeight = () => {
      const height = Math.max(
        0,
        main.clientHeight - toolbar.scrollHeight - timeline.scrollHeight,
      );
      setExpandedWorkspaceHeight((current) =>
        current === height ? current : height,
      );
    };

    updateExpandedHeight();
    const observer = new ResizeObserver(updateExpandedHeight);
    observer.observe(main);
    observer.observe(toolbar);
    observer.observe(timeline);
    return () => observer.disconnect();
  }, [mainRef]);

  return expandedWorkspaceHeight;
}
