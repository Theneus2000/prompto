/**
 * 💾 PROMPTO SHARED MODULE
 * Funções compartilhadas entre Popup e Dashboard
 * Elimina duplicação de código e facilita manutenção
 * @version 1.26.0
 */

const PromptoShared = {
    // ========================================
    // 📏 CONSTANTES DE PRODUTO
    // ========================================

    /**
     * Limite de caracteres por prompto ("Fiscal de Letrinhas").
     * Fonte única de verdade: popup.js, dashboard.js e os rótulos das duas
     * UIs leem daqui, para que o texto nunca mais contradiga a validação.
     */
    MAX_CHARS: 50000,

    /**
     * Texto do rótulo do contador, derivado de MAX_CHARS.
     * @param {Function} getLocalizedNumber - conversor de número (opcional)
     */
    charLimitLabel(getLocalizedNumber = (n) => n.toLocaleString()) {
        return `/ ${getLocalizedNumber(PromptoShared.MAX_CHARS)} caracteres`;
    },

    // ========================================
    // 🤖 GEMINI (API de nuvem)
    // ========================================

    /**
     * Catálogo de modelos Gemini aceitos. A ordem define a ordem do <select>.
     * Mantenha em sincronia com as <option> de popup.html (#geminiModel).
     */
    GEMINI_MODELS: [
        { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (recomendado)' },
        { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (mais recente)' },
        { id: 'gemini-3-flash-preview', label: 'Gemini 3.0 Flash (Preview)' },
        { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' }
    ],

    /**
     * Modelo padrão quando nada foi salvo — ou quando o salvo saiu de linha.
     */
    DEFAULT_GEMINI_MODEL: 'gemini-3.5-flash',

    /**
     * Devolve um ID de modelo válido. Valores fora do catálogo (ex.: o antigo
     * 'gemini-1.5-flash', já descontinuado) caem no padrão atual, para que o
     * <select> nunca fique sem correspondência.
     * @param {string} model
     * @returns {string}
     */
    sanitizeGeminiModel(model) {
        const known = this.GEMINI_MODELS.some(m => m.id === model);
        return known ? model : this.DEFAULT_GEMINI_MODEL;
    },

    /**
     * Monta o generationConfig adequado ao modelo.
     * Os modelos Gemini 3.x rejeitam os parâmetros de amostragem herdados
     * (temperature / top_p / top_k) — enviá-los derruba a chamada inteira.
     * @param {string} model
     * @param {number} maxOutputTokens
     * @returns {Object}
     */
    buildGeminiGenerationConfig(model, maxOutputTokens = 1000) {
        const isGemini3 = /^gemini-3/.test(model || '');
        return isGemini3
            ? { maxOutputTokens }
            : { temperature: 0.7, maxOutputTokens };
    },

    // ========================================
    // 🎨 TEMAS E UI
    // ========================================

    /**
     * Aplica o tema atual ao documento
     * @param {string} theme - Nome do tema
     * @param {Function} t - Função de tradução (opcional)
     */
    applyTheme(theme, t = (k) => k) {
        const root = document.documentElement;
        const themes = {
            'dark': {
                '--bg': 'oklch(18% 0.04 260)',
                '--primary': 'oklch(75% 0.18 160)',
                '--secondary': 'oklch(70% 0.15 200)',
                '--accent': 'oklch(70% 0.25 250)',
                '--text': 'oklch(99% 0.01 260)'
            },
            'light': {
                '--bg': 'oklch(98% 0.01 260)',
                '--primary': 'oklch(60% 0.18 250)',
                '--secondary': 'oklch(55% 0.20 260)',
                '--accent': 'oklch(50% 0.22 200)',
                '--text': 'oklch(25% 0.03 260)'
            },
            'lavender': {
                '--bg': 'oklch(97% 0.01 290)',
                '--primary': 'oklch(60% 0.15 300)',
                '--secondary': 'oklch(55% 0.12 280)',
                '--accent': 'oklch(65% 0.18 270)',
                '--text': 'oklch(25% 0.06 290)'
            },
            'sunset': {
                '--bg': 'oklch(18% 0.04 300)',
                '--primary': 'oklch(75% 0.18 45)',
                '--secondary': 'oklch(70% 0.20 30)',
                '--accent': 'oklch(70% 0.25 330)',
                '--text': 'oklch(98% 0.01 300)'
            },
            'emerald': {
                '--bg': 'oklch(15% 0.05 160)',
                '--primary': 'oklch(75% 0.18 155)',
                '--secondary': 'oklch(70% 0.15 140)',
                '--accent': 'oklch(80% 0.20 170)',
                '--text': 'oklch(98% 0.01 160)'
            },
            'cyber': {
                '--bg': 'oklch(12% 0.03 240)',
                '--primary': 'oklch(80% 0.18 190)',
                '--secondary': 'oklch(75% 0.15 210)',
                '--accent': 'oklch(85% 0.22 150)',
                '--text': 'oklch(95% 0.02 200)'
            },
            'rose': {
                '--bg': 'oklch(15% 0.04 15)',
                '--primary': 'oklch(70% 0.22 15)',
                '--secondary': 'oklch(65% 0.18 30)',
                '--accent': 'oklch(75% 0.20 350)',
                '--text': 'oklch(98% 0.01 15)'
            },
            'synthwave': {
                '--bg': 'oklch(15% 0.12 290)',
                '--primary': 'oklch(65% 0.3 320)',
                '--secondary': 'oklch(70% 0.25 300)',
                '--accent': 'oklch(75% 0.25 190)',
                '--text': 'oklch(95% 0.05 320)'
            },
            'coffee': {
                '--bg': 'oklch(18% 0.04 45)',
                '--primary': 'oklch(65% 0.15 65)',
                '--secondary': 'oklch(60% 0.12 50)',
                '--accent': 'oklch(70% 0.18 80)',
                '--text': 'oklch(94% 0.03 70)'
            },
            'terminal': {
                '--bg': 'oklch(0% 0 0)',
                '--primary': 'oklch(75% 0.3 140)',
                '--secondary': 'oklch(70% 0.25 130)',
                '--accent': 'oklch(80% 0.35 150)',
                '--text': 'oklch(85% 0.22 140)'
            },
            'platinum': {
                '--bg': 'oklch(90% 0 0)',
                '--primary': 'oklch(45% 0.05 250)',
                '--secondary': 'oklch(40% 0.04 260)',
                '--accent': 'oklch(55% 0.06 240)',
                '--text': 'oklch(25% 0.02 250)'
            },
            'glass': {
                '--bg': 'oklch(16% 0.06 260)',
                '--primary': 'oklch(72% 0.22 250)',
                '--secondary': 'oklch(68% 0.18 250)',
                '--accent': 'oklch(82% 0.15 200)',
                '--text': 'oklch(99% 0.01 260)'
            }
        };

        const selectedTheme = themes[theme] || themes['dark'];
        Object.entries(selectedTheme).forEach(([key, value]) => {
            root.style.setProperty(key, value);
        });

        // Atualizar ícone
        this.updateThemeIcon(theme);
        
        return selectedTheme;
    },

    /**
     * Atualiza o ícone do tema no botão
     * @param {string} theme - Nome do tema
     */
    updateThemeIcon(theme) {
        const icons = {
            'dark': '🌙',
            'light': '☀️',
            'lavender': '🪻',
            'sunset': '🌅',
            'emerald': '🌲',
            'cyber': '🤖',
            'rose': '🌹',
            'synthwave': '👾',
            'coffee': '☕',
            'terminal': '📟',
            'platinum': '💿',
            'glass': '🧊'
        };

        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.textContent = icons[theme] || icons['dark'];
            themeToggle.title = `Tema: ${theme}`;
        }
    },

    // ========================================
    // 💾 STORAGE E DADOS
    // ========================================

    /**
     * Comprime dados do snippet para economizar espaço
     * @param {Object} data - Dados do snippet
     * @returns {Object} Dados comprimidos
     */
    compressSnippetData(data) {
        return {
            e: data.expansion,
            g: data.group,
            t: data.type,
            u: data.usage || 0,
            p: data.pinned || false
        };
    },

    /**
     * Descomprime e adapta dados do snippet
     * @param {Object} value - Valor do storage
     * @returns {Object} Dados descomprimidos
     */
    decompressAndAdaptSnippets(value) {
        if (value.e !== undefined) {
            // Formato comprimido
            return {
                expansion: value.e,
                group: value.g,
                type: value.t,
                usage: value.u || 0,
                pinned: value.p || false
            };
        }
        // Formato normal
        return {
            expansion: value.expansion,
            group: value.group,
            type: value.type,
            usage: value.usage || 0,
            pinned: value.pinned || false
        };
    },

    /**
     * Formata o tempo economizado em formato legível
     * @param {number} chars - Caracteres economizados
     * @param {Function} t - Função de tradução
     * @returns {string} Tempo formatado
     */
    formatTimeSaved(chars, t = (k) => k) {
        const minutes = chars / 200; // Média: 200 caracteres por minuto
        if (minutes < 1) return `${Math.round(minutes * 60)} ${t('unit_seconds') || 'segundos'}`;
        if (minutes < 60) return `${Math.floor(minutes)} ${t('unit_minutes') || 'minutos'}`;
        const hours = minutes / 60;
        if (hours < 24) return `${hours.toFixed(1)} ${t('unit_hours') || 'horas'}`;
        const days = hours / 24;
        if (days < 30) return `${days.toFixed(1)} ${t('unit_days') || 'dias'}`;
        return `${(days / 30).toFixed(1)} ${t('unit_months') || 'meses'}`;
    },

    // ========================================
    // 🎯 UTILITÁRIOS
    // ========================================

    /**
     * Debounce para funções
     * @param {Function} func - Função a ser executada
     * @param {number} wait - Tempo de espera em ms
     * @returns {Function} Função com debounce
     */
    debounce(func, wait = 300) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    /**
     * Carrega dinamicamente um script do módulo (lazy load) uma única vez.
     * Usado para módulos que só são necessários sob demanda (FormulaWizard,
     * PromptFormatter), mantendo-os fora do caminho crítico de inicialização.
     * @param {string} src - Caminho relativo do módulo (ex: 'src/modules/FormulaWizard.js')
     * @returns {Promise<void>}
     */
    loadScriptOnce(src) {
        if (this._loadedScripts === undefined) this._loadedScripts = {};
        if (this._loadingScripts === undefined) this._loadingScripts = {};

        // Já carregado antes: resolve imediatamente.
        if (this._loadedScripts[src]) return Promise.resolve();
        // Carregamento em andamento: compartilha a mesma Promise (evita carregar 2x).
        if (this._loadingScripts[src]) return this._loadingScripts[src];

        const p = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = chrome.runtime.getURL(src);
            s.onload = () => {
                this._loadedScripts[src] = true;
                delete this._loadingScripts[src];
                resolve();
            };
            s.onerror = () => {
                delete this._loadingScripts[src];
                reject(new Error('Falha ao carregar módulo: ' + src));
            };
            document.head.appendChild(s);
        });
        this._loadingScripts[src] = p;
        return p;
    },

    /**
     * Pré-carrega em background (idle) os módulos usados sob demanda
     * (FormulaWizard, PromptFormatter), para que já estejam prontos quando
     * o usuário clicar. Não bloqueia a renderização inicial: só roda após
     * a interface estar visível e o navegador estar ocioso.
     */
    preloadModules() {
        const loadBoth = () => {
            this.loadScriptOnce('src/modules/FormulaWizard.js').catch(() => {});
            this.loadScriptOnce('src/modules/PromptFormatter.js').catch(() => {});
        };
        if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(loadBoth, { timeout: 2000 });
        } else {
            setTimeout(loadBoth, 1500);
        }
    },

    /**
     * Gera um UUID v4
     * @returns {string} UUID
     */
    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    },

    /**
     * Acessibilidade: dá nome acessível a botões só-ícone (emoji, ×, <i>/<svg>)
     * que não têm aria-label. Usa o title; para "×" sem title, usa "Fechar".
     * Chamado no fim de applyLanguage() do popup e do dashboard (re-roda na troca de idioma).
     * @param {Object} dict - dicionário do idioma atual (translations[lang])
     * @param {ParentNode} [root=document]
     */
    applyIconButtonLabels(dict, root) {
        const scope = root || document;
        const closeLabel = (dict && dict.a11y_close) || 'Fechar';
        scope.querySelectorAll('button, [role="button"]').forEach((el) => {
            if (el.hasAttribute('aria-labelledby')) return;
            const auto = el.getAttribute('data-a11y-auto') === '1';
            if (el.hasAttribute('aria-label') && !auto) return; // rótulo escrito à mão vence
            const text = (el.textContent || '').trim();
            // Texto curto sem letras = ícone/emoji/símbolo
            if (text.length > 3 || /\p{L}{2,}/u.test(text)) return;
            let label = (el.getAttribute('title') || '').trim();
            if (!label && /^[×✕✖xX]$/.test(text)) label = closeLabel;
            if (!label) return;
            el.setAttribute('aria-label', label);
            el.setAttribute('data-a11y-auto', '1');
        });
    },

    /**
     * Acessibilidade de modais [role="dialog"]: ao abrir, foca o primeiro controle;
     * Tab/Shift+Tab ficam presos dentro; Esc aciona o botão de fechar (button[id^="close"]);
     * ao fechar, devolve o foco a quem abriu. Observa só os próprios modais
     * (atributos style/class), nunca o documento inteiro. Idempotente.
     * @param {ParentNode} [root=document]
     */
    enhanceDialogs(root) {
        const scope = root || document;
        const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
        const isOpen = (el) => el.isConnected && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
        const visibleFocusables = (el) => Array.from(el.querySelectorAll(FOCUSABLE)).filter((n) => n.offsetParent !== null || n === document.activeElement);

        scope.querySelectorAll('[role="dialog"]').forEach((dlg) => {
            if (dlg.__promptoA11y) return;
            dlg.__promptoA11y = true;
            let opener = null;
            let wasOpen = isOpen(dlg);

            const onOpen = () => {
                opener = document.activeElement;
                const items = visibleFocusables(dlg);
                const target = items.find((n) => !n.matches('button[id^="close"]')) || items[0];
                if (target) target.focus({ preventScroll: true });
            };
            const onClose = () => {
                if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
                opener = null;
            };

            new MutationObserver(() => {
                const open = isOpen(dlg);
                if (open === wasOpen) return;
                wasOpen = open;
                open ? onOpen() : onClose();
            }).observe(dlg, { attributes: true, attributeFilter: ['style', 'class'] });

            dlg.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    const closeBtn = dlg.querySelector('button[id^="close"]');
                    if (closeBtn) { e.preventDefault(); e.stopPropagation(); closeBtn.click(); }
                    return;
                }
                if (e.key !== 'Tab') return;
                const items = visibleFocusables(dlg);
                if (!items.length) return;
                const first = items[0];
                const last = items[items.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            });
        });
    },

    /**
     * Escapa texto puro para interpolação segura em HTML.
     * (Antes se chamava sanitizeHTML, mas não sanitizava: só escapava.)
     * @param {string} text - Texto puro
     * @returns {string} Texto com & < > " ' escapados
     */
    escapeHTML(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    /**
     * Sanitiza HTML de fonte não confiável (ex.: arquivo importado), mantendo a
     * formatação: remove tags perigosas, handlers on*, e URLs javascript:/vbscript:/data:
     * não-imagem. Mesmas regras do sanitizeHtml do content.js (aplicado na expansão).
     * @param {string} html - HTML a ser sanitizado
     * @returns {string} HTML sanitizado
     */
    sanitizeHTML(html) {
        if (typeof html !== 'string' || !html.includes('<')) return html;
        const template = document.createElement('template');
        template.innerHTML = html;
        const BLOCKED = ['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'style', 'form'];
        const URL_ATTRS = ['href', 'src', 'xlink:href', 'action', 'formaction'];
        const walk = (node) => {
            for (const child of Array.from(node.children || [])) {
                if (BLOCKED.includes(child.tagName.toLowerCase())) { child.remove(); continue; }
                for (const attr of Array.from(child.attributes)) {
                    const name = attr.name.toLowerCase();
                    const val = attr.value.trim();
                    if (name.startsWith('on') || name === 'srcdoc') {
                        child.removeAttribute(attr.name);
                    } else if (URL_ATTRS.includes(name) && /^(javascript|vbscript):/i.test(val)) {
                        child.removeAttribute(attr.name);
                    } else if (URL_ATTRS.includes(name) && /^data:(?!image\/(png|jpe?g|gif|webp))/i.test(val)) {
                        child.removeAttribute(attr.name);
                    }
                }
                walk(child);
            }
        };
        walk(template.content);
        return template.innerHTML;
    },

    /**
     * Strip HTML tags e normaliza newlines
     * @param {string} html - HTML a ser processado
     * @returns {string} Texto limpo
     */
    stripHtmlAndNormalizeNewlines(html) {
        if (!html) return '';
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        let text = tmp.textContent || tmp.innerText || '';
        // Normaliza diferentes tipos de quebra de linha para \n
        text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        return text;
    },

    // ========================================
    // 📊 GAMIFICAÇÃO
    // ========================================

    /**
     * Calcula o nível baseado nos pontos
     * @param {number} totalPoints - Pontos totais
     * @returns {Object} Informações do nível
     */
    calculateLevel(totalPoints) {
        const thresholds = [
            0,        // Level 1
            3000,     // Level 2
            9000,     // Level 3
            18000,    // Level 4
            54000,    // Level 5
            144000,   // Level 6
            432000,   // Level 7
            1296000,  // Level 8
            3024000,  // Level 9
            12960000  // Level 10
        ];

        let level = 1;
        for (let i = 0; i < thresholds.length; i++) {
            if (totalPoints >= thresholds[i]) {
                level = i + 1;
            } else {
                break;
            }
        }

        const currentThreshold = thresholds[level - 1];
        const nextThreshold = thresholds[level] || thresholds[thresholds.length - 1] * 1.5;
        const progressPercent = ((totalPoints - currentThreshold) / (nextThreshold - currentThreshold)) * 100;

        return {
            level,
            currentThreshold,
            nextThreshold,
            progressPercent: Math.min(progressPercent, 100),
            isMaxLevel: level >= 10
        };
    },

    /**
     * Retorna o visual do nível (ASCII art)
     * @param {number} level - Nível
     * @returns {string} HTML com visual
     */
    getLevelVisual(level) {
        const drawings = {
            1: `<div style="font-size: 60px;">🌱</div>`,
            2: `<div style="font-size: 60px;">🌿</div>`,
            3: `<div style="font-size: 60px;">⚡</div>`,
            4: `<div style="font-size: 60px;">🚀</div>`,
            5: `<div style="font-size: 60px;">🤖</div>`,
            6: `<div style="font-size: 60px;">⚙️</div>`,
            7: `<div style="font-size: 60px;">💻</div>`,
            8: `<div style="font-size: 60px;">⏰</div>`,
            9: `<div style="font-size: 60px;">🔮</div>`,
            10: `<div style="font-size: 80px; filter: drop-shadow(0 0 20px oklch(80% 0.22 85));">👑</div>`
        };
        return drawings[level] || drawings[1];
    },

    // ========================================
    // 🌐 LOCALIZAÇÃO
    // ========================================

    /**
     * Detecta o idioma do navegador
     * @returns {string} Código do idioma (pt_BR, en, es)
     */
    detectLanguage() {
        const lang = navigator.language || navigator.userLanguage || 'pt-BR';
        if (lang.startsWith('pt')) return 'pt_BR';
        if (lang.startsWith('en')) return 'en';
        if (lang.startsWith('es')) return 'es';
        return 'pt_BR';
    },

    // ========================================
    // 🔎 CONSULTAS CNPJ / CEP (cadeia de fallback)
    // ========================================

    /**
     * Consulta CNPJ pela cadeia OpenCNPJ → Minha Receita → BrasilAPI.
     * A cadeia vive no service worker; aqui só despachamos a mensagem.
     * @param {string} cnpj - 14 dígitos
     * @returns {Promise<Object|null>} payload no formato BrasilAPI
     */
    lookupCNPJ(cnpj) {
        return this._lookupViaWorker(
            'lookupCNPJ',
            { cnpj },
            `https://brasilapi.com.br/api/cnpj/v1/${cnpj}`
        );
    },

    /**
     * Traduz o regime tributário do payload de CNPJ (schema BrasilAPI) para
     * texto pronto. O Simples/MEI vem de opcao_pelo_simples/opcao_pelo_mei
     * (true = sim, false = não, null = outros/não informado); fora do Simples
     * usamos a forma de tributação mais recente de regime_tributario.
     * @param {Object} d - payload normalizado do CNPJ
     * @returns {{simples: string, mei: string, regime: string, porte: string}}
     */
    cnpjRegime(d) {
        const dados = d || {};
        const simplesFlag = dados.opcao_pelo_simples;
        const meiFlag = dados.opcao_pelo_mei;
        const lista = Array.isArray(dados.regime_tributario)
            ? dados.regime_tributario.filter((r) => r && r.forma_de_tributacao)
            : [];
        const ultimo = lista.reduce(
            (a, b) => ((Number(b.ano) || 0) >= (Number(a.ano) || 0) ? b : a),
            lista[0] || null
        );
        return {
            simples: simplesFlag === true ? 'Sim' : (simplesFlag === false ? 'Não' : 'Não informado'),
            mei: meiFlag === true ? 'Sim' : (meiFlag === false ? 'Não' : 'Não informado'),
            regime: simplesFlag === true
                ? (meiFlag === true ? 'SIMPLES NACIONAL (MEI)' : 'SIMPLES NACIONAL')
                : (ultimo ? ultimo.forma_de_tributacao
                    : (simplesFlag === false ? 'Não optante do Simples Nacional' : 'Não informado')),
            porte: dados.porte || dados.porte_empresa || ''
        };
    },

    /**
     * Data de abertura (início de atividade) do CNPJ em DD/MM/AAAA.
     * OpenCNPJ, Minha Receita e BrasilAPI entregam `data_inicio_atividade`
     * como "AAAA-MM-DD"; um valor em outro formato volta como veio.
     * @param {Object} d - payload normalizado do CNPJ
     * @returns {string} data formatada, ou '' se ausente
     */
    cnpjAbertura(d) {
        const raw = String((d && (d.data_inicio_atividade || d.data_abertura)) || '').trim();
        const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? `${m[3]}/${m[2]}/${m[1]}` : raw;
    },

    /**
     * Consulta CEP pela cadeia ViaCEP → BrasilAPI v2.
     * @param {string} cep - 8 dígitos
     * @returns {Promise<Object|null>} payload no formato ViaCEP
     */
    lookupCEP(cep) {
        return this._lookupViaWorker(
            'lookupCEP',
            { cep },
            `https://viacep.com.br/ws/${cep}/json/`
        );
    },

    /**
     * Pergunta ao service worker. Se ele estiver indisponível (extensão recém
     * recarregada, contexto invalidado), tenta uma última vez direto no
     * provedor de sobrevida — cujo formato já é o formato normalizado.
     * @param {string} action
     * @param {Object} params
     * @param {string} lastResortUrl
     * @returns {Promise<Object|null>}
     */
    async _lookupViaWorker(action, params, lastResortUrl) {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            try {
                const res = await chrome.runtime.sendMessage(Object.assign({ action }, params));
                if (res && res.ok) return res.data;
            } catch (e) {
                // Worker indisponível — cai no fetch direto abaixo.
            }
        }
        // Sem URL de sobrevida (cotação/clima): desiste e devolve null.
        if (!lastResortUrl) return null;
        try {
            const r = await fetch(lastResortUrl);
            if (!r.ok) return null;
            const d = await r.json();
            return (d && !d.erro) ? d : null;
        } catch (e) {
            return null;
        }
    },

    // ========================================
    // 💱 COTAÇÃO DE MOEDAS E 🌤️ CLIMA
    // ========================================

    /**
     * TTLs curtos em memória (ms). Só na sessão: nada disso vai para storage.
     * Câmbio e clima mudam pouco em minutos, então evitar repetir a chamada
     * quando o mesmo snippet tem várias variáveis iguais.
     */
    CACHE_TTL: { cotacao: 300000, clima: 600000 },

    _cache: {},

    _cacheGet(chave, ttl) {
        const hit = this._cache[chave];
        return (hit && (Date.now() - hit.em) < ttl) ? hit.valor : undefined;
    },

    _cacheSet(chave, valor) {
        this._cache[chave] = { em: Date.now(), valor };
        return valor;
    },

    /**
     * Cotação de uma moeda contra o BRL.
     * @param {string} moeda - ISO de 3 letras (USD, EUR, GBP...)
     * @param {boolean} oficial - true = só BACEN/PTAX, sem cair no AwesomeAPI
     * @returns {Promise<Object|null>}
     */
    async lookupCotacao(moeda, oficial = false) {
        const codigo = String(moeda || '').trim().toUpperCase();
        const chave = `cot:${codigo}:${oficial ? 'ptax' : 'auto'}`;
        const hit = this._cacheGet(chave, this.CACHE_TTL.cotacao);
        if (hit !== undefined) return hit;
        const data = await this._lookupViaWorker('lookupCotacao', { moeda: codigo, oficial }, null);
        return data ? this._cacheSet(chave, data) : null;
    },

    /**
     * Clima atual + mín/máx de hoje para uma cidade.
     * @param {string} cidade
     * @returns {Promise<Object|null>}
     */
    async lookupClima(cidade) {
        const nome = String(cidade || '').trim();
        const chave = `cli:${nome.toLowerCase()}`;
        const hit = this._cacheGet(chave, this.CACHE_TTL.clima);
        if (hit !== undefined) return hit;
        const data = await this._lookupViaWorker('lookupClima', { cidade: nome }, null);
        return data ? this._cacheSet(chave, data) : null;
    },

    /**
     * Códigos de tempo WMO (Open-Meteo) em pt-BR.
     * ATRIBUIÇÃO: dados de clima do Open-Meteo, licença CC BY 4.0.
     */
    WMO: {
        0: 'Céu limpo', 1: 'Predominantemente limpo', 2: 'Parcialmente nublado', 3: 'Nublado',
        45: 'Névoa', 48: 'Névoa com geada',
        51: 'Garoa fraca', 53: 'Garoa', 55: 'Garoa forte',
        56: 'Garoa gelada fraca', 57: 'Garoa gelada forte',
        61: 'Chuva fraca', 63: 'Chuva moderada', 65: 'Chuva forte',
        66: 'Chuva gelada fraca', 67: 'Chuva gelada forte',
        71: 'Neve fraca', 73: 'Neve moderada', 75: 'Neve forte', 77: 'Grãos de neve',
        80: 'Pancadas de chuva fracas', 81: 'Pancadas de chuva', 82: 'Pancadas de chuva fortes',
        85: 'Pancadas de neve fracas', 86: 'Pancadas de neve fortes',
        95: 'Trovoada', 96: 'Trovoada com granizo fraco', 99: 'Trovoada com granizo forte'
    },

    _numeroBR(n, casas = 4) {
        if (typeof n !== 'number' || isNaN(n)) return '';
        // minimum nunca pode passar de maximum: com casas=1 isso estourava
        // RangeError e derrubava a expansao inteira.
        return n.toLocaleString('pt-BR', {
            minimumFractionDigits: Math.min(2, casas),
            maximumFractionDigits: casas
        });
    },

    /**
     * Formata a cotação para inserção em texto.
     * Campos: compra (padrão) | venda | data | hora | fonte | variacao
     * @returns {string} vazio quando não há dado — o chamador troca por placeholder
     */
    formatCotacao(d, campo) {
        if (!d) return '';
        switch ((campo || 'compra').toLowerCase()) {
            case 'venda': return this._numeroBR(d.venda);
            case 'compra': return this._numeroBR(d.compra);
            case 'data': return d.data || '';
            case 'hora': return d.hora || '';
            case 'fonte': return d.fonte || '';
            case 'variacao': case 'variação': return (typeof d.variacao === 'number') ? this._numeroBR(d.variacao) : '';
            default: return this._numeroBR(d.compra);
        }
    },

    /**
     * Formata o clima para inserção em texto.
     * Campos: vazio = resumo legível | temp | max | min | condicao | cidade
     * @returns {string} vazio quando não há dado
     */
    formatClima(d, campo) {
        if (!d) return '';
        switch ((campo || '').toLowerCase()) {
            case 'temp': case 'atual': return this._numeroBR(d.temp, 1);
            case 'max': case 'maxima': case 'máxima': return this._numeroBR(d.max, 1);
            case 'min': case 'minima': case 'mínima': return this._numeroBR(d.min, 1);
            case 'condicao': case 'condição': return this.WMO[d.codigo] || '';
            case 'cidade': return [d.cidade, d.uf].filter(Boolean).join(' - ');
            default: {
                const partes = [];
                if (typeof d.temp === 'number') partes.push(`${this._numeroBR(d.temp, 1)}°C`);
                if (this.WMO[d.codigo]) partes.push(this.WMO[d.codigo]);
                if (typeof d.min === 'number') partes.push(`mín ${this._numeroBR(d.min, 1)}°C`);
                if (typeof d.max === 'number') partes.push(`máx ${this._numeroBR(d.max, 1)}°C`);
                return [d.cidade, partes.join(', ')].filter(Boolean).join(': ');
            }
        }
    },

    /**
     * "USD|venda" -> { valor: 'USD', campo: 'venda' }
     * O pipe separa o argumento do campo pedido, como em {{clima:São Paulo|max}}.
     */
    splitVarArg(raw) {
        const s = String(raw || '').trim();
        const i = s.indexOf('|');
        return i < 0
            ? { valor: s, campo: '' }
            : { valor: s.slice(0, i).trim(), campo: s.slice(i + 1).trim().toLowerCase() };
    },

    // ========================================
    // 🧠 CHROME BUILT-IN AI (on-device, custo zero)
    // ========================================

    /**
     * A IA on-device do Chrome está utilizável neste contexto?
     * 'downloadable'/'downloading' contam como sim: o create() dispara o
     * download do modelo e só resolve quando ele estiver pronto.
     * @returns {Promise<boolean>}
     */
    async hasBuiltInAI() {
        if (typeof LanguageModel === 'undefined') return false;
        try {
            const status = await LanguageModel.availability();
            return status === 'available' ||
                   status === 'downloadable' ||
                   status === 'downloading';
        } catch (e) {
            return false;
        }
    },

    /**
     * Gera texto com a IA local do Chrome. Roda na máquina, sem chave de API
     * e sem custo — deve ser tentada antes de qualquer chamada paga.
     * @param {string} prompt
     * @returns {Promise<string>}
     */
    async builtInAIPrompt(prompt, timeoutMs = 10000) {
        const session = await this._raceTimeout(LanguageModel.create(), timeoutMs);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            return await this._raceTimeout(
                session.prompt(prompt, { signal: controller.signal }),
                timeoutMs
            );
        } finally {
            clearTimeout(timer);
            if (session && typeof session.destroy === 'function') session.destroy();
        }
    },

    /**
     * Caminho da IA local para o pipeline de expansão: tenta a on-device e
     * devolve null se ela não der conta, para o chamador cair na nuvem sem
     * precisar tratar exceção. Nunca lança — a expansão não pode travar.
     *
     * Só entra quando o modelo JÁ está baixado ('available'). Os estados
     * 'downloadable'/'downloading' significam baixar vários GB no meio da
     * digitação do usuário, o que custa mais caro que a chamada paga.
     *
     * @param {string} prompt
     * @param {number} timeoutMs
     * @returns {Promise<string|null>}
     */
    async localAIPrompt(prompt, timeoutMs = 10000) {
        // Content scripts rodam em isolated world: a doc do Prompt API só
        // garante top-level window, então aqui é melhor-esforço. Se o global
        // não existir neste contexto, devolve null e a nuvem assume.
        if (typeof LanguageModel === 'undefined') return null;

        try {
            const availability = await LanguageModel.availability();
            if (availability !== 'available') return null;

            if (!this._localAISession) {
                this._localAISession = await this._raceTimeout(LanguageModel.create(), timeoutMs);
            }
            const session = this._localAISession;

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), timeoutMs);
            try {
                // AbortSignal E race: se a implementacao ignorar o signal, o
                // race ainda garante que a expansao nao fica pendurada.
                const text = await this._raceTimeout(
                    session.prompt(prompt, { signal: controller.signal }),
                    timeoutMs
                );
                return (text && String(text).trim()) ? String(text).trim() : null;
            } finally {
                clearTimeout(timer);
            }
        } catch (e) {
            // Sessão morta ou modelo descarregado: esquece a sessão e cai na nuvem.
            // Nada disso é persistido — a decisão é refeita na próxima expansão.
            this._localAISession = null;
            return null;
        }
    },

    /**
     * Rejeita se a promise não resolver a tempo. Usado onde a API não aceita
     * AbortSignal (LanguageModel.create), para nada pendurar a expansão.
     * @param {Promise} promise
     * @param {number} ms
     * @returns {Promise<*>}
     */
    _raceTimeout(promise, ms) {
        return Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('Prompto: timeout da IA local')), ms))
        ]);
    },

    /**
     * Recorta o primeiro objeto JSON de uma resposta de modelo, tolerando
     * cercas de markdown (```json ... ```) ao redor.
     * @param {string} text
     * @returns {Object}
     */
    parseAIJson(text) {
        let jsonText = String(text || '').trim();
        if (jsonText.includes('```')) {
            const match = jsonText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
            if (match) jsonText = match[1];
        }
        return JSON.parse(jsonText);
    }
};

// Exportar para uso em módulos ou como global
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PromptoShared;
} else {
    window.PromptoShared = PromptoShared;
}
