# 📋 Changelog

Todas as alterações notáveis deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/lang/pt-BR/).

---

## [1.78] - 2026-12-18

### 🐛 Corrigido

- **Emoji animado para quem recebe o e-mail.** O GIF ia embutido na mensagem, formato que muitos programas de e-mail não mostram. Agora vai como link para a imagem pública do Google (Noto Animated Emoji). Para o GIF aparecer, é preciso internet.

---

## [1.77] - 2026-12-16

### ✨ Adicionado

- **Emojis animados.** Nova aba "Animados" no seletor de emojis, com 53 opções. O emoji escolhido entra no prompto como `{{emoji:🚀}}` e, ao expandir no Gmail ou no Outlook web, sai animado. Nos outros lugares, sai o emoji normal. Funciona sem internet.

### 🔄 Alterado

- **Seletor de emojis refeito**, no popup e no painel: categorias em uma lista lateral com nome, no lugar da faixa que precisava ser arrastada, e cores que seguem o tema escolhido.
- **Busca de emojis mais precisa:** ignora acentos, procura também pelo nome da categoria e mostra só o que combina com a busca.

### 🐛 Corrigido

- Esc fecha só o seletor de emojis, sem fechar o editor ou o popup junto.
- O emoji entra na posição do cursor, e o foco volta para o editor.
- Sem emojis recentes, o seletor abre na primeira categoria com emojis, e não em uma aba vazia.

---

## [1.76] - 2026-12-10

### 📝 Documentação

- README atualizado: Despertador, barra de bangs (`Ctrl+Space` e `!` na barra de endereço), Ficha do Cliente e Societário 360° na lista de recursos; contagem de variáveis (180+) e de temas (25), com a tabela completa de temas; variável `{{lembrete:2h|texto}}`.
- Sem mudanças de código em relação à 1.75.

---

## [1.75] - 2026-12-10

### ✨ Adicionado

- **Despertador (⏰ lembretes).** Para quando você termina uma tarefa e precisa voltar depois para ver o resultado. Na hora marcada o Prompto avisa, toca um som e pode reabrir a página certa.
  - **Barra de bangs (`Ctrl+Space`):** digite `2h conferir retorno`, `30m`, `1h30 SPED` ou `14:30 reunião` e aperte Enter. `timer 30` também vale (30 minutos).
  - **Barra de endereço:** `!` + Espaço + `2h conferir retorno`. Guarda a aba atual para reabrir.
  - **Botão direito em qualquer página:** "⏰ Lembrar disto em…" → 15 min, 30 min, 1 h, 2 h, 4 h ou outro horário. Usa o texto selecionado (ou o título da página) e guarda o link.
  - **Num prompto:** `{{lembrete:2h|Verificar protocolo}}` cria o lembrete ao expandir, sem escrever nada no texto. Se a expansão for cancelada, o lembrete não é criado.
  - **Página do Despertador** (botão ⏰ no popup): criar, ver a contagem, adiar (+15 min) e cancelar.
  - **Ícone da extensão** mostra quanto falta para o próximo (`45m`, `1h30`) e `!` quando um está tocando.
  - **Aviso com visual novo:** a notificação do Windows traz um cartão escuro com o horário em destaque, a tarefa e o site, mais os botões **OK** (fecha) e **Soneca 15 min**; clicar na notificação abre a página. Ative as notificações na página do Despertador.
  - **Cartão do Prompto:** sem notificações (ou se você escolher este estilo em "Estilo do aviso"), abre um cartão no canto superior direito com relógio animado, horário grande, a página guardada e os botões OK, Abrir página e Soneca 5/15/30 min. Atalhos: Enter ou Esc = OK, A = abrir, S = soneca. Botão "Testar aviso" para ver como fica. Som ligável/desligável.
  - **Acabamento do cartão:** entrada em sequência (relógio → horário → tarefa → botões), anéis que pulsam por alguns segundos e param, cor de alerta no cartão inteiro quando o lembrete está atrasado, ícones desenhados no lugar de emojis, botões que "afundam" ao clicar e teclas de atalho desenhadas. O título da janela mostra o horário e a tarefa (aparece na barra de tarefas e no Alt+Tab).
  - **Soneca até amanhã:** 5 min, 15 min, 1 h ou **Amanhã 09:00**.
  - **Som novo:** carrilhão de 3 notas no lugar do bipe. Se ninguém responder, toca de novo mais baixo depois de 1 e de 3 minutos; OK, Soneca ou Abrir param as repetições.
  - Lembretes vencidos com o navegador fechado aparecem como "Atrasado" assim que ele abre. Limite: 1 minuto a 7 dias.

### 🔧 Técnico

- Permissão `notifications` como **opcional** (pedida só ao clicar em "Ativar notificações do sistema"), para a atualização não desativar a extensão de quem já usa.

---

## [1.74] - 2026-11-30

### 🐛 Corrigido

- **Campo "Grupo" sem sugestões no popup.** O Chrome não abre a lista nativa (`<datalist>`) dentro do popup de extensões, então ao criar um prompto os grupos existentes não apareciam. Agora o campo tem lista própria, no popup e no painel: abre ao entrar no campo, filtra enquanto você digita (sem acento), e aceita ↑↓, Enter, Esc e clique. O Esc fecha só a lista, sem fechar o editor.

