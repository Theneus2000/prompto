---
name: Prompto
description: Expansor de fragmentos de texto para Chrome — cockpit noturno, dark-first, sem backend.
colors:
  bg-abyss: "#0c0e14"
  surface-glass: "rgba(22, 26, 38, 0.45)"
  surface-solid: "#131722"
  surface-subtle: "rgba(255, 255, 255, 0.02)"
  text-bright: "#f1f3f9"
  text-muted: "#7e869e"
  text-faint: "#8b93ad"
  border-hairline: "rgba(255, 255, 255, 0.06)"
  border-ghost: "rgba(255, 255, 255, 0.035)"
  primary-confidence: "#2563eb"
  primary-deep: "#1d4ed8"
  primary-hover: "#3b82f6"
  primary-soft: "rgba(37, 99, 235, 0.12)"
  secondary-expansion: "#10b981"
  accent-highlight: "#38bdf8"
  danger: "#ef4444"
typography:
  display-hero:
    fontFamily: "Outfit, 'Plus Jakarta Sans', sans-serif"
    fontSize: "80px"
    fontWeight: 700
    lineHeight: 1
  display:
    fontFamily: "Outfit, 'Plus Jakarta Sans', sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.2
  headline:
    fontFamily: "Outfit, 'Plus Jakarta Sans', sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Outfit, 'Plus Jakarta Sans', sans-serif"
    fontSize: "13px"
    fontWeight: 700
    letterSpacing: "0.5px"
  body:
    fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "'Plus Jakarta Sans', sans-serif"
    fontSize: "12.5px"
    fontWeight: 500
  body-lg:
    fontFamily: "'Plus Jakarta Sans', sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Plus Jakarta Sans', sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.2px"
rounded:
  micro: "2px"
  control-sm: "4px"
  chip: "5px"
  sm: "6px"
  md: "10px"
  segment: "12px"
  lg: "16px"
  pill: "20px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "14px"
  lg: "22px"
components:
  button-primary:
    backgroundColor: "{colors.primary-confidence}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "11px 20px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-muted}"
    typography: "{typography.label}"
    rounded: "4px"
    padding: "6px 10px"
  card-surface:
    backgroundColor: "{colors.surface-glass}"
    textColor: "{colors.text-bright}"
    rounded: "{rounded.lg}"
    padding: "22px"
  input-field:
    backgroundColor: "{colors.surface-solid}"
    textColor: "{colors.text-bright}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
  chip-toolbar:
    backgroundColor: "rgba(255, 255, 255, 0.02)"
    textColor: "{colors.text-muted}"
    typography: "{typography.label}"
    rounded: "5px"
    padding: "5px 9px"
---

# Design System: Prompto

## Overview

**Creative North Star: "O Cockpit Noturno"**

O Prompto é o painel de quem trabalha no escuro porque está concentrado. A interface
não existe para ser admirada: ela existe para que um profissional que redige o mesmo
texto vinte vezes por dia encontre o instrumento certo sem procurar. Isso significa
densidade legítima — muita informação, pouca celebração — sobre um fundo quase preto
onde só o que importa acende.

A profundidade vem do vidro, não da sombra: superfícies translúcidas, bordas de um
fio de cabelo (alpha 0,035 a 0,06) e realce reservado ao acento. A personalidade do
produto aparece nos detalhes que só ele tem — o nível conquistado, o tema desbloqueado,
o Societário 360° — nunca na decoração do container.

O sistema é dark-first por convicção, mas convive com 23 temas (incluindo claros, como
Papel de Algodão e Linho Fino). O que se preserva entre eles não é a cor: é a gramática
de borda fina, vidro discreto, tipografia apertada e hierarquia curta.

**Key Characteristics:**
- Fundo abismo `#0c0e14` com realce radial azul de 6% no topo — nunca plano, nunca claro.
- Bordas ultra-finas; a borda é um sussurro, não um contorno.
- Vidro translúcido (`blur(20px) saturate(180%)`) como material de superfície.
- Tipografia apertada e curta: Outfit nos títulos, Plus Jakarta Sans no corpo.
- Densidade de cockpit: estatísticas, editor e lista coexistem em 800px sem folga.
- Cor é função: azul é ação, verde é expansão, ciano é conquista.

## Colors

Uma paleta de asas: neutro frio domina, e três acentos aparecem raramente, cada um com
um papel semântico fixo.

