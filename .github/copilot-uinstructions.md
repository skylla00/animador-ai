# Especificação de Arquitetura — Software de Animação 2D Assistido por IA

## 1. Visão Geral do Produto

Software desktop leve, rápido e minimalista de animação 2D quadro a quadro, inspirado na fluidez e organização do macOS e na agilidade direta de fluxos integrados (sem troca de contexto ou exportação externa).

- **Diferencial Principal:** O animador desenha e pinta o Frame 1 (referência), define regras de estilo/iluminação, desenha apenas a *lineart* dos frames seguintes e a IA colore automaticamente cada quadro mantendo a consistência visual.
- **Modelo de IA (BYOK - Bring Your Own Key):** O usuário insere sua própria *API Key* nas configurações. Todo o processamento pesado de IA ocorre na nuvem, mantendo o aplicativo leve em qualquer computador e com custo zero de servidor.

---

## 2. Roadmap de Desenvolvimento (Fases do Projeto)

O desenvolvimento segue uma abordagem iterativa e incremental, construindo e validando cada camada antes de avançar para a próxima:

1. **Fase 1 — MVP de Software de Desenho:** Motor gráfico em `<canvas>` a 60/120fps, traço fluido, sistema de camadas (*Lineart* vs. *Color*), histórico de *Undo/Redo* e implementação dos 7 pincéis essenciais.
2. **Fase 2 — Sistema de Animação Quadro a Quadro:** Gerenciamento de múltiplos frames em sequência, *Timeline* funcional, reprodução (*Play/Pause* com controle de FPS) e *Onion Skin*.
3. **Fase 3 — Interface Visual Minimalista (Estilo macOS):** Substituição da interface básica de testes pelo layout definitivo com superfícies limpas, duas barras retráteis personalizáveis e suporte a Tema Claro/Escuro.
4. **Fase 4 — Integração com IA (BYOK):** Tela de configuração segura da *API Key* e pipeline assíncrono que envia o Frame de Referência + *Lineart* atual para colorização automática na camada inferior.
5. **Fase 5 — Polimentos Finais:** Menu inicial de projetos, persistência local via Rust (Tauri), atalhos de teclado globais e exportação de vídeo/sequência de imagens.

---

## 3. Stack Tecnológica

- **Core Desktop:** Tauri v2 (Backend em Rust + WebView nativo do sistema para mínimo consumo de RAM e inicialização instantânea).
- **Frontend:** React + TypeScript (Strict Mode).
- **Estilização & Animações:** Tailwind CSS (estética macOS limpa, bordas sutis, superfícies sólidas, suporte a Tema Claro e Escuro) + Motion para transições suaves de retração/expansão das barras.
- **Gerenciamento de Estado:** Zustand (estado leve e isolado para barras retráteis, timeline e ferramentas).
- **Motor de Desenho:** HTML5 `<canvas>` nativo manipulado via `useRef` (fora do ciclo de re-renderização do React para garantir 60/120fps no traço).

---

## 4. Regras de Ouro de Design & UX

1. **Estética macOS Limpa (Sem Vidro Fosco):** Superfícies sólidas e bem definidas, hierarquia visual clara, bordas finas (`1px`), cantos arredondados suaves, tipografia limpa e zero poluição visual.
2. **Layout Retrátil e Focado:**
   - O Canvas ocupa `100vw` x `100vh` como área principal de trabalho.
   - Interface organizada em **duas barras retráteis** (ex: barra de ferramentas/pincéis e barra de timeline/camadas/IA) que podem ser recolhidas para modo foco total e ter seus atalhos/botões reordenados ou trocados conforme a necessidade.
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

## 5. Fluxo Técnico de Animação e Pintura IA

1. **Separação Estrita de Camadas por Frame:**
   - **Camada Superior (`Lineart`):** Traço original do artista. **Nunca** é alterado ou sobrescrito pela IA.
   - **Camada Inferior (`Color / AI Paint`):** Recebe a pintura gerada pela IA (ou pintura manual), permitindo ajustes livres sem danificar o desenho original.
   - **Onion Skin:** Renderização semitransparente dos frames anterior e posterior para guiar o movimento.
