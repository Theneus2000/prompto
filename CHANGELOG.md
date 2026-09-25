# 📋 Changelog

Todas as alterações notáveis deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/lang/pt-BR/).

---

## [1.49] - 2026-09-23

### 🔄 Mudanças

- Versão atualizada para 1.49
- **Modelo Gemini corrigido**: o padrão era `gemini-1.5-flash`, família já desligada pela Google — todo `{{gemini:...}}` falhava. Agora `gemini-3.5-flash`, com catálogo único em `PromptoShared.GEMINI_MODELS` (`shared.js`) espelhado no `<select>` do popup; `sanitizeGeminiModel()` migra quem já tinha `1.5-flash` salvo no storage. `gemini-2.5-flash` (desliga em 16/10/2026) continua disponível, mas não é o padrão
- **Correção nos modelos 3.x**: `popup.js` e `dashboard.js` enviavam `temperature`, parâmetro rejeitado pela família Gemini 3 — agora só é enviado em modelos anteriores
- **Consulta de CNPJ e CEP centralizada no service worker**: cadeia de fallback com timeout de 8s por provedor — CNPJ: OpenCNPJ → Minha Receita → BrasilAPI; CEP: ViaCEP → BrasilAPI v2. As 8 chamadas diretas espalhadas por `content.js`, `popup.js` e `dashboard.js` passam agora por `PromptoShared.lookupCNPJ` / `lookupCEP`, eliminando a triplicação e permitindo trocar provedor em um lugar só
- **IA on-device do Chrome**: o código usava `window.ai.createTextSession()`, API removida do Chrome — nunca gerava resposta local. Substituída pela API atual `LanguageModel`, agora tentada antes da nuvem também em `{{gemini:...}}` (`callGeminiAPI`), com `AbortSignal` e timeout para não travar a expansão. Quando a IA local não está disponível, cai na API paga sem aviso
- **Novas variáveis de consulta**: `{{cotacao:USD}}` (com `|venda`, `|compra`, `|data`, `|hora`, `|fonte`), `{{ptax:USD}}` e `{{clima:São Paulo}}` (com `|temp`, `|max`, `|min`, `|condicao`, `|cidade`). Câmbio usa a PTAX oficial do BACEN com fallback para AwesomeAPI; `{{ptax:}}` é estritamente oficial. Clima usa Open-Meteo (licença CC BY 4.0, uso não-comercial). Ambas com cache curto em memória e sem travar a expansão em caso de falha

## [1.48] - 2026-09-22

### 🔄 Mudanças

- Versão atualizada para 1.48
- **Heatmap de atividade honesto**: `popup.html` tinha 161 linhas de grid estático com opacidades verdes falsas e um toggle Entrada/Saída sem função; substituído por container real renderizado por `renderActivityChart()` a partir de `dailyStats`. Célula sem dado agora fica neutra
- **Autosave de rascunho**: rascunho salvo em `chrome.storage.local` com debounce de 600ms (dispara no `text-change` do Quill e nos inputs), restaurado ao carregar o editor e limpo após `saveDQE()`
- **Contraste e acessibilidade**: `--text-faint` de `#50566e` (2,66:1) para `#8b93ad` (~6,3:1); anel de foco `:focus-visible` de 2px em `--accent`; `prefers-reduced-motion` no popup e no analytics; `aria-label` nos seletores de idioma e na nav do dashboard, `aria-hidden` em emojis decorativos, `aria-live` no contador e no status de rascunho
- **Rótulos corrigidos**: limite exibido de 10.000 para 50.000 caracteres; `#expansionCount` agora recebe `expansionCount` (era `charsSaved`); versão lida de `chrome.runtime.getManifest()` em vez de "v1.37" cravado
- **Limite centralizado**: `PromptoShared.MAX_CHARS` e `charLimitLabel()` em `shared.js` como fonte única do limite de caracteres

## [1.47] - 2026-09-22

### 🔄 Mudanças

- Versão atualizada para 1.47
- **Atalho S360 no popup**: botão `360°` adicionado ao header do popup (ao lado de ⤢), abrindo `s360.html` em nova aba; título traduzido nos 6 idiomas (`s360_title`)