### Primary
- **Azul Confiança** (`#2563eb`): a ação que compromete — salvar, confirmar, o botão
  primário em gradiente 135° até `#1d4ed8`. Aparece também como halo de 6% no topo do
  fundo e como borda de 20% no card de seção. É a única cor que pode ocupar um botão cheio.

### Secondary
- **Verde Expansão** (`#10b981`): tudo que mede uso — contador de expansões, barras de
  progresso, o heatmap de atividade. É a cor da recompensa por ter escrito.

### Tertiary
- **Ciano de Realce** (`#38bdf8`): conquista e destaque — badge de nível, link "Obter
  Chave", porcentagem de progresso, e o anel de foco de todo elemento interativo.

### Neutral
- **Abismo** (`#0c0e14`): fundo da aplicação. Todo o resto flutua sobre ele.
- **Vidro de Superfície** (`rgba(22, 26, 38, 0.45)`): cards e containers. Recebe um
  gradiente vertical de 180° por cima, de `rgba(22,26,38,0.6)` a `rgba(16,20,30,0.75)`.
- **Sólido de Superfície** (`#131722`): inputs, selects e superfícies que precisam de opacidade.
- **Sussurro de Superfície** (`rgba(255, 255, 255, 0.02)`): blocos de estatística, fundo de snippet.
- **Texto Claro** (`#f1f3f9`): títulos e conteúdo. ~15:1 sobre o abismo.
- **Texto Suave** (`#7e869e`): rótulos secundários e metadados. ~5,3:1 sobre o abismo.
- **Texto Tênue** (`#8b93ad`): o menor texto permitido, ainda legível. ~6,3:1 sobre o abismo.
- **Borda Fio de Cabelo** (`rgba(255, 255, 255, 0.06)`): divisórias e inputs em repouso.
- **Borda Fantasma** (`rgba(255, 255, 255, 0.035)`): a borda padrão de card. Quase invisível de propósito.
- **Perigo** (`#ef4444`): apenas em mensagens de erro e confirmações destrutivas.

### Temas
O produto tem **23 temas** (Midnight, Snow, Lavender, Sunset, Emerald, Cyber, Rose,
Synthwave, Coffee, Terminal, Matrix Hacker, Portal Dourado, Platinum, Dracula, Oceanic,
Vintage, Noite Iluminada, Carnaval, Rose Garden, Creme, Papel de Algodão, Seda Perolada,
Argila Branca, Linho Fino, Nevoeiro, Dark Glass). Cada tema **substitui o conjunto de
tokens acima pela própria paleta**, declarada em `oklch(...)` dentro do código de temas.

A paleta documentada nesta seção é o **padrão dark** (Midnight). Ela é a referência de
contraste e de papel semântico; um tema pode mudar o valor, mas não o papel — verde
continua sendo expansão, ciano continua sendo conquista. Dois temas (Matrix Hacker em
LVL 7 e Portal Dourado em LVL 8) são desbloqueados por nível.

### Named Rules
**The One Voice Rule.** Em qualquer tela, no máximo um elemento pode carregar o Azul
Confiança em preenchimento cheio. A raridade do azul é o que faz o botão "Salvar Prompto"
ser encontrado sem esforço.

**The Honest Color Rule.** Cor que mede dado precisa vir de dado real. O verde do heatmap
é calculado sobre o máximo do período; se não há dado, a célula fica neutra em 5% — nunca
verde de enfeite.

## Typography

**Display Font:** Outfit (com `'Plus Jakarta Sans'` e `sans-serif` como fallback)
**Body Font:** Plus Jakarta Sans (com `-apple-system`, `BlinkMacSystemFont`, `'Segoe UI'`)
**Label/Mono Font:** Plus Jakarta Sans para rótulos; fonte monoespaçada do sistema para
chaves de API e eixos numéricos.

**Character:** Duas faces geométricas e sem serifa, ambas auto-hospedadas em `vendor/`.
Outfit carrega a autoridade — aparece em títulos de seção, números de estatística e
badges. Plus Jakarta Sans faz o trabalho de leitura, com excelente desempenho em
tamanhos pequenos, o que sustenta a densidade do sistema.

### Hierarchy
- **Display** (700, 20px, 1.2): títulos de página no dashboard. Raro no popup.
- **Title** (700, 13px, tracking 0.5px): títulos de seção e de card. Frequentemente
  precedidos de um emoji funcional (`⚡ NOVO PROMPTO`, `🔍 BUSCA RÁPIDA`) — o emoji é
  parte do rótulo, não decoração opcional.