---

## [1.73] - 2026-11-30

### ✨ Adicionado

- **Barra contextual (Ctrl+Space com texto selecionado).** Selecione um dado em qualquer página e aperte `Ctrl+Space`: em vez dos bangs, a barra mostra ações para aquele dado, com o resultado já calculado ao lado de cada uma. Sem nada selecionado, a barra continua igual.
  - **CNPJ** (dígito verificador conferido): abrir a ficha do cliente, formatar, só números, razão social, endereço e consulta completa.
  - **CPF**: formatar, só números e mascarar (`***.456.789-**`). CPF ou CNPJ com dígito errado aparece marcado como "dígito não confere".
  - **Chave de NF-e/CT-e (44 dígitos)**: resumo, número, série, CNPJ do emitente, emissão e UF.
  - **CEP**: endereço completo, cidade/UF e código IBGE.
  - **Valor** (`1.900,00`, `R$ 1.900,00`, `1900`): por extenso, valor + extenso, moeda, número por extenso, INSS e IRRF da tabela do ano.
  - **Data**: por extenso, formato de ata, dia da semana, +N dias úteis (pergunta o N, aceita negativo), próximo dia útil e se é feriado; para datas passadas, também tempo até hoje, aviso prévio se avisado hoje, fim da experiência e férias.
  - **Texto comum**: MAIÚSCULAS, minúsculas, Primeira Letra Maiúscula (mantém "da", "de", "e"…), sem acentos e limpar espaços.
  - `Enter` substitui a seleção, `Shift+Enter` insere logo depois, `Ctrl+C` copia, `Tab` alterna para os bangs e `Esc` fecha devolvendo a seleção. O `Ctrl+Z` do campo desfaz a troca. Em texto que não dá para editar (site da Receita, página comum), a ação copia o resultado.
  - Os cálculos usam as mesmas funções das variáveis (`{{extenso:}}`, `{{inss:}}`, `{{avisoprevio:}}`…), então a barra e os promptos sempre dão o mesmo resultado. Só as consultas de CNPJ e CEP usam a internet, e apenas quando escolhidas.

---

## [1.72] - 2026-11-30

### ✨ Adicionado

- **Ficha do cliente — `{{ficha_cliente}}`.** Crie um prompto (ex.: `/cliente`) com essa variável. Ao expandir, abre uma busca por **nome do cliente ou CNPJ**; escolhido o cliente, aparece a ficha com CNPJ, razão social, nome fantasia, endereço, CEP, município/UF, CNAE principal, data de abertura, situação, natureza jurídica, capital, sócios, regime, porte, telefone e e-mail. Você marca os campos, escolhe o formato (**Rótulo: valor** ou **Só o valor**) e clica em **Inserir** — o texto entra onde estava o gatilho. Também dá para **Copiar**.
  - **Busca pelo nome, sem rede:** todo CNPJ consultado (na ficha ou em qualquer `{{cnpj:...}}`) fica salvo localmente. Na próxima vez, digitar "aurora" já acha a Padaria Aurora. A busca ignora acentos e a ordem das palavras. Na primeira vez de cada cliente, use o CNPJ.
  - `{{ficha_cliente:12.345.678/0001-90}}` abre direto a ficha daquele CNPJ.
  - A ficha lembra os campos e o formato da última vez, e mostra a data da última consulta com o botão **Atualizar**. Se a consulta falhar, os dados salvos continuam disponíveis.
  - Teclado: ↑↓ navega, Espaço marca, Enter insere, Esc cancela a expansão.
  - Os clientes salvos (até 300, os usados há mais tempo saem primeiro) e as preferências entram no **Backup geral**, numa seção nova **Clientes**.

---

## [1.71] - 2026-11-30

### 🎨 Alterado

- **Barra de bangs sem animação de abertura.** Ela é aberta por `Ctrl+Space` muitas vezes por dia, então agora aparece instantaneamente, sem o fade e a subida.
- **Picker de autocomplete sem animação.** O `slideUpFade` reiniciava a cada gatilho digitado. A troca de item selecionado ficou em 80ms (`background-color`/`border-color`) para acompanhar as setas sem atraso.
- **Fim do `transition: all`.** As 114 ocorrências no popup, dashboard, analytics, welcome, S360, carimbos e content script passaram a animar só propriedades que não causam layout (`color`, `background-color`, `border-color`, `box-shadow`, `transform`, `opacity`, `filter`, `fill`, `stroke`).

---

## [1.70] - 2026-11-19

### ✨ Adicionado