## [1.46] - 2026-09-21

### 🔄 Mudanças

- Versão atualizada para 1.46
- **S360 incluído no pacote Chrome Web Store**: módulo Societário 360° (`src/s360/`) agora corretamente empacotado no ZIP para upload
- **Script de empacotamento**: `package-chrome-store.ps1` criado com fix para separador `\\` do Windows, garantindo que caminhos aninhados (`src/s360/...`) entrem no ZIP com `/`
- Ícones `icons/icon16/32/48/128.png` explicitamente incluídos (excluindo arquivos obsoletos da pasta `icons/`)

## [1.37] - 2026-09-13

### 🔄 Mudanças

- Versão atualizada para 1.37
- **Performance de abertura**: popup muito mais rápido e fluido
  - Editor Quill carregado sob demanda (lazy), fora do caminho crítico de abertura
  - Lista de Prompto renderizada antes do editor, com `DocumentFragment` e delegação de eventos
  - Leituras de `chrome.storage.local` consolidadas em uma única chamada no boot
  - Skeleton de carregamento no popup
- **Dashboard**: CSS inline (~125 KB) extraído para `dashboard-inline.css`; Quill em lazy-load
- **Analytics**: nova página leve `analytics.js` (com `defer`) em vez do monólito de 268 KB
- **Content script**: removido MutationObserver sem efeito; detecção de mudança de URL reformulada (eventos + polling); bloco Gmail só executa com o picker visível
- **Background**: menu de contexto criado apenas em install/update; removida reagenda duplicada do backup

### 🗑️ Removido

- Assets órfãos não referenciados removidos do pacote (`promocao/`, `icons/icon33.png`, `icons/old .png`)

## [1.36.2] - 2026-09-04

### 🔄 Mudanças

- Versão atualizada para 1.36.2

## [1.34.2] - 2026-08-17

### 🔄 Mudanças

- Versão atualizada para 1.34.2 (necessário para upload na Chrome Web Store — 1.34.1 já estava publicada)
- Pacote CWS corrigido: `analytics.html` agora incluído no ZIP (era referenciado pelo nav do dashboard, mas faltava no pacote)

## [1.34.1] - 2026-08-16

### 🔄 Mudanças

- Versão atualizada para 1.34.1

## [1.34.0] - 2026-08-14

### ✨ Adicionado

- **Grupo de Emojis "Escritório"** - Nova categoria no picker de emojis (popup e dashboard)
  - 54 emojis organizados por sub-tema: Documentos & Arquivos, Comunicação, Agenda & Tempo, Trabalho & Negócios, Produtividade & Sucesso, TI & Equipamento
  - Posicionado como primeiro grupo fixo (logo após "Recentes")
  - Migração automática da ordem de categorias para usuários existentes (executa uma única vez)
  - Emojis novos incluídos na busca por nome

### 🔄 Mudanças

- Versão atualizada para 1.34.0

## [1.32.0] - 2026-07-21

### ✨ Adicionado

- **Format Painter (Pincel de Formatação)** - Plugin `quill-editor-format-painter` v1.0.2 integrado ao editor
  - Selecione um texto formatado → clique no ícone de pincel → selecione o destino
  - Copia formatação inline (negrito, itálico, cor, tamanho) e block (header, lista, alinhamento)
  - Botão visível em popup e dashboard
- **Toolbar Expandida** - Novas opções de formatação no Quill editor
- **Dark Glass Theme** - Novo tema escuro estilo vidro jateado baseado no Midnight (🧊 Sandblasted Glass)
  - Fundo escuro azul noturno com superfícies ultra transparentes (~35% opacity)
  - Efeito vidro intenso: backdrop-filter blur(50px) + saturate(250%)
  - Reflexo vítreo sutil via gradiente diagonal na background
  - Bordas quase invisíveis (12% opacidade) para integração vítrea total
  - Headers: H1, H2, H3
  - Cores: foreground (cor da fonte) e background (realce)
  - Listas: ordenada, bullet, checklist
  - Alinhamento: esquerda, centro, direita, justificado
  - Blocos: blockquote, code block
  - Indentação: aumentar/diminuir
  - Subscrito/Sobrescrito
  - Link e Clean (remover formatação)

