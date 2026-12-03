# Especificação de Arquitetura — Software de Animação 2D Assistido por IA

## 1. Visão Geral do Produto
Software desktop leve, rápido e minimalista de animação 2D quadro a quadro, inspirado na fluidez do macOS e na agilidade direta de fluxos integrados (sem troca de contexto/exportação externa).
- **Diferencial Principal:** O animador desenha e pinta o Frame 1 (referência), define regras de estilo/iluminação, desenha apenas a *lineart* dos frames seguintes e a IA colore automaticamente cada quadro mantendo a consistência visual.
- **Modelo de IA (BYOK - Bring Your Own Key):** O usuário insere sua própria *API Key* nas configurações. Todo o processamento pesado de IA ocorre na nuvem, mantendo o aplicativo leve em qualquer computador e com custo zero de servidor.

---

## 2. Stack Tecnológica
- **Core Desktop:** Tauri v2 (Backend em Rust + WebView nativo do sistema para mínimo consumo de RAM e inicialização instantânea).
- **Frontend:** React + TypeScript (Strict Mode).
- **Estilização & Animações:** Tailwind CSS (visual macOS / *glassmorphism*, suporte a Tema Claro e Escuro) + Motion (antigo Framer Motion) para física de mola (*spring*) e painéis arrastáveis.
- **Gerenciamento de Estado:** Zustand (estado leve e isolado para HUD, timeline e ferramentas).
- **Motor de Desenho:** HTML5 `<canvas>` nativo manipulado via `useRef` (fora do ciclo de re-renderização do React para garantir 60/120fps no traço).

---

## 3. Regras de Ouro de Design & UX (Design Engineering)
1. **Estética macOS Minimalista:** Fundo limpo, painéis flutuantes translúcidos (`backdrop-blur`), cantos arredondados suaves, tipografia limpa e zero poluição visual.
2. **HUD 100% Personalizável:**
   - Todos os painéis e barras de ferramentas flutuam sobre o Canvas em tela cheia (`100vw` x `100vh`).
   - O usuário pode **arrastar** qualquer painel para onde quiser, **ocultar/exibir** widgets e salvar/restaurar presets de layout (ex: *Modo Foco*, *Modo Animação*, *Modo Pintura IA*).
   - As posições `(x, y)` e visibilidade são persistidas automaticamente localmente.
3. **Curadoria Enxuta (7 Pincéis Ajustáveis):**
   - Apenas **7 pincéis essenciais** altamente calibráveis (tamanho, opacidade, suavização/estabilização de traço), evitando sobrecarga de opções:
     1. *Sketch* (Rascunho leve texturizado)
     2. *Lineart Pen* (Traço firme com estabilizador)
     3. *Fill Brush* (Preenchimento sólido opaco)
     4. *Soft Shade* (Sombra/luz suave)
     5. *Hard Cel-Shade* (Sombra dura estilo anime)
     6. *Airbrush* (Aerógrafo difuso)
     7. *Eraser* (Borracha precisa)

---

## 4. Fluxo Técnico de Animação e Pintura IA
1. **Separação Estrita de Camadas por Frame:**
   - **Camada Superior (`Lineart`):** Traço original do artista. **Nunca** é alterado ou sobrescrito pela IA.
   - **Camada Inferior (`Color / AI Paint`):** Recebe a pintura gerada pela IA (ou pintura manual), permitindo ajustes livres sem danificar o desenho original.
   - **Onion Skin:** Renderização semitransparente dos frames anterior e posterior para guiar o movimento.
2. **Pipeline de Colorização por Referência:**
   - **Inputs enviados para a API:** Imagem do Frame de Referência (colorido) + Imagem do Frame Atual (apenas *lineart*) + Regras textuais curtas do usuário (ex: *"luz vindo da esquerda, paleta vibrante"*).
   - **Execução Assíncrona:** Disparada em segundo plano sem travar o Canvas (o artista pode continuar desenhando enquanto a IA processa).

---

## 5. Arquitetura de Pastas (`src/`)
Organização estrita por domínio (*Feature-Driven Design*). Arquivos pequenos, coesos e com responsabilidade única:

```text
src/
├── components/
│   └── ui/                      # Primitivos visuais estilo macOS (Sliders, Botões, Modais, GlassCard)
├── features/
│   ├── canvas/                  # Motor gráfico de alta performance (60/120fps)
│   │   ├── DrawingCanvas.tsx    # Gerencia os elementos <canvas> sobrepostos (Lineart, Cor, OnionSkin)
│   │   ├── brushes.ts           # Configurações e matemática dos 7 pincéis
│   │   ├── useCanvasEngine.ts   # Eventos de ponteiro/caneta, zoom/pan e pilha de Undo/Redo
│   │   └── types.ts             # Modelos de traço, camadas e coordenadas
│   ├── hud/                     # Sistema de interface flutuante personalizável
│   │   ├── HudManager.tsx       # Renderiza os widgets ativos sobre o canvas
│   │   ├── DraggablePanel.tsx   # Wrapper reutilizável com drag e animação spring (Motion)
│   │   └── widgets/
│   │       ├── BrushDock.tsx        # Dock dos 7 pincéis + sliders de ajuste fino
│   │       ├── TimelineBar.tsx      # Linha do tempo, reprodução (play/pause) e onion skin
│   │       ├── LayersPanel.tsx      # Controle de camadas (Lineart vs. Pintura IA)
│   │       ├── AiAssistantPanel.tsx # Seleção de frame referência, regras e botão de colorir
│   │       └── HudCustomizer.tsx    # Menu rápido para ligar/desligar widgets e presets
│   ├── ai-coloring/             # Comunicação com provedores de IA via BYOK
│   │   ├── apiClient.ts         # Montagem do payload (ref + lineart + prompt) e chamadas HTTP
│   │   ├── providers.ts         # Adaptadores para APIs externas
│   │   └── types.ts
│   └── settings/                # Configurações do aplicativo
│       └── ApiKeyDialog.tsx     # Gerenciamento seguro da API Key do usuário
├── stores/
│   ├── useHudStore.ts           # Posição (x, y), visibilidade e presets dos painéis do HUD
│   ├── useBrushStore.ts         # Pincel ativo (1 a 7), cor, tamanho, opacidade e estabilização
│   └── useProjectStore.ts       # Frames, estado da timeline, FPS e referência ativa
├── lib/
│   └── tauri-bridge.ts          # Funções tipadas para salvar projetos/preferências no backend Rust
└── App.tsx                      # Composição raiz: Canvas em tela cheia + HudManager flutuante
```

---

## 6. Diretrizes para IAs Assistentes (Regras de Código)
Ao gerar ou editar código neste projeto, siga obrigatoriamente:
1. **Respeite a estrutura de pastas:** Nunca coloque lógica de negócio ou desenho dentro de componentes visuais ou do `App.tsx`.
2. **Performance em primeiro lugar:** Nunca armazene coordenadas de cada pixel desenhado dentro de `useState` do React (use `useRef` e o contexto 2D do Canvas diretamente; atualize o Zustand apenas ao finalizar o traço para o histórico de Undo/Redo).
3. **Tipagem Estrita:** Todo código em TypeScript deve ser fortemente tipado, evitando `any`.
4. **Coesão Visual:** Utilize classes utilitárias do Tailwind CSS seguindo o padrão translúcido estilo macOS com suporte a `dark:`.
5.