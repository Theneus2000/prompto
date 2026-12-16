/**
 * Prompto — Painel de Variáveis Inteligentes (popup + dashboard)
 *
 * Substitui o antigo quadro de abas. O usuário descreve o que vai escrever
 * ("aviso de férias com data-limite", "ata de reunião de sócios") e o painel
 * sugere as variáveis, explicando o porquê. Tudo local: sem rede e sem IA
 * externa — um motor de intenções (INTENCOES) + busca por palavras com
 * prefixo, sem acento.
 *
 * Uso: PromptoVarsPanel.open({ categorias, inserir, t })
 *   categorias: { chave_do_json: 'Rótulo' } na ordem das abas
 *   inserir(texto): insere a variável no editor
 *   t(chave): tradução opcional
 */
(function (root) {
    'use strict';

    // ── Motor de sugestão ───────────────────────────────────────────────

    const norm = (s) => String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9{}:.+\-/ ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const STOP = new Set(('a o os as um uma uns umas de da do das dos e em no na nos nas para pra pro por com sem que ' +
        'qual quais como quero preciso fazer escrever mandar enviar texto mensagem meu minha seu sua ao aos ' +
        'se ou mais muito algo isso esse essa este esta ele ela eu voce vc sobre tem ter vai ser').split(' '));

    /**
     * Intenções: palavras/expressões que o usuário costuma dizer → variáveis
     * que resolvem aquilo. `vars` são regex testadas no texto da variável.
     */
    const INTENCOES = [
        { id: 'folha', rotulo: 'Folha de pagamento', icone: '💼',
            palavras: ['salario', 'folha', 'holerite', 'contracheque', 'inss', 'irrf', 'imposto de renda', 'desconto', 'quinto dia util', '5o dia util', 'pagamento de salario', 'dependente'],
            vars: [/\{\{(inss|irrf|salario_minimo|teto_inss|tabelas_vigencia)/, /\{\{diautil:5/] },
        { id: 'ferias', rotulo: 'Férias', icone: '🏖️',
            palavras: ['ferias', 'aquisitivo', 'concessivo', 'gozo', 'descanso'],
            vars: [/\{\{ferias/, /\{\{tempo_casa/, /\{\{dias_uteis/] },
        { id: 'rescisao', rotulo: 'Rescisão e aviso prévio', icone: '📤',
            palavras: ['rescisao', 'demissao', 'desligamento', 'aviso previo', 'demitir', 'dispensa', 'pedido de demissao', 'saida'],
            vars: [/\{\{avisoprevio/, /\{\{tempo_casa/, /\{\{extenso/, /\{\{ferias/] },
        { id: 'admissao', rotulo: 'Admissão', icone: '🤝',
            palavras: ['admissao', 'contratacao', 'experiencia', 'novo funcionario', 'novo colaborador', 'contratar', 'onboarding', 'boas vindas'],
            vars: [/\{\{experiencia/, /\{\{idade/, /\{\{cep[.:]/, /\{\{tempo_casa/] },
        { id: 'societario', rotulo: 'Societário', icone: '🏛️',
            palavras: ['ata', 'reuniao', 'socio', 'socios', 'assembleia', 'contrato social', 'alteracao contratual', 'quotas', 'cotas', 'capital social', 'junta', 'procuracao', 'administrador', 'deliberacao'],
            vars: [/\{\{data_ata/, /\{\{data_por_extenso/, /\{\{cnpj\.(socios|administradores|capital|natureza|razao)/, /\{\{extenso/] },
        { id: 'empresa', rotulo: 'Dados da empresa', icone: '🏢',
            palavras: ['cnpj', 'empresa', 'razao social', 'cliente', 'fornecedor', 'cadastro', 'regime', 'simples nacional', 'mei', 'abertura', 'ficha', 'dados do cliente', 'cnae'],
            vars: [/\{\{ficha_cliente/, /\{\{cnpj/] },
        { id: 'endereco', rotulo: 'Endereço', icone: '📮',
            palavras: ['endereco', 'cep', 'rua', 'bairro', 'cidade', 'logradouro', 'municipio', 'ibge'],
            vars: [/\{\{cep/, /\{\{cnpj\.(endereco|cidade|uf|cep)/] },
        { id: 'fiscal', rotulo: 'Fiscal e tributos', icone: '🧾',
            palavras: ['das', 'simples', 'imposto', 'tributo', 'guia', 'darf', 'fgts', 'pis', 'cofins', 'esocial', 'dctfweb', 'nota fiscal', 'nfe', 'nf e', 'chave de acesso', 'aliquota', 'faturamento', 'vencimento'],
            vars: [/\{\{vencimento/, /\{\{simples/, /\{\{nfe/, /\{\{(proximo_dia_util|dia_util_anterior)/] },
        { id: 'despertador', rotulo: 'Despertador (lembrete)', icone: '⏰',
            palavras: ['lembrete', 'lembrar', 'despertador', 'alarme', 'timer', 'aguardar', 'esperar', 'voltar depois', 'conferir depois', 'avisar', 'protocolo', 'retorno'],
            vars: [/\{\{lembrete:/] },
        { id: 'prazo', rotulo: 'Prazos', icone: '⏱️',
            palavras: ['prazo', 'vencimento', 'vence', 'dias uteis', 'dia util', 'feriado', 'ate quando', 'data limite', 'deadline', 'agendar', 'retorno', 'lembrete'],
            vars: [/\{\{(dias_uteis|diautil|ultimo_dia_util|proximo_dia_util|dia_util_anterior|feriado|datecalc)/, /\{\{DATA:\+/, /\{\{vencimento/] },
        { id: 'valores', rotulo: 'Valores por extenso', icone: '✍️',
            palavras: ['valor', 'extenso', 'contrato', 'reais', 'honorarios', 'recibo', 'proposta', 'orcamento', 'quantia', 'cobranca'],
            vars: [/\{\{extenso/, /\{\{cnpj\.capital_extenso/, /\{\{calc/] },
        { id: 'email', rotulo: 'E-mail e atendimento', icone: '✉️',
            palavras: ['email', 'e mail', 'responder', 'resposta', 'saudacao', 'cumprimento', 'prezado', 'atendimento', 'retornar', 'gmail', 'assinatura'],
            vars: [/\{\{(SAUDACAO|tratamento|nomeDestinatario|assuntoEmail|userName|userEmail|userPhone|userCompany|userRole)\}\}/] },
        { id: 'datas', rotulo: 'Datas', icone: '📅',
            palavras: ['data', 'hoje', 'amanha', 'dia da semana', 'mes', 'ano', 'hora', 'competencia'],
            vars: [/\{\{(DATA|data_por_extenso|DATA_EXTENSO|mesExtenso|diaSemana|HORA|MES_ANO|calendario)/] },
        { id: 'ia', rotulo: 'Inteligência artificial', icone: '🧠',
            palavras: ['ia', 'gemini', 'resumir', 'resumo', 'traduzir', 'traducao', 'corrigir', 'reescrever', 'melhorar texto', 'ingles'],
            vars: [/\{\{gemini/] },
        { id: 'cambio', rotulo: 'Câmbio e clima', icone: '💱',
            palavras: ['dolar', 'euro', 'cotacao', 'cambio', 'ptax', 'moeda', 'clima', 'temperatura', 'chuva', 'previsao do tempo'],
            vars: [/\{\{(cotacao|ptax|clima)/] },
        { id: 'perguntar', rotulo: 'Perguntar na hora', icone: '❓',
            palavras: ['perguntar', 'pergunta', 'preencher', 'formulario', 'escolher', 'opcao', 'opcoes', 'campo', 'digitar', 'variavel'],
            vars: [/\{\{(input|form:|selecionar|calendario|mes:)/] }
    ];

    /** "salário" casa "salario", "salarios", "salarial"… (prefixo de 5). */
    const casaPalavra = (token, alvo) => {
        if (token === alvo) return true;
        if (token.length < 4 || alvo.length < 4) return false;
        const n = Math.min(token.length, alvo.length, 6);
        return token.slice(0, n) === alvo.slice(0, n) && Math.abs(token.length - alvo.length) <= 4;
    };

    /**
     * @param {string} pergunta - o que o usuário escreveu
     * @param {Array<{var,desc,categoria}>} itens - catálogo achatado
     * @returns {{intencoes: Array, resultados: Array<{item, score, motivos:string[]}>}}
     */
    function sugerir(pergunta, itens) {
        const q = norm(pergunta);
        if (!q) return { intencoes: [], resultados: [] };
        const tokens = q.split(' ').filter((t) => t && !STOP.has(t));
        // "das" é preposição, mas "DAS" (maiúsculo) ou "guia/vencimento do das" é a guia do Simples.
        if (/\bDAS\b/.test(pergunta) || /\b(guia|vencimento|boleto|pagar|pagamento)\s+(do\s+)?das\b/.test(q)) tokens.push('das');
        const qPad = ` ${q} `;

        const intencoes = INTENCOES
            .map((it) => {
                const hits = it.palavras.filter((p) => (p.includes(' ')
                    ? qPad.includes(` ${p} `) || q.includes(p)
                    : tokens.some((t) => casaPalavra(t, p))));
                return { ...it, hits, peso: hits.length };
            })
            .filter((it) => it.peso > 0)
            .sort((a, b) => b.peso - a.peso);

        const vistos = new Set();
        const resultados = [];
        for (const item of itens) {
            if (vistos.has(item.var)) continue;
            vistos.add(item.var);
            const texto = norm(`${item.var} ${item.desc}`);
            const palavrasItem = texto.split(' ');
            let score = 0;
            const motivos = [];
            for (const it of intencoes) {
                // A ordem das regex importa: a 1ª é a resposta principal da intenção.
                const idx = it.vars.findIndex((re) => re.test(item.var));
                if (idx >= 0) {
                    score += 6 + it.peso * 2 + Math.max(0, 4 - idx * 2);
                    motivos.push(`${it.icone} ${it.rotulo}`);
                }
            }
            // Palavra que aparece no próprio nome da variável vale mais ({{vencimento:DAS}}).
            const nomeVar = norm(item.var).split(/[^a-z0-9]+/);
            score += tokens.filter((t) => t.length >= 3 && nomeVar.includes(t)).length * 3;
            const casadas = tokens.filter((t) => palavrasItem.some((w) => casaPalavra(t, w)));
            if (casadas.length) {
                score += casadas.length * 3;
                motivos.push(`“${casadas.slice(0, 2).join('”, “')}”`);
            }
            // Digitou a própria sintaxe ("{{cnpj", "extenso")
            if (q.length >= 3 && norm(item.var).includes(q.replace(/\s/g, ''))) score += 8;
            if (score > 0) resultados.push({ item, score, motivos: motivos.slice(0, 2) });
        }
        resultados.sort((a, b) => b.score - a.score);
        return { intencoes: intencoes.slice(0, 3), resultados: resultados.slice(0, 14) };
    }

    // ── Prévia ao vivo (só variáveis que não perguntam nada) ────────────

    const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
    const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

    async function previa(v) {
        if (/\{\{(input|calendario|clipboard|form|selecionar|gemini|ficha_cliente|cnpj|cep|cotacao|ptax|clima|selectedText|pageURL|pageTitle)/i.test(v)) return '';
        const d = new Date();
        const p2 = (n) => String(n).padStart(2, '0');
        const simples = {
            '{{DATA:DD/MM/YYYY}}': `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`,
            '{{DATA:DD/MM}}': `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`,
            '{{HORA}}': `${p2(d.getHours())}:${p2(d.getMinutes())}`,
            '{{DATA_EXTENSO}}': `${d.getDate()} de ${MESES[d.getMonth()][0].toUpperCase()}${MESES[d.getMonth()].slice(1)} de ${d.getFullYear()}`,
            '{{diaSemana}}': DIAS[d.getDay()],
            '{{mesExtenso}}': MESES[d.getMonth()],
            '{{MES_ANO_ATUAL}}': `${p2(d.getMonth() + 1)}/${d.getFullYear()}`,
            '{{SAUDACAO}}': d.getHours() < 12 ? 'Bom dia' : (d.getHours() < 18 ? 'Boa tarde' : 'Boa noite')
        };
        if (simples[v]) return simples[v];
        const S = root.PromptoShared;
        if (!S || !S.processarVariaveisDocumentos) return '';
        try {
            const out = await S.processarVariaveisDocumentos(v, { pedirTexto: async () => null, pedirData: async () => null });
            if (!out || out === v || out.startsWith('[') || out.includes('{{')) return '';
            return out.length > 110 ? `${out.slice(0, 107)}…` : out;
        } catch (e) {
            return '';
        }
    }

    // ── Interface ───────────────────────────────────────────────────────

    // Cor de cada aba: tons entre primary e accent do tema ativo (smart-vars.css)
    const TONS = ['--pv-tom2', '--pv-tom3', '--pv-tom4', '--pv-tom5', '--pv-tom6', '--pv-tom1'];

    const IDEIAS = [
        'Lembrete do vencimento do DAS',
        'Ata de reunião de sócios',
        'Aviso prévio de um funcionário',
        'Proposta com valor por extenso',
        'E-mail para cliente com os dados do CNPJ',
        'Prazo de 15 dias úteis'
    ];

    const esc = (s) => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    /** Injeta smart-vars.css se a página não o tiver (HTML antigo em cache, outra página). */
    function garantirCss() {
        if (document.querySelector('link[href$="smart-vars.css"]')) return;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = (root.chrome && chrome.runtime && chrome.runtime.getURL) ? chrome.runtime.getURL('smart-vars.css') : 'smart-vars.css';
        document.head.appendChild(link);
    }

    let catalogoCache = null;
    async function carregarCatalogo() {
        if (catalogoCache) return catalogoCache;
        const r = await fetch(chrome.runtime.getURL('smart_variables.json'));
        if (!r.ok) throw new Error(`smart_variables.json: ${r.status}`);
        catalogoCache = await r.json();
        return catalogoCache;
    }

    async function open(opts = {}) {
        const t = opts.t || (() => '');
        const tx = (k, pt) => { const v = t(k); return v && v !== k ? v : pt; };
        const categorias = opts.categorias || {};
        const inserir = opts.inserir || ((txt) => root.insertVar && root.insertVar(txt));
        const catalogo = await carregarCatalogo();

        document.querySelector('.pv-overlay')?.remove();
        garantirCss();
        const reduzido = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const chaves = Object.keys(categorias).filter((k) => Array.isArray(catalogo[k]) && catalogo[k].length);
        const tomDe = {};
        chaves.forEach((k, i) => { tomDe[k] = TONS[i % TONS.length]; });
        const itens = [];
        chaves.forEach((k) => catalogo[k].forEach((v) => itens.push({ ...v, categoria: k })));

        const overlay = document.createElement('div');
        overlay.className = 'pv-overlay';
        // Posição de sobreposição direto no elemento: mesmo se o CSS ainda não
        // carregou (ou uma página cacheada não o tem), o painel nunca cai no fim
        // da página como um bloco comum.
        overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;';
        overlay.innerHTML = `
            <div class="pv-panel" role="dialog" aria-modal="true" aria-labelledby="pvTitulo">
                <div class="pv-aurora" aria-hidden="true"><i></i><i></i><i></i></div>
                <header class="pv-head">
                    <div class="pv-orb" aria-hidden="true"><span></span></div>
                    <div class="pv-head-txt">
                        <h3 id="pvTitulo">${esc(t('smart_vars_title') || 'Variáveis inteligentes').replace(/^✨\s*/, '')}</h3>
                        <p>${esc(tx('pv_subtitle', 'Conte o que você vai escrever. Eu sugiro as variáveis certas.'))}</p>
                    </div>
                    <button type="button" class="pv-close" aria-label="${esc(tx('a11y_close', 'Fechar'))}">×</button>
                </header>
                <div class="pv-ask">
                    <input type="text" class="pv-input" autocomplete="off" spellcheck="false"
                        role="combobox" aria-expanded="true" aria-controls="pvLista" aria-autocomplete="list"
                        placeholder="${esc(tx('pv_placeholder', 'Ex.: aviso de férias para um funcionário, com a data-limite'))}">
                    <span class="pv-wave" aria-hidden="true"></span>
                </div>
                <div class="pv-mind" aria-live="polite"></div>
                <nav class="pv-tabs" aria-label="Categorias"></nav>
                <div class="pv-list" id="pvLista" role="listbox" aria-label="Variáveis"></div>
                <footer class="pv-foot">
                    <span><kbd>↑</kbd><kbd>↓</kbd> ${esc(tx('pv_key_nav', 'navegar'))}</span>
                    <span><kbd>Enter</kbd> ${esc(tx('pv_key_insert', 'inserir'))}</span>
                    <span><kbd>Shift</kbd>+<kbd>Enter</kbd> ${esc(tx('pv_key_insert_keep', 'inserir e continuar'))}</span>
                    <span><kbd>Esc</kbd> ${esc(tx('pv_key_close', 'fechar'))}</span>
                </footer>
            </div>`;
        (opts.host || document.body).appendChild(overlay);

        const $ = (s) => overlay.querySelector(s);
        const input = $('.pv-input');
        const lista = $('.pv-list');
        const tabs = $('.pv-tabs');
        const mind = $('.pv-mind');
        const wave = $('.pv-ask');
        let atual = [];      // itens renderizados
        let ativo = -1;      // índice com foco do teclado
        let aba = 'sugestoes';
        let renderId = 0;

        const fechar = () => {
            if (overlay.classList.contains('pv-saindo')) return;
            overlay.classList.add('pv-saindo');
            setTimeout(() => overlay.remove(), reduzido ? 0 : 220);
            document.removeEventListener('keydown', onEsc, true);
        };
        const onEsc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } };
        document.addEventListener('keydown', onEsc, true);
        $('.pv-close').addEventListener('click', fechar);
        overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) fechar(); });

        // Abas: Sugestões + categorias do JSON
        const tabHtml = (k, rotulo, tom) => `<button type="button" class="pv-tab" data-aba="${k}" style="--tom: var(${tom})">${esc(rotulo)}</button>`;
        tabs.innerHTML = tabHtml('sugestoes', tx('pv_tab_suggestions', '✨ Sugestões'), '--pv-tom1') +
            chaves.map((k) => tabHtml(k, categorias[k], tomDe[k])).join('');
        tabs.addEventListener('click', (e) => {
            const b = e.target.closest('.pv-tab');
            if (!b) return;
            aba = b.dataset.aba;
            render();
            input.focus();
        });

        const marcarAba = () => {
            tabs.querySelectorAll('.pv-tab').forEach((b) => {
                const on = b.dataset.aba === aba;
                b.classList.toggle('on', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
                if (on && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduzido ? 'auto' : 'smooth' });
            });
        };

        const card = (r, i) => {
            const it = r.item;
            const tom = tomDe[it.categoria] || '--pv-tom2';
            return `
                <div class="pv-card" role="option" id="pvOpt${i}" aria-selected="false" data-i="${i}" style="--i:${Math.min(i, 12)}; --tom: var(${tom})">
                    <span class="pv-tone" aria-hidden="true"></span>
                    <div class="pv-card-body">
                        <code class="pv-var">${esc(it.var)}</code>
                        <span class="pv-desc">${esc(it.desc)}</span>
                        ${r.motivos && r.motivos.length ? `<span class="pv-why">${r.motivos.map(esc).join(' · ')}</span>` : ''}
                        <span class="pv-prev" data-prev></span>
                    </div>
                    <button type="button" class="pv-add" tabindex="-1" title="${esc(tx('pv_add_title', 'Inserir e continuar escolhendo'))}" aria-label="${esc(tx('pv_add_title', 'Inserir e continuar escolhendo'))}">+</button>
                </div>`;
        };

        const vazio = () => `
            <div class="pv-empty">
                <p>${esc(tx('pv_try', 'Experimente descrever:'))}</p>
                <div class="pv-ideas">${IDEIAS.map((x) => `<button type="button" class="pv-idea">${esc(x)}</button>`).join('')}</div>
            </div>`;

        function render() {
            const id = ++renderId;
            const q = input.value.trim();
            let resultados;
            if (aba === 'sugestoes') {
                const s = sugerir(q, itens);
                resultados = s.resultados;
                mind.innerHTML = q
                    ? (s.intencoes.length
                        ? `<span class="pv-mind-lbl">${esc(tx('pv_understood', 'Entendi'))}</span>${s.intencoes.map((x) => `<span class="pv-chip">${x.icone} ${esc(x.rotulo)}</span>`).join('')}`
                        : (resultados.length ? `<span class="pv-mind-lbl">${esc(tx('pv_searching', 'Procurando pelas palavras…'))}</span>` : ''))
                    : '';
            } else {
                const base = (catalogo[aba] || []).map((v) => ({ ...v, categoria: aba }));
                const filtro = q ? sugerir(q, base).resultados : base.map((item) => ({ item, motivos: [] }));
                resultados = filtro;
                mind.innerHTML = '';
            }
            marcarAba();
            atual = resultados.map((r) => r.item);
            ativo = atual.length ? 0 : -1;

            if (aba === 'sugestoes' && !q) {
                lista.innerHTML = vazio();
            } else if (!resultados.length) {
                lista.innerHTML = `<div class="pv-empty"><p>${esc(tx('pv_nothing', 'Não achei nada para'))} “${esc(q)}”.</p><p class="pv-hint">${esc(tx('pv_hint', 'Tente outras palavras, como “prazo”, “salário”, “sócios” ou “CNPJ”.'))}</p></div>`;
            } else {
                lista.innerHTML = resultados.map(card).join('');
            }
            lista.scrollTop = 0;
            marcarAtivo();

            // Prévias assíncronas, só se este render ainda é o atual
            lista.querySelectorAll('.pv-card').forEach(async (el) => {
                const v = atual[+el.dataset.i]?.var;
                const txt = v ? await previa(v) : '';
                if (txt && id === renderId) {
                    const slot = el.querySelector('[data-prev]');
                    slot.textContent = `→ ${txt}`;
                    slot.classList.add('on');
                }
            });
        }

        function marcarAtivo() {
            lista.querySelectorAll('.pv-card').forEach((el) => {
                const on = +el.dataset.i === ativo;
                el.classList.toggle('ativo', on);
                el.setAttribute('aria-selected', on ? 'true' : 'false');
                if (on) {
                    input.setAttribute('aria-activedescendant', el.id);
                    el.scrollIntoView({ block: 'nearest', behavior: reduzido ? 'auto' : 'smooth' });
                }
            });
            if (ativo < 0) input.removeAttribute('aria-activedescendant');
        }

        async function usar(i, continuar) {
            const it = atual[i];
            if (!it) return;
            const el = lista.querySelector(`.pv-card[data-i="${i}"]`);
            if (el) {
                el.classList.remove('pv-ok');
                void el.offsetWidth;
                el.classList.add('pv-ok');
            }
            await inserir(it.var);
            if (continuar) {
                setTimeout(() => input.focus(), 30);
            } else {
                setTimeout(fechar, reduzido ? 0 : 160);
            }
        }

        lista.addEventListener('click', (e) => {
            const idea = e.target.closest('.pv-idea');
            if (idea) {
                input.value = idea.textContent;
                aba = 'sugestoes';
                pensar();
                input.focus();
                return;
            }
            const el = e.target.closest('.pv-card');
            if (!el) return;
            usar(+el.dataset.i, !!e.target.closest('.pv-add') || e.shiftKey);
        });
        lista.addEventListener('mousemove', (e) => {
            const el = e.target.closest('.pv-card');
            if (el && +el.dataset.i !== ativo) { ativo = +el.dataset.i; marcarAtivo(); }
        });

        let timer = null;
        function pensar() {
            wave.classList.add('pensando');
            clearTimeout(timer);
            timer = setTimeout(() => {
                render();
                wave.classList.remove('pensando');
            }, 140);
        }
        input.addEventListener('input', () => {
            // Ao descrever algo, volta para as sugestões
            if (aba !== 'sugestoes' && input.value.trim().split(' ').length > 1) aba = 'sugestoes';
            pensar();
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' && atual.length) { e.preventDefault(); ativo = (ativo + 1) % atual.length; marcarAtivo(); }
            else if (e.key === 'ArrowUp' && atual.length) { e.preventDefault(); ativo = (ativo - 1 + atual.length) % atual.length; marcarAtivo(); }
            else if (e.key === 'Enter' && ativo >= 0) { e.preventDefault(); usar(ativo, e.shiftKey); }
        });

        render();
        requestAnimationFrame(() => {
            overlay.classList.add('pv-in');
            input.focus();
        });
    }

    const api = { open, sugerir, INTENCOES, _norm: norm };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.PromptoVarsPanel = api;
})(typeof window !== 'undefined' ? window : globalThis);