- **Body** (400, 13.5px, 1.5): conteúdo do editor Quill e texto de snippet.
- **Label** (600, 11px, tracking 0.2px): rótulos, botões da toolbar, metadados, eixos.
  11px é o piso absoluto — nada funcional fica abaixo disso.

### Named Rules
**The 11px Floor Rule.** Nenhum texto funcional — botão, rótulo, nav, célula, eixo —
fica abaixo de 11px. O sistema já violou isso com textos de 7px a 9px em eixos e badges;
esses valores estão sendo corrigidos, não replicados.

**The Emoji-As-Label Rule.** Quando um rótulo tem emoji, o emoji é o ícone do rótulo e
deve ser `aria-hidden`, com o texto ao lado dando o nome acessível.

## Layout

O popup é um painel fixo de **800px** de largura (o teto do Chrome) com altura mínima de
800px. Três faixas verticais: cabeçalho, faixa de estatísticas, e área principal em duas
colunas (`1fr 380px` — editor à esquerda, busca e lista à direita).

A faixa de estatísticas é um grid de três colunas (`1fr 0.8fr 2.2fr`) com 10px de
padding vertical: progresso, resumo e atividade ocupam a menor altura possível, porque
o espaço pertence ao editor.

O dashboard troca o painel por uma página inteira: sidebar fixa de ícones à esquerda e
grid de conteúdo (`1fr 380px`) com editor e lista lado a lado.

**Ritmo:** 4px entre elementos irmãos apertados, 8px dentro de um grupo, 14px entre
grupos, 22px de padding interno de card. O popup não tem breakpoint — ele é 800px e
ponto; o dashboard colapsa a coluna da lista (`element-ocultavel`) em telas estreitas.

### Named Rules
**The Editor Owns The Space Rule.** Em qualquer superfície, o editor recebe a coluna
maior e a lista a menor. Nunca o inverso: o usuário abre o Prompto para escrever, não
para catalogar.

## Elevation & Depth

Profundidade é vidro e borda, não sombra. As superfícies são translúcidas sobre o abismo,
separadas por bordas de alpha quase nulo. A sombra aparece como resposta a estado —
hover, foco, elevação temporária — nunca como decoração em repouso.

O container do conteúdo usa `blur(20px) saturate(180%)`. O card de seção é a exceção
que carrega sombra estrutural, porque é a superfície de trabalho principal.

### Shadow Vocabulary
- **Ambiente sutil** (`0 4px 20px -2px rgba(0, 0, 0, 0.35)`): hover de card e elementos flutuantes.
- **Estrutural de card** (`0 8px 30px -4px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(37, 99, 235, 0.08)`): o card de seção, em repouso.
- **Elevado** (`0 16px 48px rgba(0, 0, 0, 0.6)`): apenas modais e galerias (temas).

### Named Rules
**The Neutral Shadow Rule.** Toda sombra é preta. Halos cromáticos de offset zero
(`box-shadow: 0 0 Npx rgba(37,99,235,...)`) existem em três pontos do código legado e
estão em retirada — eles datam a interface e competem com o Azul Confiança.

**The Flat-At-Rest Rule.** Superfícies são planas em repouso. Sombra e movimento são
resposta a hover, foco ou estado ativo.

## Shapes

Raio médio e consistente: 6px no pequeno (botão, input, chip), 10px no médio (bloco de
estatística, gaveta), 16px nos cards. Pílula de 20px para badges de nível, toggles e
segmentos — a pílula é a forma da conquista e do estado ligado.

Todo card de seção tem borda fantasma de 1px e, por baixo, um anel de 1px em azul 8%.
Inputs e selects usam 6px e fundo sólido, nunca transparente, para que o texto digitado
tenha contraste garantido.

### Named Rules
**The No Nested Card Rule.** Card dentro de card não existe. Hierarquia se faz com
espaço, tipografia e divisória — não com containers empilhados.

## Components

### Buttons
- **Shape:** levemente arredondado (6px no primário, 4px no fantasma, 5px nos chips).
- **Primary:** gradiente 135° de Azul Confiança para `#1d4ed8`, texto branco, 11px 20px
  de padding, 12.5px/600, tracking 0.3px. É o único botão de preenchimento cheio.
