/**
 * DrawingCanvas.tsx — PALCO DO DESENHO
 * Monta os elementos <canvas> sobrepostos: Lineart (topo), Cor/Pintura IA (base)
 * e Onion Skin (frames vizinhos semitransparentes).
 * Apenas cria os canvas e repassa as refs para o motor (useCanvasEngine).
 * Não calcula traços nem guarda pontos em useState.
 */