- **Variáveis de documentos e prazos** (nova aba **📜 Documentos & Prazos** no seletor). Tudo é calculado na própria extensão, sem rede, por `PromptoShared.processarVariaveisDocumentos()` no `shared.js`. O content script chama essa função antes das variáveis repetíveis.
  - **Extenso**: `{{extenso:1.500,00}}` → "mil e quinhentos reais". Modos `|valor` ("R$ 1.500,00 (mil e quinhentos reais)"), `|numero` (sem moeda) e `|feminino` ("duzentas", para quotas e ações). Aceita `R$ 1.500,00`, `1500,5`, `1500.50` e `{{input:...}}`.
  - **Datas por extenso**: `{{data_ata}}` → "Aos dezoito dias do mês de novembro do ano de dois mil e vinte e seis". `{{data_por_extenso}}` → "dezoito de novembro de dois mil e vinte e seis". As duas aceitam uma data, `{{input:...}}` ou `{{calendario:...}}`.
  - **Dias úteis**: `{{diautil:5}}` (com as opções `|proximo`, `|anterior`, `|MM/AAAA` e `|sabado`), `{{ultimo_dia_util}}`, `{{proximo_dia_util}}`, `{{proximo_dia_util:DATA}}` (prorroga o vencimento), `{{dia_util_anterior:DATA}}` (antecipa), `{{dias_uteis:DATA|+15}}` / `{{dias_uteis:+15}}` e `{{feriado}}`.
  - **Feriados nacionais calculados localmente** (`feriadosNacionais()`), no critério bancário/ANBIMA: os fixos de lei, Consciência Negra a partir de 2024, Carnaval (segunda e terça), Sexta-feira Santa e Corpus Christi, pela data da Páscoa. Feriados estaduais e municipais não entram.
- **CNPJ societário**: `{{cnpj.socios}}`, `{{cnpj.socios_nomes}}`, `{{cnpj.administradores}}`, `{{cnpj.capital}}`, `{{cnpj.capital_extenso}}`, `{{cnpj.natureza}}` (com código, ex.: "206-2 – Sociedade Empresária Limitada") e `{{cnpj.data_situacao}}`. A consulta completa `{{cnpj:...}}` ganhou as linhas **Natureza Jurídica** e **Capital Social**. `PromptoShared.cnpjCampoSocietario()` lê os dois formatos do QSA e do capital: `QSA` com capital em texto no OpenCNPJ, `qsa` com capital numérico no Minha Receita e na BrasilAPI.
- `{{cep.ibge}}`, que já funcionava, agora aparece nas sugestões e no catálogo.
- **Variáveis de RH e fiscal** (nova aba **👥 RH & Fiscal**). São calculadas localmente por `PromptoShared._variavelRHFiscal()`, e as datas aceitam `DD/MM/AAAA`, `{{input:...}}` ou `{{calendario:...}}`.
  - **Aviso prévio proporcional**: `{{avisoprevio:ADMISSÃO|DATA_DO_AVISO}}` → "51 dias — de 19/11/2026 a 08/01/2027". São 30 dias mais 3 por ano completo, até 90 (Lei 12.506/2011), e a contagem começa no dia seguinte ao aviso (Súmula 380 do TST). Campos `|dias`, `|inicio` e `|termino`.
  - **Experiência**: `{{experiencia:ADMISSÃO}}` dá o fim dos 45 dias e da prorrogação até 90. `{{experiencia:ADMISSÃO|30}}` dá o fim de um período de N dias. O dia da admissão conta como o 1º.
  - **Férias**: `{{ferias:ADMISSÃO}}` dá o último período aquisitivo completo e a data-limite de concessão. Campos `|aquisitivo` (o período em curso), `|concessivo` e `|limite`.
  - **Tempo de casa e idade**: `{{tempo_casa:ADMISSÃO}}` → "7 anos, 8 meses e 9 dias", com uma data final opcional, e `{{idade:NASCIMENTO}}`.
  - **Chave NF-e/NFC-e/CT-e/MDF-e**: `{{nfe:CHAVE}}` decompõe as 44 posições (modelo, número, série, CNPJ do emitente, UF e mês/ano de emissão) e confere o dígito verificador (mod 11), avisando quando ele não confere. Campos `|numero`, `|serie`, `|cnpj`, `|uf`, `|emissao`, `|modelo` e `|valida`. Já aceita o CNPJ alfanumérico.
  - **Tabelas legais 2026** (`PromptoShared.TABELAS_LEGAIS`, um bloco único que deve ser atualizado todo ano):
    - `{{salario_minimo}}` (R$ 1.621,00) e `{{teto_inss}}` (R$ 8.475,55).
    - `{{inss:SALÁRIO}}`: progressivo por faixa, limitado ao teto (R$ 988,09). O campo `|aliquota` dá a alíquota efetiva.
    - `{{irrf:SALÁRIO|DEPENDENTES|detalhe}}`: aplica o desconto simplificado ou o legal, o que for mais vantajoso, e a redução da Lei 15.270/2025. Até R$ 5.000 o imposto fica zerado, e a redução diminui até R$ 7.350.
    - `{{tabelas_vigencia}}` avisa quando as tabelas são de um ano anterior ao atual.
  - **Simples Nacional**: `{{simples:III|RBT12}}` dá a faixa e a alíquota efetiva dos anexos I a V (LC 155/2016). `{{simples:III|RBT12|FATURAMENTO}}` dá o DAS estimado do mês.
  - **Vencimentos**: `{{vencimento:DAS}}` (também `FGTS`, `INSS`, `IRRF`, `PIS` e `ESOCIAL`) e `{{vencimentos}}`, que lista os do mês. A competência padrão é o mês anterior. A data é ajustada ao dia útil: o DAS é prorrogado e os demais são antecipados.
  - **Compatibilidade**: um prompto antigo que use `{{idade:30}}` ou `{{ferias:...}}` como campo com valor padrão continua funcionando. Quando o argumento não é uma data ou uma chave, a variável passa adiante sem alteração.