### 🔄 Mudanças

- Versão atualizada para 1.32.0
- Preparado para publicação na Chrome Web Store

## [1.31.0] - 2026-07-21

### ✨ Adicionado

- **beforeinput: Expansão Instantânea** - Interceptação do evento `beforeinput` com `inputType: 'insertText'` para detectar o espaço após um trigger ANTES de ser inserido
  - Expansão acontece sem o trailing space e sem delay de 50ms
  - `handleBeforeInput()` escaneia o texto antes do cursor e expande no momento exato em que o trigger é completado
  - Fallback: o `handleInput()` existente continua funcionando para todos os outros casos

### 🔄 Mudanças

- **Quill Editor atualizado para v2.0.3** - Substituído o Quill v1.3.7 (2017) pelo v2.0.3 (2024)
  - Chamadas `quill.getSelection(true)` corrigidas para `quill.getSelection()` (API `true` removida no v2.0)
  - Editor mantém a mesma funcionalidade: toolbar, snow theme, dangerouslyPasteHTML, insertText
- Versão atualizada para 1.31.0

## [1.30.1] - 2026-07-21

### 🐛 Corrigido

- **Inserção abaixo da assinatura no Gmail** - Correção no fluxo de inserção do `content.js`
  - `expandTextWithFormatting`: agora sempre refoca o elemento contentEditable antes de inserir (não apenas quando há variáveis customizadas)
  - `expandInContentEditableWithOptions`: quando não há seleção ativa, tenta restaurar a posição via `findTriggerRange` com `triggerPos` antes de recorrer ao fallback
  - `fallbackInsertWithOptions`: tenta localizar o gatilho no DOM para inserir na posição correta; como último recurso, insere antes da assinatura do Gmail (`.gmail_signature`) em vez do final do conteúdo

### 🔄 Mudanças

- Versão atualizada para 1.30.1

## [1.30.0] - 2026-07-21

### ✨ Adicionado

- **3 Novas Variáveis de Data** - `{{primeira_data}}`, `{{segunda_data}}`, `{{terceira_data}}`
  - Cada variável abre um calendário visual interativo com mês/ano e grid de dias
  - Ideal para snippets com múltiplos prazos (contratos, cronogramas, formulários)
  - Registradas no sistema modular de plugins (`DateSlotPlugin`)
  - Adicionadas ao VariableProcessor legado para compatibilidade imediata
  - Documentadas no Smart Variables Pack (aba 📅 Datas & Prazos)
- **README.md atualizado** - Documentação completa da arquitetura, variáveis, plugins e estrutura do projeto

### 🔄 Mudanças

- Sistema de plugins modulares (`src/modules/variables/`) expandido para 4 plugins
- Content script legado atualizado com suporte às novas variáveis de data

## [1.26.0] - 2026-02-27

### ✨ Adicionado

- **Arquitetura Modular** - Refatoração completa da estrutura do código
  - Nova pasta `src/` com organização profissional
  - `PromptoBaseManager` - Classe base que elimina duplicação entre popup e dashboard
  - Módulos independentes: `VariableProcessor`, `FormManager`, `PickerUI`, `TextExpander`
- **Configurações Externalizadas** - Constantes movidas para arquivos JSON
  - `src/config/themes.json` - Cores dos 11 temas
  - `src/config/gamification.json` - Níveis e thresholds
  - `src/config/variables.json` - Definições de variáveis
- **Sistema de Build Moderno** - Vite configurado para desenvolvimento e produção
  - Hot reload durante desenvolvimento
  - Code splitting e minificação automática
  - Source maps para debug
- **Testes Unitários** - Suite de testes com Vitest
  - Testes para `VariableProcessor` (variáveis de data, cálculos, formatação)
  - Testes para `PromptoBaseManager` (compressão, idiomas, gamificação)
