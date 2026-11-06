# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Profissional que escreve muito texto repetitivo: advogado, contador, analista societário,
suporte e vendas. Ele está no meio do expediente, dentro de um sistema de terceiros
(e-mail, CRM, ERP, chat, editor de documento na web), digitando pela enésima vez um texto
que já escreveu. O trabalho dele é **produzir aquele texto inteiro em uma tacada**, sem
sair do campo onde está, sem abrir outra ferramenta.

Ele não é um entusiasta de produtividade nem um desenvolvedor. Não quer aprender sintaxe:
quer digitar `/email` e ver o parágrafo aparecer.

## Product Purpose

Prompto é um expansor de fragmentos de texto para o Chrome. O usuário cadastra atalhos
(`/email`, `/pix`) associados a um conteúdo — que pode ser texto puro ou HTML formatado,
com variáveis vivas — e o conteúdo é inserido no campo onde ele está digitando.

Sucesso significa: o usuário para de redigitar. A métrica disso aparece no produto como
número de expansões e caracteres economizados, e é celebrada por um sistema de níveis.

## Positioning

O que nenhum concorrente genérico (Text Blaze, Espanso, atalhos nativos do SO) pode
afirmar honestamente é **a combinação**, num único produto sem backend:

1. **Variáveis vivas e fórmulas visuais** — `{{cnpj:...}}` e `{{cep:...}}` consultam APIs
   públicas, `{{datecalc:input|+14|dias}}` abre um seletor e calcula, `{{gemini:...}}`
   chama um modelo. Não é colar texto: é computar no momento da expansão.
2. **Gamificação com desbloqueio real** — níveis por uso, XP, e temas que só existem
   a partir de um LVL (Matrix Hacker em LVL 7, Portal Dourado em LVL 8). O uso do
   produto é o próprio jogo.
3. **Ferramentas societárias integradas (Societário 360°)** — carimbos e mesclador de PDF
   dentro da mesma extensão. Nenhum expansor de texto genérico tem isso, e é o que ancora
   o produto no nicho jurídico-contábil brasileiro.

## Operating Context

- A superfície de uso real não é a extensão: é **o campo de texto de outro site**. O
  content script roda em `<all_urls>`, em todos os frames, e a UI é isolada por Shadow DOM.
- A superfície de cadastro é o **popup** (painel de 800px) e o **dashboard** (página
  inteira, atalho `Ctrl/Cmd+Shift+Space`).
- Há também `analytics.html` (progresso) e `s360.html` (ferramentas societárias).
- O usuário alterna entre popup e dashboard ao longo do dia — os dois precisam ensinar
  o mesmo padrão.
- O service worker do MV3 é encerrado e reiniciado pelo Chrome a qualquer momento; nada
  de estado em memória.

## Capabilities and Constraints

Confirmado no código (evidência de repositório):

- **Sem backend.** Todo dado do usuário vive em `chrome.storage.local`. Quota de 10 MB
  (sem permissão `unlimitedStorage`). Backup é export/import de JSON, com alarme de
  backup automático.
- **Limite de 50.000 caracteres por fragmento**, imposto no popup e no dashboard e agora
  derivado de uma única constante compartilhada (`PromptoShared.MAX_CHARS`).
- **Sem bundler, sem gerenciador de pacotes.** JS e CSS puros, carregados descompactados,
  em ordem, por `<script>`/`<link>`. Não existe build.
- **CSP rígido `script-src 'self'`** — nenhum `onclick` inline, nenhum `<script>` inline
  (a única exceção é o theme-boot, que roda antes da imposição da CSP).
- Chamadas externas: API do Gemini (somente se o usuário configurar uma chave),
  `brasilapi.com.br` (CNPJ) e `viacep.com.br` (CEP).
- Arquivos grandes de UI são legados e vivos (`content.js`, `popup.js`, `dashboard.js`);
  parte de `src/` é código morto aspiracional. Antes de mudar comportamento, confirmar
  qual arquivo é realmente carregado.

## Brand Commitments

- Nome: **Prompto**. Fragmento de texto chama-se **prompto**.
- **Seis idiomas**: pt-BR, en-US, es-ES, de-DE, uk-UA, pt-PT — por `locales.js`
  (não por `_locales/`, que só alimenta `__MSG_*` do manifest). Todo texto visível
  precisa de `data-i18n`, senão fica em português.
- **Nada de CDN.** Fontes (Plus Jakarta Sans, Outfit) e ícones (Font Awesome) são
  auto-hospedados em `vendor/`. Reintroduzir `fonts.googleapis.com` ou `cdnjs` quebra
  o funcionamento offline e o pacote da loja.
- Voz: portugues brasileiro, direto, com humor leve. Terminologia própria que é marca:
  **Fiscal de Letrinhas** (o limite de caracteres), **Agilson** (assistente de
  formatação), **Fórmula Mágica**, **Societário 360°**.
- Identidade visual: sistema v4.0 minimalista, dark-first, glassmorphism discreto,
  23 temas. Não é um redo visual — é o sistema incumbente.

## Evidence on Hand

- Repositório é a evidência: `manifest.json`, `popup.html`, `dashboard.html`,
  `dashboard-inline.css`, `baseline.css`, `locales.js`, `content.js`, `src/`.
- **Não existe**: depoimento de cliente, benchmark comparativo, número de usuários,
  case de uso, material de imprensa. Nada disso deve ser fabricado em trabalho futuro.

## Product Principles

1. **A interface não mente.** Nenhum número, rótulo ou gráfico na tela pode estar
   dessincronizado do comportamento real. Se não há dado, não há gráfico.
2. **O trabalho do usuário é sagrado.** Nada do que ele digitou pode sumir por um
   clique fora, um reload ou um popup fechado.
3. **Um padrão só.** Popup, dashboard e analytics ensinam a mesma coisa do mesmo jeito.
   Duplicar componente é duplicar o custo de aprendizado do usuário.
4. **Sem servidor, sem dependência.** O produto funciona offline, com assets locais, e
   o dado do usuário nunca sai da máquina dele.
5. **O nicho é o fosso.** Societário, CNPJ e CEP são brasileiros e específicos — é onde
   um expansor genérico não alcança.

## Accessibility & Inclusion

Meta estabelecida nesta sessão: **WCAG AA**. Contraste mínimo de 4,5:1 para texto
(o token `--text-faint` foi elevado de 2,66:1 para ~6,3:1), foco visível em todos os
elementos interativos (`:focus-visible`), `aria-label` em controles só-ícone e
`aria-live` em contadores e alertas. Respeitar `prefers-reduced-motion`.