### 🎨 UI/UX

- **Novo painel de variáveis inteligentes** (`smart-vars-panel.js` + `smart-vars.css`), compartilhado pelo popup e pelo dashboard. Substitui o quadro de abas antigo, que estava duplicado em `popup.js` e `dashboard.js` (`showSmartVarsCategory` foi removido).
  - **Assistente que entende a descrição**: você conta o que vai escrever ("aviso prévio de um funcionário", "ata de reunião de sócios e o capital por extenso") e ele mostra o que entendeu ("Entendi: 🏛️ Societário · ✍️ Valores por extenso"). Depois ordena as variáveis e explica o motivo de cada sugestão. O motor é local, sem rede e sem IA externa: são 15 intenções (`INTENCOES`) com vocabulário de RH, fiscal, contábil e societário, mais busca sem acento e por prefixo. Trata casos como "DAS" (guia), que não é confundido com a preposição "das".
  - **Prévia ao vivo**: variáveis que não fazem pergunta mostram o resultado no próprio cartão, por exemplo `{{data_ata}}` → "Aos dezenove dias do mês de novembro…".
  - **Segue o tema ativo**: as cores do painel saem dos tokens do tema (`--bg`, `--surface-solid`, `--text`, `--primary`, `--accent`…) por `color-mix`, e os tons das abas vão de `primary` a `accent`. A paleta Seafoam → Abyss fica só como reserva. O contraste do texto foi medido em ≥ 4,5:1 nos 25 temas.
  - **Animação**: aurora em movimento lento, um orbe que "respira" (e acelera enquanto pensa), uma onda de luz na caixa de texto, cartões que entram em cascata e um brilho ao inserir. Respeita `prefers-reduced-motion`.
  - **Teclado**: ↑/↓ navegam, Enter insere e fecha, Shift+Enter (ou o botão **+**) insere e mantém o painel aberto, e Esc fecha. A busca usa o padrão combobox/listbox com `aria-activedescendant`.
  - Ideias de descrição para começar, abas por categoria com a cor de cada uma (quebram em linhas, então todas as 16 ficam visíveis), e os textos da interface nos 6 idiomas (chaves `pv_*` em `locales.js`). Os arquivos novos entraram no `package-chrome-store.ps1` e no `check.ps1`.

### 🔧 Corrigido

- **Rejeição na Chrome Web Store (Uso de permissões, "Purple Potassium")**: a permissão `scripting` foi removida do `manifest.json`. Ela só era usada pelo `background.js` da raiz, que é código morto e não entra no pacote. `activeTab` também saiu, porque nenhum código a usava e as `host_permissions` (http/https) já cobrem o acesso às abas. Ficaram `storage`, `clipboardRead` (`{{clipboard}}` e colar no popup/dashboard), `contextMenus`, `alarms`, `downloads` e `offscreen` (backup geral do S360).
- `notifyContentScripts()` (popup e dashboard) não quebra mais em abas sem URL exposta (`chrome://`, `edge://`): o `tab.url` `undefined` lançava erro e as abas seguintes não recebiam o aviso de recarregar os promptos.
- **Janelas do popup abrindo "logo abaixo" do conteúdo**: as regras de `.smart-vars-modal`/`.smart-vars-panel` só existiam no `popup.css`, que o `popup.html` não carrega. Por isso o seletor de variáveis antigo, "Gerar com IA", o tour e as janelas de nível caíam como um bloco comum no fim da página. Agora o `popup.html` tem esses estilos, seguindo o tema. O painel novo também passou a se garantir sozinho: aplica a posição de sobreposição direto no elemento e injeta o `smart-vars.css` se a página não o tiver (por exemplo, um HTML antigo em cache).
- Versão atualizada para 1.70

---

## [1.65] - 2026-11-06

### ✨ Adicionado

- **Data de abertura nas variáveis de CNPJ**: nova variável `{{cnpj.abertura:{{input:CNPJ?}}}}` (alias `cnpj.data_abertura`), que devolve a data de início de atividade em `DD/MM/AAAA`. A consulta completa `{{cnpj:...}}` ganhou a linha **Data de Abertura**. O valor vem de `data_inicio_atividade` (mesmo campo no OpenCNPJ, no Minha Receita e na BrasilAPI) e é formatado por `PromptoShared.cnpjAbertura()`. O merge de provedores do service worker também preenche esse campo quando o primeiro provedor não o traz. Vale para o content script, o popup e o dashboard, e a variável aparece nas sugestões e no `smart_variables.json`.

### 🎨 UI/UX e acessibilidade