2. **Pipeline de Colorização por Referência:**
   - **Inputs enviados para a API:** Imagem do Frame de Referência (colorido) + Imagem do Frame Atual (apenas *lineart*) + Regras textuais curtas do usuário (ex: *"luz vindo da esquerda, paleta vibrante"*).
   - **Execução Assíncrona:** Disparada em segundo plano sem travar o Canvas (o artista pode continuar desenhando enquanto a IA processa).

---

## 6. Arquitetura de Pastas (`src/`)

Organização estrita por domínio (*Feature-Driven Design*). Arquivos pequenos, coesos e com responsabilidade única:

```text
src/
├── components/
│   └── ui/                      # Primitivos visuais e controles da interface
│       ├── BrushToolButton.tsx  # Botão de seleção do pincel
│       ├── Button.tsx           # Primitivo de botão reutilizável
│       ├── ColorPickerButton.tsx # Seletor de cor ativa
│       ├── FillToolButton.tsx   # Ferramenta de preenchimento
│       ├── HandToolButton.tsx   # Ferramenta de navegação/arrasto
│       ├── HoverPopover.tsx     # Popover acionado por interação
│       ├── LayerPanel.tsx       # Painel de criação e gerenciamento de camadas
│       ├── Modal.tsx            # Primitivo de janela modal
│       ├── SelectToolButton.tsx # Ferramenta de seleção
│       ├── Slider.tsx           # Controle deslizante reutilizável
│       └── SurfacePanel.tsx     # Superfície visual dos painéis
├── features/
│   ├── canvas/                  # [Fase 1] Motor gráfico de alta performance (60/120fps)
│   │   ├── DrawingCanvas.tsx    # Renderiza as camadas <canvas> e a área de desenho
│   │   ├── brushes.ts           # Presets e matemática dos pincéis
│   │   ├── selection.ts         # Utilitários de seleção e transformação
│   │   ├── types.ts             # Tipos de pontos e traços do canvas
│   │   ├── useCanvasEngine.ts   # Coordena eventos, camadas, histórico e ferramentas
│   │   ├── useDrawingTool.ts    # Desenha traços e aplica o preenchimento
│   │   ├── useHistory.ts        # Gerencia Undo/Redo
│   │   ├── useSelectionTool.ts  # Gerencia seleção e recorte
│   │   └── useViewport.ts       # Controla zoom e navegação da área de desenho
│   ├── workspace/               # [Fases 2 & 3] Estrutura das duas barras retráteis e painéis integrados
│   │   ├── WorkspaceLayout.tsx  # Coordena o Canvas em tela cheia + as duas barras retráteis
│   │   ├── RetractableBar.tsx   # Componente base retrátil com slots customizáveis de botões
│   │   └── panels/
│   │       ├── BrushPanel.tsx       # Seleção dos 7 pincéis + sliders de ajuste fino
│   │       ├── TimelinePanel.tsx    # Linha do tempo, reprodução (play/pause) e onion skin
│   │       ├── LayersPanel.tsx      # Controle de camadas (Lineart vs. Pintura IA)
│   │       └── AiAssistantPanel.tsx # Seleção de frame referência, regras e botão de colorir
│   ├── ai-coloring/             # [Fase 4] Comunicação com provedores de IA via BYOK
│   │   ├── apiClient.ts         # Montagem do payload (ref + lineart + prompt) e chamadas HTTP
│   │   ├── providers.ts         # Adaptadores para APIs externas
│   │   └── types.ts
│   └── settings/                # [Fases 4 & 5] Configurações e gerenciamento de projetos
│       ├── ApiKeyDialog.tsx     # Gerenciamento seguro da API Key do usuário
│       └── StartMenuDialog.tsx  # Menu iniciar (novo projeto, recentes e configurações de canvas)
├── stores/
│   ├── useWorkspaceStore.ts     # Estado de retração das barras e ordem/troca dos botões
│   ├── useBrushStore.ts         # Pincel ativo (1 a 7), cor, tamanho, opacidade e estabilização
│   └── useProjectStore.ts       # Frames, estado da timeline, FPS e referência ativa
├── lib/
│   └── tauri-bridge.ts          # Funções tipadas para salvar projetos/preferências no backend Rust
├── App.tsx                      # Composição raiz da interface e das ferramentas
├── main.tsx                     # Inicialização do React e montagem da aplicação
└── vite-env.d.ts                # Tipagens do ambiente Vite
