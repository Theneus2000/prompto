# 🚀 Prompto — Atalhos Inteligentes & Expansão de Texto

<p align="center">
  <img src="icons/icon128.png" alt="Prompto Logo" width="128">
</p>

<p align="center">
  <strong>Extensão Chrome que transforma atalhos em textos completos automaticamente</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/versão-1.78-blue?style=for-the-badge" alt="Versão">
  <img src="https://img.shields.io/badge/manifest-v3-green?style=for-the-badge" alt="Manifest V3">
  <img src="https://img.shields.io/badge/licença-MIT-orange?style=for-the-badge" alt="Licença">
</p>

---

## 📋 Índice

- [Visão Geral](#-visão-geral)
- [Arquitetura](#-arquitetura)
- [Instalação](#-instalação)
- [Como Usar](#-como-usar)
- [Variáveis Inteligentes](#-variáveis-inteligentes)
- [Sistema de Plugins](#-sistema-de-plugins)
- [Temas](#-temas)
- [Gamificação](#-gamificação)
- [Estrutura do Projeto](#-estrutura-do-projeto)
- [Desenvolvimento](#-desenvolvimento)
- [Privacidade](#-privacidade)

---

## ✨ Visão Geral

O **Prompto** permite criar **atalhos de texto inteligentes**. Digite `/email` e ele expande para seu email completo, com formatação, variáveis dinâmicas, formulários interativos e integração com IA.

**Ideal para:**
- 👔 Profissionais de RH e Recrutamento
- 💼 Vendas e Suporte ao Cliente
- ✉️ Quem envia muitos emails repetitivos
- ⚡ Qualquer um que quer economizar tempo digitando

### Principais Recursos

| Recurso | Descrição |
|---------|-----------|
| ⚡ **Expansão Instantânea** | Digite `/atalho` + `Tab` → texto completo |
| 🧠 **180+ Variáveis Inteligentes** | Data, hora, clipboard, calculadora, formulários, IA |
| 📝 **Forms Interativos** | Crie formulários dentro dos snippets com `{{form:input\|nome\|Label}}` |
| 🤖 **Gemini IA** | Use `{{gemini:prompt}}` para gerar conteúdo com IA |
| 🎨 **25 Temas** | Midnight, Lavender, Dracula, Papel de Algodão, Dark Glass, etc. (cores OKLCH) |
| 🏆 **Gamificação** | 10 níveis com badges e recompensas visuais |
| 🔒 **100% Local** | Dados salvos no `chrome.storage.local`, zero coleta |
| 🖱️ **Picker Inteligente** | Menu de snippets ao digitar `/` |
| ❗ **Barra de Bangs** | `Ctrl+Space` em qualquer página (ou `!` + Espaço na barra de endereço) abre atalhos e links; com texto selecionado, oferece ações sobre CNPJ, CPF, CEP, datas e valores |
| ⏰ **Despertador** | Lembretes com som e aviso: `2h conferir retorno` na barra de bangs, botão direito "Lembrar disto em…" ou `{{lembrete:2h\|texto}}` num prompto |
| 🗂️ **Ficha do Cliente** | `{{ficha_cliente}}` busca clientes já consultados por nome ou CNPJ e insere os campos escolhidos |
| 🏛️ **Societário 360°** | Carimbos, Mesclador PDF, Central de Links e Backup geral (automático a cada 3 dias) |

---

## 🏗️ Arquitetura

O Prompto possui uma **arquitetura dual** (transição de monolítico para modular):

### Estrutura de Carregamento

```
manifest.json (Manifest V3)
  ├── content_scripts → locales.js → shared.js → content.js    ← LEGADO (4975 linhas)
  │                                        → src/content/index.js → Carrega módulos:
  │                                            ├── VariableProcessor.js  → Engine de variáveis
  │                                            ├── FormManager.js        → Forms modais
  │                                            ├── PickerUI.js           → Seletor de snippets
  │                                            └── TextExpander.js       → Orquestrador principal
  │
  ├── service_worker → src/background/index.js                     ← MODULAR
  │
  ├── action (popup) → popup.html
  │     ├── LEGADO: popup.js (4272 linhas)
  │     └── MODULAR: src/popup/index.js → PromptoBaseManager.js + PopupManager.js
  │
  └── dashboard.html
        ├── LEGADO: dashboard.js (5075 linhas)
        └── MODULAR: src/dashboard/index.js → PromptoBaseManager.js + DashboardManager.js
```

### Componentes Principais

| Módulo | Localização | Função |
|--------|-------------|--------|
| **VariableProcessor** | `src/modules/VariableProcessor.js` | Engine principal de processamento de variáveis |
| **TextExpander** | `src/modules/TextExpander.js` | Orquestrador: buffer de digitação, detecção de atalhos, expansão |
| **PickerUI** | `src/modules/PickerUI.js` | Dropdown de seleção de snippets com busca |
| **FormManager** | `src/modules/FormManager.js` | Sistema de formulários modais interativos |
| **FormulaWizard** | `src/modules/FormulaWizard.js` | Assistente visual de criação de fórmulas/variáveis |
| **PromptoBaseManager** | `src/core/PromptoBaseManager.js` | Classe base compartilhada entre popup e dashboard |
| **PopupManager** | `src/popup/PopupManager.js` | Gerenciador da janela popup |
| **DashboardManager** | `src/dashboard/DashboardManager.js` | Gerenciador do dashboard completo |
| **Variable Plugins** | `src/modules/variables/*.js` | Sistema modular de plugins de variáveis |

### Fluxo de Expansão

1. Usuário digita `/atalho` em qualquer campo de texto
2. **TextExpander** detecta o buffer e mostra o **PickerUI**
3. Usuário seleciona um snippet → **TextExpander** processa a expansão
4. **VariableProcessor** processa todas as variáveis (`{{DATA}}`, `{{input:}}`, etc.)
5. Variáveis interativas (`{{input:}}`, `{{calendario:}}`) abrem modais via **FormManager**
6. Texto final é inserido no campo ativo

---

## 📥 Instalação

### Chrome Web Store (Recomendado)

1. Acesse a [página do Prompto](https://chrome.google.com/webstore) na Chrome Web Store
2. Clique em **"Adicionar ao Chrome"**
3. Confirme a instalação

### Modo Desenvolvedor

1. Clone ou baixe o repositório
2. Abra `chrome://extensions/`
3. Ative o **"Modo do desenvolvedor"**
4. Clique em **"Carregar sem compactação"**
5. Selecione a pasta do projeto

---

## 🎮 Como Usar

### Criar Seu Primeiro Atalho

1. Clique no ícone 🚀 do Prompto
2. No campo **"Atalho"**, digite: `/ola`
3. No editor, digite: `Olá! Como posso ajudar?`
4. Clique em **"Salvar"**
5. Em qualquer campo de texto, digite `/ola` e pressione **Tab**

### Exemplo com Variáveis

```
Olá {{nomeDestinatario}},

Hoje é {{DATA:DD/MM/YYYY}} às {{HORA}}.

{{SAUDACAO}}!
```

**Resultado:**
```
Olá João,

Hoje é 21/07/2026 às 14:30.

Boa tarde!
```

### Atalhos de Teclado

| Atalho | Ação |
|--------|------|
| `Ctrl + Shift + Space` | Abrir Dashboard |
| `Ctrl + Space` | Abrir a barra de bangs (também aceita `2h texto` para criar um lembrete) |
| `!` + `Espaço` (barra de endereço) | Bangs e lembretes direto da barra do navegador |
| `/` + `Tab` | Expandir atalho |
| `Ctrl + Z` | Desfazer (no editor) |
| `Ctrl + Y` | Refazer (no editor) |

---

## 🧠 Variáveis Inteligentes

### Datas & Prazos

| Variável | Descrição |
|----------|-----------|
| `{{DATA:DD/MM/YYYY}}` | Data atual formatada |
| `{{DATA:+7_dias}}` | Data daqui 7 dias |
| `{{DATA:-1_meses}}` | Mês anterior |
| `{{DATA_EXTENSO}}` | Data por extenso |
| `{{HORA}}` | Hora atual |
| `{{diaSemana}}` | Dia da semana |
| `{{mesExtenso}}` | Mês atual por extenso |
| `{{MES_ANO_ATUAL}}` | Mês e ano (ex: Julho/2026) |
| `{{primeira_data}}` | 📅 **Seletor: Primeira Data** |
| `{{segunda_data}}` | 📅 **Seletor: Segunda Data** |
| `{{terceira_data}}` | 📅 **Seletor: Terceira Data** |
| `{{datecalc:input\|+14\|dias}}` | Data base + cálculo |
| `{{calendario:Label}}` | Seletor de data interativo |

### Contexto (Gmail)

| Variável | Descrição |
|----------|-----------|
| `{{nomeDestinatario}}` | Nome do destinatário |
| `{{assuntoEmail}}` | Assunto atual do email |
| `{{tratamento}}` | Caro/Cara/Prezados (automático) |

### Sistema

| Variável | Descrição |
|----------|-----------|
| `{{clipboard}}` | Conteúdo da área de transferência |
| `{{pageTitle}}` | Título da página atual |
| `{{pageURL}}` | URL da página atual |
| `{{selectedText}}` | Texto selecionado na página |
| `{{UUID}}` | ID único (UUID v4) |
| `{{lembrete:2h\|texto}}` | ⏰ Cria um lembrete ao expandir (não escreve nada no texto) |

### Interativas

| Variável | Descrição |
|----------|-----------|
| `{{input:Pergunta?}}` | Abre caixa de texto para o usuário digitar |
| `{{selecionar:A,B,C}}` | Menu dropdown com opções |
| `{{random:A\|B\|C}}` | Escolha aleatória entre opções |
| `{{contador:nome}}` | Contador incremental |

### Lógica & IA

| Variável | Descrição |
|----------|-----------|
| `{{calc:10+5}}` | Calculadora matemática |
| `{{se:cond\|true\|false}}` | Condicional |
| `{{se_vazio:var\|fallback}}` | Valor padrão se vazio |
| `{{gemini:prompt}}` | Geração por IA Gemini |

### Transformação de Texto

| Variável | Descrição |
|----------|-----------|
| `{{upper:texto}}` | MAIÚSCULAS |
| `{{lower:TEXTO}}` | minúsculas |
| `{{capitalize:texto}}` | Primeira letra maiúscula |
| `{{trim: texto }}` | Remove espaços extras |
| `{{repeat:texto\|3}}` | Repete N vezes |
| `{{replace:texto\|a\|b}}` | Substitui texto |

### Forms Interativos

| Variável | Descrição |
|----------|-----------|
| `{{form:input\|nome\|Label}}` | Campo de texto |
| `{{form:textarea\|desc\|Label}}` | Área de texto |
| `{{form:select\|A,B,C}}` | Dropdown |
| `{{form:checkbox\|Label}}` | Checkbox |
| `{{form:date\|data\|Label}}` | Seletor de data |
| `{{form:month\|mes\|Label}}` | Seletor de mês/ano |

### Dados do Usuário

| Variável | Descrição |
|----------|-----------|
| `{{userName}}` | Nome do usuário |
| `{{userEmail}}` | Email do usuário |
| `{{userPhone}}` | Telefone |
| `{{userCompany}}` | Empresa |
| `{{userRole}}` | Cargo |

---

## 🔌 Sistema de Plugins

O Prompto possui um sistema modular de plugins de variáveis em `src/modules/variables/`:

| Plugin | ID | Variáveis |
|--------|----|-----------|
| **DateVariablePlugin** | `date` | `{{data}}`, `{{hora}}`, `{{datecalc}}`, `{{calendario}}` |
| **CalcVariablePlugin** | `calc` | `{{calc:expressão}}` |
| **TextVariablePlugin** | `text` | `{{upper}}`, `{{lower}}`, `{{capitalize}}`, `{{trim}}`, `{{repeat}}`, `{{replace}}` |
| **DateSlotPlugin** | `dateslot` | `{{primeira_data}}`, `{{segunda_data}}`, `{{terceira_data}}` |

### Criar um Novo Plugin

```javascript
const _Base = (typeof VariablePlugin !== 'undefined'
    ? VariablePlugin
    : require('./VariablePlugin').VariablePlugin)

class MeuPlugin extends _Base {
    constructor() {
        super('meu-plugin', 'Meu Plugin', '1.0.0')
    }

    getDefinitions() {
        return [
            { text: '{{minha_var}}', description: 'Descrição', category: 'Minha Categoria' }
        ]
    }

    handles(variableName) {
        return ['minha_var'].includes(variableName)
    }

    process(template, context = {}, resolve) {
        return template.replace(/\{\{minha_var\}\}/g, 'valor')
    }
}

// Registrar no index.js:
// Adicionar MeuPlugin ao array plugins e ao module.exports
```

---

## 🎨 Temas

25 temas usando cores OKLCH:

| Tema | Visual |
|------|--------|
| 🌙 **Midnight** | Escuro padrão, roxo sutil |
| ☀️ **Snow** | Claro, neve fresca |
| 🪻 **Lavender** | Roxo lavanda elegante |
| 🌅 **Sunset** | Laranja + magenta |
| 🌲 **Emerald** | Verde floresta |
| 🤖 **Cyber** | Azul/Ciano elétrico |
| 🌹 **Rose** | Vermelho veludo |
| 👾 **Synthwave** | Rosa neon retrô |
| ☕ **Coffee** | Marrom caramelo |
| 📟 **Terminal** | Verde Matrix |
| 💿 **Platinum** | Cinza metálico |
| 🧛 **Dracula** | Escuro clássico roxo/rosa |
| 🌊 **Oceanic** | Azul oceano |
| 📜 **Vintage** | Tons envelhecidos |
| 🌃 **Noite Iluminada** | Noturno com luzes da cidade |
| 🎉 **Carnaval** | Cores vibrantes |
| 💐 **Bouquet** | Floral |
| 🌷 **Rose Garden** | Rosa jardim |
| 🍯 **Creme** | Claro, creme quente |
| 📄 **Papel de Algodão** | Claro, papel |
| 💎 **Seda Perolada** | Claro, perolado |
| 🏺 **Argila Branca** | Claro, argila |
| 🧵 **Linho Fino** | Claro, linho |
| ☁️ **Nevoeiro** | Cinza suave |
| 🧊 **Dark Glass** | Escuro com vidro fosco |

---

## 🏆 Gamificação

| Nível | Nome | Caracteres |
|-------|------|------------|
| 1 | 🚀 Start | 0 |
| 2 | ⚡ Turbo | 1.200 |
| 3 | 🔥 Fast | 6.000 |
| 4 | 💪 Speed | 18.000 |
| 5 | 🤖 Bot | 54.000 |
| 6 | 🧠 Ninja | 120.000 |
| 7 | ⚙️ Pro | 360.000 |
| 8 | 💎 Elite | 1.440.000 |
| 9 | 🔮 Master | 4.320.000 |
| 10 | 👑 Lenda | 12.960.000 |

---

## 📁 Estrutura do Projeto

```
E:\prompto_extension\
├── manifest.json              # Config Manifest V3
├── content.js                 # Content script LEGADO (4975 linhas)
├── background.js              # Background LEGADO (não carregado)
├── popup.html                 # Popup HTML + CSS inline
├── popup.js                   # Popup LEGADO (4272 linhas)
├── dashboard.html             # Dashboard HTML + CSS inline
├── dashboard.js               # Dashboard LEGADO (5075 linhas)
├── shared.js                  # Utilitários compartilhados
├── locales.js                 # Traduções i18n
├── smart_variables.json       # Catálogo de variáveis (466 linhas)
├── CHANGELOG.md               # Histórico de versões
│
├── src/                       # Arquitetura MODULAR
│   ├── background/index.js    # Service worker modular
│   ├── content/index.js       # Content script modular
│   ├── popup/index.js         # Popup modular entry
│   ├── dashboard/index.js     # Dashboard modular entry
│   │
│   ├── core/
│   │   └── PromptoBaseManager.js  # Classe base (i18n, temas, storage)
│   │
│   ├── config/
│   │   ├── variables.json     # Definições de variáveis
│   │   ├── themes.json        # 11 temas OKLCH
│   │   └── gamification.json  # Níveis e recompensas
│   │
│   └── modules/
│       ├── VariableProcessor.js   # Engine de variáveis (694 linhas)
│       ├── TextExpander.js        # Orquestrador de expansão
│       ├── PickerUI.js            # UI do seletor de snippets
│       ├── FormManager.js         # Gerenciador de formulários
│       ├── FormulaWizard.js       # Assistente de fórmulas
│       └── variables/             # Plugins de variáveis
│           ├── VariablePlugin.js      # Classe base + Registry
│           ├── DateVariablePlugin.js   # Data/Hora
│           ├── CalcVariablePlugin.js   # Calculadora
│           ├── TextVariablePlugin.js   # Texto
│           ├── DateSlotPlugin.js       # ⭐ Datas personalizadas
│           └── index.js               # Registro de plugins
│
├── _locales/                  # Traduções (6 idiomas)
├── icons/                     # Ícones da extensão
├── quill/                     # Editor Quill.js
└── NivelDesenho/              # Badges de gamificação
```

---

## 🛠️ Desenvolvimento

### Stack Tecnológica

| Tecnologia | Uso |
|------------|-----|
| Chrome Manifest V3 | Plataforma de extensão |
| JavaScript (ES6+) | Toda a lógica |
| OKLCH | Sistema de cores perceptualmente uniformes |
| Quill.js | Editor de texto rich text |
| Shadow DOM | Isolamento de estilos |
| Web Storage API | `chrome.storage.local` para dados |

### Arquivos Chave para Modificação

| O que quer fazer | Arquivo(s) |
|-----------------|------------|
| Adicionar nova variável simples | `src/modules/VariableProcessor.js` (switch `getVariableValue`) |
| Adicionar nova variável função | `src/modules/VariableProcessor.js` (switch `applyFunction`) |
| Criar novo plugin de variável | `src/modules/variables/NovoPlugin.js` + registrar em `index.js` |
| Modificar temas | `src/config/themes.json` + `shared.js` |
| Modificar níveis | `src/config/gamification.json` |
| Modificar UI do popup | `popup.html` (CSS) + `src/popup/PopupManager.js` |
| Modificar expansão | `src/modules/TextExpander.js` |
| Adicionar tradução | `_locales/{idioma}/messages.json` |

### Debugging

- **Logs**: A extensão usa `console.log` com emojis (`🔌`, `📦`, `✅`) para facilitar a leitura
- **Content Script**: Abra o console da página (F12) onde o Prompto está ativo
- **Service Worker**: `chrome://extensions` → Prompto → "Service Worker" (link azul)
- **Storage**: `chrome.storage.local` pode ser inspecionado no painel "Application" do DevTools

---

## 🔒 Privacidade

- ✅ **Dados 100% locais**: Tudo salvo no `chrome.storage.local`
- ✅ **Zero coleta**: Nenhum dado enviado para servidores externos
- ✅ **Sem rastreamento**: Sem analytics, sem cookies, sem trackers
- ✅ **Código aberto**: Todo o código pode ser auditado
- ℹ️ **Exceção**: `{{gemini:prompt}}` envia o prompt para a API Gemini (apenas se configurado)
- ℹ️ **Emoji animado**: no Gmail e no Outlook web, o GIF é carregado do servidor do Google, por você e por quem recebe o e-mail

---

## 📜 Licença

Distribuído sob licença MIT. Veja `LICENSE` para mais informações.

Emojis animados: [Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/), © Google, licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (reduzidos e convertidos para GIF).

---

<p align="center">
  <strong>Feito com ❤️ para produtividade</strong>
</p>

<p align="center">
  <a href="https://chrome.google.com/webstore">⭐ Avalie na Chrome Web Store</a>
</p>