- **Tema na abertura volta a funcionar no dashboard**: o `<script>` inline de theme-boot do `dashboard.html` e do `stamps.html`, bloqueado pela CSP `script-src 'self'`, foi trocado por `<script src="theme-boot.js">`. A versão no `welcome.html` foi para o novo `welcome.js` (incluído no `package-chrome-store.ps1` e no `check.ps1`).
- **Galeria de Temas duplicada removida do dashboard**: havia dois `#themeGalleryModal` / `#closeThemeGallery`. A segunda cópia, antiga, tinha 12 dos 26 temas e nunca era usada.
- **Botões só-ícone com nome acessível**: `PromptoShared.applyIconButtonLabels()` dá `aria-label` (a partir do `title` traduzido, ou "Fechar" para `×`) aos botões de emoji, símbolo ou ícone no popup e no dashboard, e roda de novo na troca de idioma. Nova chave `a11y_close` nos 6 idiomas; o `#themeToggle` do dashboard ganhou `title` traduzível e o sino do S360 ganhou `aria-label`.
- **Modais acessíveis**: Galeria de Temas, Smart Templates, Seletor de Emojis e Grupos de Emojis ganharam `role="dialog"`, `aria-modal` e `aria-labelledby`. `PromptoShared.enhanceDialogs()` foca o modal ao abrir, prende o Tab dentro dele, fecha com Esc e devolve o foco a quem abriu. Observa só os próprios modais, nunca o documento.
- **Popup sem estilos inline visuais**: 30 atributos `style` do `popup.html` viraram classes ou regras por ID no bloco `<style>`. Só ficaram os `display: none` alternados pelo JS e a largura da barra de XP. O título "⚡ NOVO PROMPTO" usava `color: #fff` fixo e agora usa `var(--text)`, legível nos temas claros.
- Versão atualizada para 1.65

---

## [1.64] - 2026-11-06

### 🔒 Segurança

- **Valores dinâmicos escapados antes da inserção rica**: dados de CNPJ/CEP, resposta e erro do Gemini, `{{clipboard}}`, `{{url}}`/`{{titulo}}`/`{{domain}}`, `{{selectedText}}`, assunto/destinatário do Gmail, `{{tratamento}}` e valores digitados em formulários/variáveis agora passam por `escapeHtml` no `content.js`. Antes, um `<` ou `&` vindo de uma API ou do clipboard virava HTML no campo de destino. As substituições também passaram a usar função de substituição, então `$&`/`$1` em um valor não são mais interpretados pelo `String.replace`.
- **Chave do Gemini fora da URL**: `content.js`, `popup.js` e `dashboard.js` enviam a chave no header `x-goog-api-key` em vez de `?key=`, para que não apareça em logs, histórico de rede nem Referer.
- **Import sanitizado**: o `processImportData` do popup e do dashboard limpa o HTML dos promptos importados (sem `<script>`/`<iframe>`/`<style>`/`<form>`, handlers `on*`, `srcdoc` e URLs `javascript:`/`data:` não-imagem).
- **`PromptoShared.escapeHTML`** criado; o antigo `sanitizeHTML`, que só escapava, virou um sanitizador de verdade.
- Versão atualizada para 1.64

---

## [1.63] - 2026-10-02

### ✨ Adicionado

- **Regime tributário nas variáveis de CNPJ**: `{{cnpj:{{input:CNPJ?}}}}` agora traz também **Regime Tributário** e **Porte**, e nasceram `{{cnpj.regime}}`, `{{cnpj.simples}}`, `{{cnpj.mei}}` e `{{cnpj.porte}}`. O Simples Nacional vem de `opcao_pelo_simples`/`opcao_pelo_mei` (`true` = Sim, `false` = Não, `null` = não informado); fora do Simples, usa-se a forma de tributação mais recente de `regime_tributario` (Lucro Real, Lucro Presumido, Isento/Imune do IRPJ...). Como o **OpenCNPJ** — primeiro provedor da cadeia — não devolve esse bloco, o `lookupCNPJ` do service worker passou a **mesclar** os provedores em ordem (OpenCNPJ → Minha Receita → BrasilAPI): o primeiro define os dados cadastrais e os seguintes só preenchem o que faltou, encerrando assim que o regime aparece. O `normalize` do OpenCNPJ também converte os flags `"S"`/`"N"` de `opcao_simples`/`opcao_mei` para o booleano do schema BrasilAPI e `porte_empresa` para `porte`, que é o formato consumido pelas três UIs (content script, popup e dashboard).
- Versão atualizada para 1.63

---

## [1.62] - 2026-10-01

### ✨ Adicionado

