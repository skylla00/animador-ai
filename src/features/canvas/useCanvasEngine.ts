/**
 * useCanvasEngine.ts — MOTOR DO CANVAS
 * Cérebro de interação: captura eventos de mouse/caneta (pointer events),
 * controla zoom e pan, e gerencia a pilha de Undo/Redo.
 * Desenha direto no contexto 2D via useRef, fora do ciclo de render do React,
 * para manter 60/120fps. Só avisa o Zustand quando um traço termina.
 */