- **TypeScript Ready** - Configuração inicial para migração gradual
  - `tsconfig.json` configurado
  - Tipagens do Chrome adicionadas
- **Documentação** - Novos arquivos de documentação
  - `PRD.md` - Product Requirements Document completo
  - `MIGRATION.md` - Guia de migração para a nova arquitetura

### 🔄 Mudanças

- Estrutura de diretórios reorganizada (código antigo preservado para compatibilidade)
- Versão sincronizada em todos os arquivos

### 🐛 Corrigido

- Versões desatualizadas nos arquivos de tradução

---

## [1.25.41] - 2026-02-19

### ✨ Adicionado

- **Variável Calendário Interativo** - Nova variável `{{calendario:Label}}` que abre um calendário visual estilo Google Calendar para seleção de datas
- **CSS do Calendário** - Estilos completos para o widget de calendário no Shadow DOM

### 🐛 Corrigido

- **Erro de sintaxe no content.js** - Corrigida chave extra na função `getGmailRecipientName()` que impedia a extensão de carregar
- **Código de fallback desalinhado** - Corrigida indentação do código de fallback de destinatários

---

## [1.25.39] - 2026-02-12

### ✨ Adicionado

- **Backup Automático** - Sistema de backup automático configurável (diário, semanal ou dias específicos)
- **5 Novos Temas** - Papel Algodão, Seda Perolada, Argila Branca, Linho Fino e Nevoeiro
- **Restauração de Backups** - Interface para visualizar e restaurar backups automáticos

### 🐛 Corrigido

- **Temas não ativavam** - Corrigida falta de classes CSS na remoção (lavender, noite_iluminada, carnaval)
- **Temas iguais** - Redesenhados temas claros com personalidades visuais distintas
- **Cores dos temas** - Cada tema agora tem paleta de cores única e identificável

---

## [1.25.36] - 2026-02-11

### ✨ Adicionado

- **Forms Interativos** - Crie formulários dentro dos snippets (`{{form:input|nome|placeholder}}`, `{{form:select|op1,op2}}`, `{{form:checkbox|label}}`, `{{form:date|data|label}}`, `{{form:textarea|campo|placeholder}}`)
- **Undo/Redo no Editor** - Ctrl+Z para desfazer, Ctrl+Y ou Ctrl+Shift+Z para refazer
- **Drag & Drop** - Reordene snippets arrastando com o mouse
- **Legendary Mode** - Tema dourado exclusivo ao atingir nível 10 com borda animada
- **Galeria de Temas no Dashboard** - Interface visual para escolher entre 11 temas
- **Tooltips Explicativos** - Dicas detalhadas ao passar o mouse nos botões
- **shared.js** - Módulo compartilhado com funções comuns entre popup e dashboard
- **CSS de Drag & Drop** - Estilos visuais para reordenação

### 🎨 Melhorado

- Refatoração de código para eliminar duplicação entre popup.js e dashboard.js
- Performance otimizada com debounce e lazy loading
- Acessibilidade aprimorada com tooltips descritivos

### 🔧 Corrigido

- Sincronização de temas entre Popup e Dashboard
- Estabilidade do contador de caracteres

---

## [1.25.0 - 1.25.35] - 2026-01 a 2026-02

### ✨ Adicionado

- Fiscal de Letrinhas - Contador de caracteres em tempo real com barra de progresso
- Rei do Alfinete - Fixar snippets favoritos no topo da lista
- Galeria de Temas no Popup - 11 temas premium com OKLCH
- Auto-Switch Dia/Noite - Troca automática de tema baseada no horário
- Botão "Entendi" Premium - Design aprimorado nos modais
- Assistente de Busca - `Shift+Ctrl+Space` para busca rápida
- Funções avançadas: `{{contains}}`, `{{round}}`, `{{randomNum}}`, `{{calc}}`
- Condicionais: `{{if:condição}}...{{else}}...{{endif}}`
- Novas variáveis: `{{tratamento}}`, `{{title}}`, `{{initials}}`, `{{random:A|B|C}}`