- **Backup geral (promptos + S360)**: o backup automático do S360 passou a ser a **central de backup geral** do Prompto. O payload agora inclui `snippets` (os promptos) além de `s360_links_v1` e `stamps`, tanto no arquivo salvo no disco (`Downloads/prompto-s360-backups/`) quanto no slot `s360_auto_backup`. A tool foi renomeada para **Backup geral**, o resumo ganhou a métrica de **Promptos** e o status do automático mostra as três contagens. O primeiro backup também dispara quando os promptos mudam (`chrome.storage.onChanged`).
- **Configurações no backup geral**: além do conteúdo, o backup agora leva as **preferências** (tema, idioma, extensão ativa, formatação automática, troca automática de tema, agenda do backup de promptos, tour, grupos/ordem/renomeações/ocultos de emoji, recentes, modelo Gemini), o **perfil** (`userName`, `userEmail`, `userCompany`, `userPhone`, `userRole`) e a **gamificação** (expansões, caracteres salvos, estatísticas diárias, sequência, último dia ativo, último nível exibido, modos hacker/time lord/lendário e uso das variáveis) — 28 chaves no automático, mais `geminiApiKey` na exportação manual. Cada chave vira um item marcável no modal, com prévia do valor; a **chave da API Gemini vem desmarcada por padrão** e destacada em âmbar, porque o arquivo automático é gravado em texto puro no disco. A restauração de `theme` aplica o tema na hora, e o slot v1/v2 é regenerado como v3 na atualização.
- **Exportar e importar por seleção**: "Exportar backup" e "Importar backup" agora abrem um modal onde você marca exatamente o que entra no arquivo ou o que volta — **promptos por grupo**, **links por categoria** e **carimbos por tipo** (Cantoneira, Profissional, Digital), com contagem por item e checkbox de seção (marca/desmarca tudo). Na exportação o arquivo sai com apenas o que foi marcado (`prompto-backup-AAAA-MM-DD.json`); na importação, cada grupo/categoria/tipo marcado **substitui** o atual daquele mesmo grupo/categoria/tipo e **o que ficar desmarcado permanece intacto** (a restauração deixou de ser tudo-ou-nada). O modal valida a seleção vazia no próprio diálogo e ignora itens duplicados por `id` ao mesclar.

### ✨ Adicionado

- **Diagnóstico de tamanho do backup**: o status do backup automático agora mostra **quanto o backup ocupa** — o arquivo completo, a cópia guardada no `chrome.storage.local` (contra a cota de 10 MB), a versão leve (sem imagens/promptos), quanto as outras chaves já consomem e o que ficou em `omitidos`. Os números saem de `chrome.storage.local.getBytesInUse()` (bytes reais do storage) e de `TextEncoder` no JSON do arquivo, ficam gravados em `s360_last_download.tamanhos` e também vão para o `console` do service worker, para dar para saber se o backup bateu na cota.

### 🧹 Corrigido