- **Hover / Focus:** o primário ganha estado `loading` com spinner; o foco é um anel de
  2px em Ciano de Realce com offset de 2px, em todos os botões.
- **Ghost:** transparente, borda fantasma, texto Suave, 6px 10px — usado em ações de
  backup e utilitárias.
- **Ícone:** quadrado de 30px, transparente, borda fantasma, 6px de raio. Usado no
  cabeçalho (expandir, 360°, tema).

### Chips
- **Style:** fundo de 2% branco, borda de 5% branco, 5px de raio, 11px, texto Suave.
- **State:** chips de inserção rápida (`👤 Nome`, `📅 Data`, `📋 Clip`) são ações, não
  filtros — não têm estado selecionado. Chips de variável avançada vivem em painel
  recolhível no dashboard.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** Vidro de Superfície com gradiente vertical por cima.
- **Shadow Strategy:** estrutural de card (ver Elevation & Depth).
- **Border:** fantasma de 1px, com anel azul de 8% por baixo.
- **Internal Padding:** 22px (14px quando o card é de lista, no painel direito).

### Inputs / Fields
- **Style:** fundo Sólido de Superfície (`#131722`), borda fio de cabelo, 6px de raio,
  padding de 10px 14px, 12.5px.
- **Focus:** anel de 2px em Ciano de Realce. Nunca apenas mudança de cor de borda.
- **Error / Disabled:** validação é preventiva — `maxlength` no atalho (20) e no grupo
  (50); o limite de 50.000 caracteres do editor vira `warning` em 70% e `danger` em 90%.

### Navigation
- **Popup:** cabeçalho com marca à esquerda e ações à direita, sem navegação estrutural.
- **Dashboard:** sidebar de ícones (🏠 📈 360° 🎁), 100% de altura, fundo
  `rgba(13, 16, 24, 0.95)`. Cada item é um link com `aria-label`, e o emoji interno é
  `aria-hidden` — ícone sozinho não é nome acessível.

### Badge de Nível (componente assinatura)
- Pílula de 20px, fundo `primary-soft` (12% azul), borda de 20% azul, texto em Ciano de
  Realce, 10-11px/600, tracking 0.4px. Mostra nível e título (`Nv 7 • Mestre`). É o
  único lugar onde gamificação e identidade se encontram na interface — e é por isso
  que alguns temas só são desbloqueados nele (LVL 7, LVL 8).

### Heatmap de Atividade (componente assinatura)
- Grid de 31 colunas, células de 26px de altura, 3px de gap, 2px de raio.
- Cinco níveis: neutro 5% (zero) e quatro tons de Verde Expansão (25%, 45%, 70%, 100%).
- Todo nível é calculado sobre o máximo do período; célula sem dado é neutra.
- `role="img"` com `aria-label` descritivo, e total do período em `aria-live`.

## Do's and Don'ts

### Do:
- **Do** usar 11px como piso absoluto para qualquer texto funcional.
- **Do** dar foco visível a tudo: anel de 2px em `{colors.accent-highlight}` com offset 2px.
- **Do** manter contraste mínimo de 4,5:1 em texto — `--text-faint` é `#8b93ad` (~6,3:1), não o antigo `#50566e` (2,66:1).
- **Do** derivar rótulos de constantes compartilhadas (`PromptoShared.MAX_CHARS`), nunca de números digitados no HTML.
- **Do** reservar o Azul Confiança para uma única ação dominante por tela.
- **Do** respeitar `prefers-reduced-motion` com alternativa que preserve a mudança de estado.
- **Do** marcar emoji decorativo com `aria-hidden` e dar `aria-label` ao controle que o contém.

### Don't:
- **Don't** empilhar card dentro de card; use espaço, tipografia ou divisória.
- **Don't** animar `width`, `height`, `max-height`, `padding` ou `margin` — use `transform`, `opacity` ou `grid-template-rows`.
- **Don't** usar halo cromático de offset zero como realce; sombra é neutra.
- **Don't** desenhar gráfico, contador ou medidor que não leia dado real.
- **Don't** duplicar um componente entre popup e dashboard com classes e rótulos diferentes — o usuário aprende uma vez só.
- **Don't** aplicar `letter-spacing` acima de 0.05em em texto corrido; tracking largo é para rótulo curto em caixa alta.
- **Don't** apontar para CDN de fonte ou ícone: tudo é auto-hospedado em `vendor/`.