### 🎨 Melhorado

- Design do editor com toolbar moderna
- Micro-interações (hover effects, loading states)
- Animações de count-up nos números
- Sistema de undo/redo visual no botão salvar

---

## [1.21.0 - 1.24.0] - 2025-12 a 2026-01

### ✨ Adicionado

- Integração Gemini AI - `{{gemini:prompt}}`
- 11 temas completos com OKLCH
- Sistema de compressão de dados (40% economia)
- Sistema de Fallback: `{{se_vazio:var|padrão}}`
- Variáveis de repetição: `{{data:valor}}` e `{{=data}}`
- Sanitização de HTML aprimorada
- Gamificação com 10 níveis
- Celebrations de level-up

### 🎨 Melhorado

- Shadow DOM para isolamento total
- Detecção anti-URL (não abre picker em datas/URLs)
- Performance do picker de sugestões

---

## [1.20.0] - 2025-11

### ✨ Adicionado

- Dashboard em tela cheia (`Ctrl+Shift+Space`)
- Sistema de estatísticas e analytics
- Gráfico de atividade semanal
- Contador de tempo economizado
- Sistema de backup manual
- Import/Export de snippets

### 🎨 Melhorado

- UI/UX completamente redesenhada
- Glassmorphism design system
- Animações suaves em 60fps

---

## [1.10.0 - 1.19.0] - 2025

### ✨ Adicionado

- Variáveis de contexto Gmail: `{{nomeDestinatario}}`, `{{assuntoEmail}}`
- Variáveis de sistema: `{{clipboard}}`, `{{pageTitle}}`, `{{pageURL}}`
- Transformadores: `{{MAIUSCULO}}`, `{{MINUSCULO}}`
- Cores em OKLCH: `#FF0000:Texto Colorido#`
- Destaque: `==Texto Destacado==`
- Formatação: `*Negrito*`, `_Itálico_`
- Tabelas: `[TABLE: Col1, Col2 | Val1, Val2]`

### 🎨 Melhorado

- Suporte multilíngue (pt-BR, en, es)
- Detecção automática de idioma
- Correções de compatibilidade Gmail

---

## [1.0.0 - 1.9.0] - 2025

### ✨ Adicionado

- Lançamento inicial
- Expansão de texto básica
- Editor Quill.js integrado
- Sistema de grupos/pastas
- Sistema de busca
- Snippets padrão de exemplo
- Sons de notificação (Web Audio API)

---

## 📊 Estatísticas do Projeto

| Versão | Features | Linhas de Código |
|--------|----------|------------------|
| 1.0.0 | 5 | ~5.000 |
| 1.10.0 | 15 | ~15.000 |
| 1.20.0 | 25 | ~50.000 |
| 1.32.0 | 42+ | ~80.000 |

---

## 🎯 Próximas Versões (Roadmap)

### [1.26.0] - Planejado
- [ ] Import/Export CSV
- [ ] Criptografia de API Keys
- [ ] Tour interativo para novos usuários
- [ ] Testes automatizados (Jest/Puppeteer)

### [1.27.0] - Planejado
- [ ] Sistema de plugins/extensions
- [ ] Integração com mais IAs (Claude, GPT-4)
- [ ] Snippets compartilháveis por link

### [2.0.0] - Futuro
- [ ] Colaboração em tempo real
- [ ] Mobile app companion
- [ ] Marketplace de packs comunitários

---

## 📝 Notas de Versão

### Convenções
- **MAJOR** - Mudanças incompatíveis com versões anteriores
- **MINOR** - Novas funcionalidades (backward compatible)
- **PATCH** - Correções de bugs e melhorias menores

### Categorias
- ✨ `Added` - Novas funcionalidades
- 🎨 `Changed` - Mudanças em funcionalidades existentes
- 🔧 `Fixed` - Correções de bugs
- ⚠️ `Deprecated` - Funcionalidades obsoletas
- 🗑️ `Removed` - Funcionalidades removidas
- 🔒 `Security` - Melhorias de segurança

---

*Última atualização: 23/09/2026 - v1.49*