- **Acessibilidade: 16 `<label>` sem campo associado na tool Carimbos** (aviso do Lighthouse/"Label isn't associated with a form field"): os rótulos do formulário ficavam soltos acima dos campos, sem `for` nem `input` aninhado, então leitor de tela não anunciava nada e clicar no rótulo não focava o campo. Os 15 campos de texto agora usam `<label for="...">` apontando para o id certo (incluindo `logoUploadArea`, que contém o `<input type="file">`); o seletor de ícones, que é um **grupo de botões** e não um campo único, deixou de ser `<label>` e virou um `<p>` com `id` + `role="group"` + `aria-labelledby` no container. O estilo do rótulo foi preservado em `stamps.css` (`.stamp-form label, .stamp-form .stamp-campo-label`).
- **CSP bloqueando o tema do `s360.html`**: a página aplicava o tema num `<script>` inline no `<head>` (linha 9), e o `manifest.json` não declara `content_security_policy` — então vale o default do MV3 (`script-src 'self'`), que **bloqueia** script inline. O bloco era bloqueado pelo Chrome em toda abertura da página (erro no console e tema não aplicado antes do body). Agora o `s360.html` carrega o `theme-boot.js` externo no `<head>`, e o `theme-boot.js` ganhou suporte opcional a `data-theme-key` no `<html>` para temas por página.
- **"Cannot create item with duplicate id" nos menus de contexto**: o `ensureContextMenus()` é chamado no `initializeExtension()` e no `onInstalled()`, e o `removeAll()` não é aguardado em relação aos `create()` — duas execuções cruzadas criavam o mesmo id e o Chrome registrava o erro. Agora a criação é serializada por um guard no escopo do módulo (vale até quando o script do worker é reavaliado), os `create()` são aguardados um a um e qualquer falha vira `console.warn` em vez de `Unchecked runtime.lastError`.
- **Resultado do backup não se perde mais quando o service worker é suspenso**: o registro de \`s360_last_download\` era gravado só pelo background, então uma suspensão no meio da operação deixava o erro antigo no status para sempre. Agora a própria tool consolida a resposta (inclusive \`undefined\` = "a extensão pode ter sido suspensa no meio"), os tamanhos ganham um slot próprio (\`s360_last_tamanhos\`) e a linha de diagnóstico mostra só os rótulos que têm número — nada de \`Outras chaves:\` solto. \`getBytesInUse\` deixou de ser fatal: se falhar, o backup continua e a linha avisa "getBytesInUse indisponível".
- **Download automático falhava com "Cannot read properties of undefined (reading 'download')"**: a página offscreen era fechada 10 s depois de cada download e, quando o alarme e o "Fazer agora" coincidiam, a segunda execução encontrava a página já fechada — o `hasDocument()` respondia `true` por um instante e o `sendMessage` voltava `undefined`. O código tratava esse `undefined` como sucesso (`resp || { ok: true }`) e o registro do download quebrava ao ler `download.ok`. Agora o `garantirOffscreen()` confere de fato se a página existe (via `chrome.runtime.getContexts`, com espera de até 500 ms), uma resposta que não seja objeto é tratada como falha explícita ("a página de download não respondeu") e o fechamento só acontece quando não há outra execução usando a página. Também corrigido: a mensagem de erro de exportação não sobrescreve mais o aviso certo quando o modal é fechado no meio da operação.

### 🔄 Mudanças

- **Fallback de cota em degraus**: se o backup completo não couber nos 10 MB do `chrome.storage.local`, ele tenta sem as imagens base64 dos carimbos e, se ainda não couber, sem os promptos — sempre registrando o que ficou de fora em `omitidos`. O arquivo salvo no disco continua completo. A versão do payload (`app: "prompto-s360"`) foi para `2`; backups antigos (v1) continuam importáveis e um backup v1 guardado é tratado como vencido, então o primeiro backup geral sai já na atualização.
- Versão atualizada para 1.62

## [1.61] - 2026-09-30

### 🧹 Corrigido

- **Recurso remoto de fontes removido do content script**: o Shadow DOM injetava `@import url('https://fonts.googleapis.com/...')` — CDN externo, o que quebra o uso offline e é **motivo de rejeição na Chrome Web Store**. Agora ele injeta `vendor/fonts.css` (self-hosted) dentro do próprio shadow root, que é o substituto correto: o Shadow DOM não herda o CSS do documento, por isso a `@font-face` precisa ser carregada ali. `--font-main` passou de `'Inter'` (que **não existe** em `vendor/`) para `'Plus Jakarta Sans'` + fallback de sistema, e os três `'Outfit', sans-serif` soltos passaram a usar `var(--font-display)`.
- **Manifest**: `vendor/fonts.css`, `vendor/fonts/*` e `vendor/webfonts/*` adicionados ao `web_accessible_resources` — sem isso a página não conseguiria carregar os arquivos de fonte.
- **Roboto do renderer de carimbos**: `stamp-renderer.js` (versão live e a duplicata em `src/stamps/`) injetava um `<link>` para o Google Fonts. Removido: passa a usar as fontes self-hosted já carregadas pelo `s360.html`. O canvas passou a usar `'Plus Jakarta Sans'` no lugar de `Roboto`. Com isso o pacote ficou com **zero recursos remotos** (57 arquivos js/html/css auditados).

### 🔄 Mudanças

- Versão atualizada para 1.61

## [1.60] - 2026-09-30

### 🔄 Mudanças

- **UI da tool "Backup S360" redesenhada** (skill `ui-ux-pro-max`): o painel agora abre com um **resumo em faixa** (Links · Carimbos · Último backup manual, com números tabulares) e dois blocos com título e descrição — **Backup manual** e **Backup automático**. Passa a existir **um único CTA primário** ("Exportar backup", no gradiente da marca); os demais são secundários e visualmente subordinados, com estados de hover, pressed, `:focus-visible` e desabilitado. Botões entram em **estado de carregamento** (desabilitados + spinner) durante operações assíncronas, evitando clique duplo; os ícones saíram de emoji para **SVG inline**; o toggle virou um **switch acessível** (trilho com foco visível, rótulo Ativado/Desativado); o status do backup automático ganhou **altura reservada** para não empurrar o layout quando o texto assíncrono chega; e tudo respeita `prefers-reduced-motion` e o tema claro.

### 🧹 Corrigido

- Botão "Baixar automático" não ficava mais desabilitado após um clique (o `renderAuto()` reavalia o estado).

## [1.59] - 2026-09-30

### ✨ Adicionado

- **Download automático do backup do S360**: cada backup automático (a cada 3 dias, e o primeiro assim que houver dados) agora também é **salvo no disco** em `Downloads/prompto-s360-backups/prompto-s360-auto-AAAA-MM-DD.json`, além de ficar no `chrome.storage.local`. Como o service worker do MV3 não tem `URL.createObjectURL`, o arquivo é gerado numa **página offscreen** (`src/background/offscreen.html`), que cria o blob e chama `chrome.downloads.download` com `conflictAction: 'overwrite'` — rodar duas vezes no mesmo dia não duplica. A tool "Backup S360" passou a mostrar o resultado do último download (data do sucesso, ou o erro) e o "Fazer agora" avisa se o arquivo foi salvo.

### 🔄 Mudanças

- Novas permissões no manifest: `downloads` e `offscreen`
- Versão atualizada para 1.59

## [1.58] - 2026-09-30

### ✨ Adicionado

- **Backup automático do S360**: a extensão passou a gerar sozinha um backup do Societário 360° (links + carimbos) **a cada 3 dias**, num slot único em `chrome.storage.local` (`s360_auto_backup`). O **primeiro backup sai automaticamente** assim que a extensão sobe e ainda não existe nenhum — disparado no start do service worker e também quando os dados do S360 mudam (`chrome.storage.onChanged`), então não precisa esperar o ciclo de 3 dias. Se o backup completo não couber na cota de 10 MB, ele é regravado **sem as imagens base64 dos carimbos** (marcado em `omitidos`) em vez de falhar; e um backup vazio nunca é gravado. Alarme `s360AutoBackup` (4320 min) e guarda contra execuções concorrentes. A tool "Backup S360" ganhou um bloco com o status do último automático, **toggle** ligar/desligar, **Fazer agora** e **Baixar automático** (salva o backup guardado como arquivo).

### 🔄 Mudanças

- Versão atualizada para 1.58

## [1.57] - 2026-09-30

### ✨ Adicionado

- **Backup do S360**: nova ferramenta "Backup S360" na sidebar do `s360.html`. Exporta os dados do módulo (links da Central de Links + histórico de carimbos) num arquivo `prompto-s360-backup-AAAA-MM-DD.json` e restaura com um clique, mostrando a contagem de links/carimbos e a data do último backup. A importação valida o arquivo (`app: "prompto-s360"`), pede confirmação num modal e substitui os dados atuais (`s360_links_v1` e `stamps`).
- **Reordenar os grupos da Central de Links**: cada cabeçalho de categoria ganhou botões ▲/▼ para mover o grupo para cima/baixo. A ordem é persistida em `s360_links_v1.categoriasOrdem` e sobrevive a recarregamentos; categorias novas entram no fim, em ordem alfabética. Os botões ficam desabilitados durante uma busca (a lista exibida é um subconjunto).

### 🔄 Mudanças

- Versão atualizada para 1.57

## [1.56] - 2026-09-30

### ✨ Adicionado

- **Bang na barra de endereço (omnibox)**: digite `!` na barra de endereços, dê **Espaço** (ou Tab), digite o gatilho (ex.: `adp`) e pressione Enter — o link abre direto, com **autocomplete** dos bangs enquanto você digita. Diferente do `Ctrl+Space`, o omnibox funciona em **qualquer página**, inclusive `edge://newtab` e `chrome://newtab` (páginas internas do navegador, onde o content script não roda). Os bangs vêm da mesma Central de Links (S360), a URL é validada por `validateOpenUrl()` antes de abrir e o texto de ajuda está nos 6 idiomas (`omnibox_hint`). O keyword fica no manifest (`"omnibox": { "keyword": "!" }`); se o Chrome recusar o `!`, basta trocar por um atalho curto (ex.: `p`).

### 🔄 Mudanças

- Versão atualizada para 1.56

## [1.55] - 2026-09-30

### 🔄 Mudanças

- Versão atualizada para 1.55
- **Bangs com Ctrl+Alt+Space**: barra de atalhos em qualquer página. Crie o gatilho no campo "Gatilho (bang)" da Central de Links (S360), pressione `Ctrl+Alt+Space` (o `Ctrl+Space` continua livre para o Google Sheets), digite `adp` (ou `adp sua consulta`) e pressione Enter para abrir em nova aba. O `!` é opcional (`!adp` também funciona), o gatilho aceita hífen, ponto e underline (`agente_consignado`) e o texto extra substitui o `%s` da URL. Sugestões ao digitar (casa em qualquer parte do gatilho), validação de esquema de URL no background, textos nos 6 idiomas. A barra é uma palette de vidro dentro do Shadow DOM (segue o tema ativo, claro ou escuro, e não sofre com o CSS do site): nome do link à direita em chip discreto com truncamento, navegação por ↑↓/Home/End, contador de resultados, estado vazio com sugestão, alvos de 44px, `aria-activedescendant` e respeito a `prefers-reduced-motion`. No topo, a marca do Prompto (balão + caneta em SVG, no verde da marca em tema escuro e num tom escurecido no claro) com a assinatura "Bang! do Prompto" nos 6 idiomas. O atalho principal é `Ctrl+Space`, capturado pelo content script em `window` + captura, registrado no `document_start` (roda antes de qualquer listener da página) e só no frame principal; em apps que usam a combinação nativamente — Google Sheets, onde `Ctrl+Space` seleciona a coluna — a tecla é devolvida à página (`ctrlSpaceReservadoPelaPagina()`). `Ctrl+Alt+Space` e `Ctrl+Alt+.` também abrem a barra, para teclados onde o `Ctrl+Alt` (AltGr) se comporta diferente; por isso o listener não tem guard de `isComposing`. O manifest declara o comando `open-bang-bar` **sem `suggested_key`** — o Chrome recusa `Ctrl+Alt+` em `commands` (conflito com AltGr) e um `suggested_key` inválido derruba o carregamento da extensão inteira — que pode ser ligado em `chrome://extensions/shortcuts`. Como terceiro caminho, o menu de contexto ganhou "Prompto: abrir barra de bangs", que funciona sem teclado. Também removido o listener `unload` (bloqueado por Permissions-Policy em sites como o ADP).

## [1.50] - 2026-09-28

### 🔄 Mudanças

- Versão atualizada para 1.50
- **Nova ferramenta Central de Links no S360**: grade de cards com armazenamento próprio, dados iniciais (seed), CRUD completo e abertura de links (`src/s360/tools/links/links.js`), acessível pela sidebar do `s360.html` — inclui tratamento de agrupamento com mapas de protótipo nulo e polish visual do grid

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

*Última atualização: 18/12/2026 - v1.78*
