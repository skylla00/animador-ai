// Dica flutuante para botões com data-hint e data-shortcut.
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const DELAY_MS = 350;
const IS_MAC = /Mac/.test(navigator.platform);

export default function ShortcutHint() {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    let current: HTMLElement | null = null;

    const hide = () => {
      window.clearTimeout(timer);
      setTarget(null);
    };
    const show = (event: Event) => {
      const next =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-shortcut]")
          : null;
      if (next === current) return;
      current = next;
      hide();
      if (next) timer = window.setTimeout(() => setTarget(next), DELAY_MS);
    };
    const leave = (event: PointerEvent) => {
      if (event.relatedTarget) return;
      current = null;
      hide();
    };

    document.addEventListener("pointerover", show);
    document.addEventListener("pointerout", leave);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("keydown", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerover", show);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("keydown", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, []);

  // Posiciona abaixo do botão (metade de cima da tela) ou acima dele.
  useLayoutEffect(() => {
    const hint = ref.current;
    if (!hint || !target) return;
    const box = target.getBoundingClientRect();
    const width = hint.offsetWidth;
    const left = box.left + box.width / 2 - width / 2;
    const below = box.top < window.innerHeight / 2;
    hint.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
    hint.style.top = `${below ? box.bottom + 6 : box.top - hint.offsetHeight - 6}px`;
  }, [target]);

  if (!target?.isConnected) return null;

  const shortcut = target.dataset.shortcut ?? "";

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[80] flex w-max items-center gap-2 rounded-md border border-line bg-surface-2/95 py-1 pl-2 pr-1 text-[11px] text-fg shadow-md backdrop-blur"
    >
      {target.dataset.hint}
      <kbd className="rounded bg-hover px-1.5 font-sans text-muted">
        {IS_MAC ? shortcut.replace("Ctrl+", "⌘") : shortcut}
      </kbd>
    </div>
  );
}
