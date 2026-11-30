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
    // 🏛️ CNPJ — SÓCIOS, CAPITAL E NATUREZA (Societário)
    // ========================================

    /**
     * Campos societários do payload de CNPJ. Os três provedores trazem os
     * dados com pequenas diferenças: o OpenCNPJ usa `QSA` (maiúsculo) e o
     * capital como texto "1000,00"; Minha Receita/BrasilAPI usam `qsa` e
     * capital numérico.
     * @param {Object} d - payload do CNPJ
     * @param {string} field - campo pedido na variável
     * @returns {string|null} null quando o campo não é societário (o chamador segue)
     */
    cnpjCampoSocietario(d, field) {
        const dados = d || {};
        switch (field) {
            case 'socios': case 'qsa':
                return this._cnpjSocios(dados).map((s) => s.qualificacao ? `${s.nome} (${s.qualificacao})` : s.nome).join('; ');
            case 'socios_nomes':
                return this._cnpjSocios(dados).map((s) => s.nome).join(', ');
            case 'administradores': {
                const adm = this._cnpjSocios(dados).filter((s) => /administrador|diretor|presidente|titular/i.test(s.qualificacao));
                return adm.map((s) => s.qualificacao ? `${s.nome} (${s.qualificacao})` : s.nome).join('; ');
            }
            case 'capital': case 'capital_social': {
                const v = this._cnpjCapital(dados);
                return v === null ? '' : this.formatarMoeda(v);
            }
            case 'capital_extenso': {
                const v = this._cnpjCapital(dados);
                return v === null ? '' : `${this.formatarMoeda(v)} (${this.valorPorExtenso(v)})`;
            }
            case 'natureza': case 'natureza_juridica':
                return this._cnpjNatureza(dados);
            case 'data_situacao': {
                const raw = String(dados.data_situacao_cadastral || '').trim();
                const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
                return m ? `${m[3]}/${m[2]}/${m[1]}` : raw;
            }
            default:
                return null;
        }
    },

    /** Linhas societárias extras para a saída completa de {{cnpj:...}}. */
    cnpjLinhasSocietarias(d) {
        const natureza = this._cnpjNatureza(d || {});
        const capital = this._cnpjCapital(d || {});
        return [
            natureza ? `Natureza Jurídica: ${natureza}` : '',
            capital !== null ? `Capital Social: ${this.formatarMoeda(capital)}` : ''
        ].filter(Boolean);
    },

    _cnpjSocios(d) {
        const lista = Array.isArray(d.qsa) ? d.qsa : (Array.isArray(d.QSA) ? d.QSA : []);
        return lista
            .map((s) => {
                const q = s && s.qualificacao_socio;
                return {
                    nome: String((s && (s.nome_socio || s.nome)) || '').trim(),
                    qualificacao: String((q && typeof q === 'object' ? q.descricao : q) || '').trim()
                };
            })
            .filter((s) => s.nome);
    },

    _cnpjCapital(d) {
        const raw = d.capital_social;
        if (raw === undefined || raw === null || raw === '') return null;
        const n = typeof raw === 'number' ? raw : this.parseValorBR(String(raw));
        return (typeof n === 'number' && isFinite(n)) ? n : null;
    },

    _cnpjNatureza(d) {
        const desc = String(d.natureza_juridica || '').trim();
        const cod = String(d.codigo_natureza_juridica || '').replace(/\D/g, '');
        if (!desc) return '';
        // "2062" -> "206-2", formato da tabela de naturezas jurídicas da RFB.
        if (cod.length === 4 && !/^\d{3}-\d/.test(desc)) return `${cod.slice(0, 3)}-${cod.slice(3)} – ${desc}`;
        return desc;
    },

    // ========================================
    // ✍️ NÚMEROS E VALORES POR EXTENSO (pt-BR)
    // ========================================

    _EXT: {
        unidades: ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove',
            'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'],
        dezenas: ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'],
        centenas: ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'],
        escalas: [null, null, ['milhão', 'milhões'], ['bilhão', 'bilhões'], ['trilhão', 'trilhões']]
    },

    /** 0..999 por extenso. `fem` troca um/dois/-entos por uma/duas/-entas. */
    _extensoCentena(n, fem) {
        const E = this._EXT;
        if (n === 100) return 'cem';
        const partes = [];
        const c = Math.floor(n / 100);
        const r = n % 100;
        if (c) partes.push(fem && c > 1 ? E.centenas[c].replace(/os$/, 'as') : E.centenas[c]);
        if (r) {
            const fx = (w) => (fem ? (w === 'um' ? 'uma' : (w === 'dois' ? 'duas' : w)) : w);
            if (r < 20) partes.push(fx(E.unidades[r]));
            else {
                const u = r % 10;
                partes.push(u ? `${E.dezenas[Math.floor(r / 10)]} e ${fx(E.unidades[u])}` : E.dezenas[Math.floor(r / 10)]);
            }
        }
        return partes.join(' e ');
    },

    /**
     * Inteiro por extenso (até trilhões). "mil" nunca leva "um" antes; o "e"
     * entre grupos só entra antes do último grupo quando ele é < 100 ou uma
     * centena redonda ("mil e cem", "mil e cinquenta", "mil duzentos e trinta").
     * @param {number} n
     * @param {boolean} fem - gênero feminino (quotas, ações)
     */
    numeroPorExtenso(n, fem = false) {
        n = Math.floor(Math.abs(Number(n) || 0));
        if (n === 0) return 'zero';
        if (n >= 1e15) return String(n);
        const grupos = [];
        for (let x = n; x > 0; x = Math.floor(x / 1000)) grupos.push(x % 1000);
        const partes = [];
        for (let i = grupos.length - 1; i >= 0; i--) {
            const g = grupos[i];
            if (!g) continue;
            let txt;
            if (i === 0) txt = this._extensoCentena(g, fem);
            else if (i === 1) txt = g === 1 ? 'mil' : `${this._extensoCentena(g, fem)} mil`;
            else {
                // milhão/bilhão são substantivos masculinos: "dois milhões" mesmo em fem.
                const [sing, plur] = this._EXT.escalas[i];
                txt = `${this._extensoCentena(g, false)} ${g === 1 ? sing : plur}`;
            }
            partes.push({ txt, g, i });
        }
        return partes.map((p, idx) => {
            if (idx === 0) return p.txt;
            const ultimo = idx === partes.length - 1;
            return (ultimo && (p.g < 100 || p.g % 100 === 0)) ? `e ${p.txt}` : p.txt;
        }).join(' ');
    },

    /**
     * Valor em reais por extenso: "mil e quinhentos reais e vinte centavos".
     * Milhão redondo pede "de": "um milhão de reais".
     * @param {number} valor
     */
    valorPorExtenso(valor) {
        const v = Number(valor);
        if (!isFinite(v)) return '';
        const centavosTotal = Math.round(Math.abs(v) * 100);
        const inteiro = Math.floor(centavosTotal / 100);
        const cent = centavosTotal % 100;
        const partes = [];
        if (inteiro > 0) {
            const de = inteiro >= 1e6 && inteiro % 1e6 === 0 ? ' de' : '';
            partes.push(`${this.numeroPorExtenso(inteiro)}${de} ${inteiro === 1 ? 'real' : 'reais'}`);
        }
        if (cent > 0) partes.push(`${this.numeroPorExtenso(cent)} ${cent === 1 ? 'centavo' : 'centavos'}`);
        if (!partes.length) return 'zero real';
        return (v < 0 ? 'menos ' : '') + partes.join(' e ');
    },

    /**
     * Lê valores no formato brasileiro ou simples: "R$ 1.500,00", "1500,5",
     * "1500.50", "1.500". Retorna null quando não há número.
     */
    parseValorBR(s) {
        let t = String(s || '').replace(/[^\d,.\-]/g, '');
        if (!/\d/.test(t)) return null;
        if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
        else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
        const n = parseFloat(t);
        return isFinite(n) ? n : null;
    },

    formatarMoeda(n) {
        return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    },

    // ========================================
    // 📅 DATAS POR EXTENSO, FERIADOS E DIAS ÚTEIS
    // ========================================

    MESES_EXTENSO: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
        'setembro', 'outubro', 'novembro', 'dezembro'],

    /**
     * "18/11/2026", "18/11/26", "2026-11-18", "hoje" ou vazio (= hoje).
     * @returns {Date|null} meia-noite local, ou null se inválida
     */
    parseDataBR(s) {
        const t = String(s || '').trim().toLowerCase();
        const hoje = new Date();
        if (!t || t === 'hoje') return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
        let a, m, d;
        let r = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/);
        if (r) { d = +r[1]; m = +r[2]; a = +r[3]; if (a < 100) a += 2000; }
        else if ((r = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) { a = +r[1]; m = +r[2]; d = +r[3]; }
        else return null;
        const dt = new Date(a, m - 1, d);
        return (dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d) ? dt : null;
    },

    formatarDataBR(dt) {
        return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
    },

    /** "dezoito de novembro de dois mil e vinte e seis" (dia 1 = "primeiro"). */
    dataPorExtenso(dt) {
        const dia = dt.getDate() === 1 ? 'primeiro' : this.numeroPorExtenso(dt.getDate());
        return `${dia} de ${this.MESES_EXTENSO[dt.getMonth()]} de ${this.numeroPorExtenso(dt.getFullYear())}`;
    },

    /** "Aos dezoito dias do mês de novembro do ano de dois mil e vinte e seis". */
    dataAta(dt) {
        const d = dt.getDate();
        const inicio = d === 1 ? 'Ao primeiro dia' : `Aos ${this.numeroPorExtenso(d)} dias`;
        return `${inicio} do mês de ${this.MESES_EXTENSO[dt.getMonth()]} do ano de ${this.numeroPorExtenso(dt.getFullYear())}`;
    },

    _feriadosCache: {},

    /**
     * Feriados nacionais do ano, calculados localmente (sem rede), no mesmo
     * critério do calendário ANBIMA/bancário: os fixos de lei + Carnaval
     * (segunda e terça), Sexta-feira Santa e Corpus Christi, que fecham os
     * bancos. Consciência Negra (20/11) vale a partir de 2024 (Lei 14.759/2023).
     * Feriados estaduais e municipais NÃO entram.
     * @returns {Object} { 'AAAA-MM-DD': 'Nome' }
     */
    feriadosNacionais(ano) {
        if (this._feriadosCache[ano]) return this._feriadosCache[ano];
        const f = {};
        const add = (dt, nome) => {
            f[`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`] = nome;
        };
        const fixos = [[1, 1, 'Confraternização Universal'], [4, 21, 'Tiradentes'], [5, 1, 'Dia do Trabalho'],
            [9, 7, 'Independência do Brasil'], [10, 12, 'Nossa Senhora Aparecida'], [11, 2, 'Finados'],
            [11, 15, 'Proclamação da República'], [12, 25, 'Natal']];
        if (ano >= 2024) fixos.push([11, 20, 'Dia Nacional de Zumbi e da Consciência Negra']);
        fixos.forEach(([m, d, nome]) => add(new Date(ano, m - 1, d), nome));
        // Páscoa — algoritmo gregoriano anônimo (Meeus/Jones/Butcher).
        const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
        const d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25);
        const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
        const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
        const pascoa = new Date(ano, mes - 1, dia);
        const rel = (n) => new Date(ano, mes - 1, dia + n);
        add(rel(-48), 'Carnaval (segunda-feira)');
        add(rel(-47), 'Carnaval (terça-feira)');
        add(rel(-2), 'Sexta-feira Santa');
        add(pascoa, 'Páscoa');
        add(rel(60), 'Corpus Christi');
        return (this._feriadosCache[ano] = f);
    },

    nomeFeriado(dt) {
        const chave = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        return this.feriadosNacionais(dt.getFullYear())[chave] || '';
    },

    /** Dia útil = seg–sex (ou seg–sáb com `sabado`) e não feriado nacional. */
    ehDiaUtil(dt, sabado = false) {
        const w = dt.getDay();
        if (w === 0 || (w === 6 && !sabado)) return false;
        return !this.nomeFeriado(dt);
    },

    /** Mesma data se útil; senão avança (passo=+1) ou recua (passo=-1). */
    ajustarDiaUtil(dt, passo = 1, sabado = false) {
        const x = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
        for (let i = 0; i < 40 && !this.ehDiaUtil(x, sabado); i++) x.setDate(x.getDate() + passo);
        return x;
    },

    /** Soma N dias úteis (N<0 subtrai). O dia de partida não conta. */
    somarDiasUteis(dt, n, sabado = false) {
        const x = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
        const passo = n < 0 ? -1 : 1;
        let falta = Math.abs(n);
        while (falta > 0) {
            x.setDate(x.getDate() + passo);
            if (this.ehDiaUtil(x, sabado)) falta--;
        }
        return x;
    },

    /** N-ésimo dia útil do mês (mes 0–11). */
    nesimoDiaUtil(ano, mes, n, sabado = false) {
        const x = new Date(ano, mes, 1);
        let conta = 0;
        while (x.getMonth() === mes) {
            if (this.ehDiaUtil(x, sabado) && ++conta === n) return x;
            x.setDate(x.getDate() + 1);
        }
        return null;
    },

    ultimoDiaUtil(ano, mes, sabado = false) {
        return this.ajustarDiaUtil(new Date(ano, mes + 1, 0), -1, sabado);
    },

    /**
     * Opções após o pipe: "proximo", "anterior", "sabado", "MM/AAAA".
     * @returns {{ano:number, mes:number, sabado:boolean}}
     */
    _opcoesMes(tokens) {
        const hoje = new Date();
        let ano = hoje.getFullYear(), mes = hoje.getMonth(), sabado = false;
        for (const raw of tokens) {
            const t = String(raw || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
            if (!t) continue;
            if (t === 'sabado') sabado = true;
            else if (t === 'proximo' || t === 'seguinte') { mes += 1; }
            else if (t === 'anterior') { mes -= 1; }
            else {
                const r = t.match(/^(\d{1,2})\/(\d{4})$/);
                if (r) { mes = +r[1] - 1; ano = +r[2]; }
            }
        }
        const base = new Date(ano, mes, 1);
        return { ano: base.getFullYear(), mes: base.getMonth(), sabado };
    },

    /**
     * Processa as variáveis de documentos e prazos. Roda no content script
     * antes das variáveis repetíveis (que capturariam qualquer {{nome:valor}}).
     *
     *   {{extenso:1.500,00}}            mil e quinhentos reais
     *   {{extenso:1500|valor}}          R$ 1.500,00 (mil e quinhentos reais)
     *   {{extenso:1500|numero}}         mil e quinhentos
     *   {{extenso:200|feminino}}        duzentas
     *   {{data_ata}} / {{data_ata:DD/MM/AAAA}}
     *   {{data_por_extenso}} / {{data_por_extenso:DD/MM/AAAA}}
     *   {{diautil:5}} {{diautil:5|proximo}} {{diautil:5|sabado}} {{diautil:5|12/2026}}
     *   {{ultimo_dia_util}} {{ultimo_dia_util:proximo}}
     *   {{proximo_dia_util}} (após hoje) / {{proximo_dia_util:DD/MM/AAAA}} (a data, se útil)
     *   {{dia_util_anterior:DD/MM/AAAA}}
     *   {{dias_uteis:DD/MM/AAAA|+15}} / {{dias_uteis:+15}} (a partir de hoje)
     *   {{feriado}} / {{feriado:DD/MM/AAAA}}  nome do feriado nacional, ou vazio
     *
     * O argumento pode ser {{input:Rótulo}} (abre a caixa de texto) ou
     * {{calendario:Rótulo}} (abre o calendário).
     *
     * @param {string} content
     * @param {Object} ui
     * @param {(label:string, placeholder:string) => Promise<string|null>} ui.pedirTexto
     * @param {(label:string) => Promise<string|null>} [ui.pedirData]
     * @param {(s:string) => string} [ui.escapar]
     * @returns {Promise<string>}
     */
    async processarVariaveisDocumentos(content, ui = {}) {
        const NOMES = 'extenso|data_ata|data_por_extenso|diautil|ultimo_dia_util|proximo_dia_util|dia_util_anterior|dias_uteis|feriado' +
            '|avisoprevio|experiencia|ferias|tempo_casa|idade|nfe' +
            '|salario_minimo|teto_inss|inss|irrf|simples|vencimentos|vencimento|tabelas_vigencia';
        if (!new RegExp(`{{(?:${NOMES})(?::|}})`).test(content)) return content;
        const escapar = ui.escapar || ((s) => s);
        const re = new RegExp(`{{(${NOMES})(?::((?:[^{}]|{{[^{}]*}})*))?}}`, 'g');
        const matches = [...content.matchAll(re)];
        const respostas = {}; // mesmo {{input:X}} só pergunta uma vez

        const resolverArg = async (valor, tipo) => {
            const inp = valor.match(/^{{\s*(input|calendario)\s*:([^}]*)}}$/i);
            if (!inp) return valor;
            const label = inp[2].trim() || (tipo === 'data' ? 'Data' : 'Valor');
            const chave = `${inp[1].toLowerCase()}:${label}`;
            if (chave in respostas) return respostas[chave];
            let r;
            if ((tipo === 'data' || inp[1].toLowerCase() === 'calendario') && ui.pedirData) r = await ui.pedirData(label);
            else if (ui.pedirTexto) r = await ui.pedirTexto(label, tipo === 'data' ? 'DD/MM/AAAA' : 'R$ 0,00');
            respostas[chave] = r;
            return r;
        };

        for (const match of matches) {
            const nome = match[1];
            const bruto = match[2] || '';
            const partes = bruto.split('|');
            // O primeiro pedaço pode conter {{input:...}} com pipes? Não: input não usa pipe.
            const arg0 = (partes[0] || '').trim();
            const opts = partes.slice(1).map((s) => s.trim());
            let out;
            try {
                switch (nome) {
                    case 'extenso': {
                        const v = await resolverArg(arg0, 'valor');
                        if (v === null || v === undefined) { out = '[Valor cancelado]'; break; }
                        const n = this.parseValorBR(v);
                        if (n === null) { out = '[Valor inválido]'; break; }
                        const modo = (opts[0] || '').toLowerCase();
                        if (modo === 'numero' || modo === 'número') out = this.numeroPorExtenso(n);
                        else if (modo === 'feminino') out = this.numeroPorExtenso(n, true);
                        else if (modo === 'valor') out = `${this.formatarMoeda(n)} (${this.valorPorExtenso(n)})`;
                        else out = this.valorPorExtenso(n);
                        break;
                    }
                    case 'data_ata':
                    case 'data_por_extenso':
                    case 'feriado':
                    case 'proximo_dia_util':
                    case 'dia_util_anterior': {
                        const ehHoje = !arg0 || /^(hoje|sabado|sábado)$/i.test(arg0);
                        const v = ehHoje ? '' : await resolverArg(arg0, 'data');
                        if (v === null || v === undefined) { out = '[Data cancelada]'; break; }
                        const dt = this.parseDataBR(v);
                        if (!dt) { out = '[Data inválida]'; break; }
                        const sabado = [arg0, ...opts].some((o) => /^s[aá]bado$/i.test(o));
                        if (nome === 'data_ata') out = this.dataAta(dt);
                        else if (nome === 'data_por_extenso') out = this.dataPorExtenso(dt);
                        else if (nome === 'feriado') out = this.nomeFeriado(dt);
                        else if (nome === 'dia_util_anterior') {
                            const base = ehHoje ? new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - 1) : dt;
                            out = this.formatarDataBR(this.ajustarDiaUtil(base, -1, sabado));
                        } else {
                            const base = ehHoje ? new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + 1) : dt;
                            out = this.formatarDataBR(this.ajustarDiaUtil(base, 1, sabado));
                        }
                        break;
                    }
                    case 'diautil': {
                        const n = parseInt(arg0, 10);
                        if (!(n >= 1 && n <= 27)) { out = '[Dia útil inválido]'; break; }
                        const o = this._opcoesMes(opts);
                        const dt = this.nesimoDiaUtil(o.ano, o.mes, n, o.sabado);
                        out = dt ? this.formatarDataBR(dt) : '[Mês sem esse dia útil]';
                        break;
                    }
                    case 'ultimo_dia_util': {
                        const o = this._opcoesMes([arg0, ...opts]);
                        out = this.formatarDataBR(this.ultimoDiaUtil(o.ano, o.mes, o.sabado));
                        break;
                    }
                    case 'dias_uteis': {
                        // {{dias_uteis:+15}} ou {{dias_uteis:DATA|+15}}
                        let dataArg = arg0, qtd = opts[0];
                        if (/^[+-]?\d+$/.test(arg0) && !opts.length) { dataArg = ''; qtd = arg0; }
                        const n = parseInt(qtd, 10);
                        if (isNaN(n)) { out = '[Prazo inválido]'; break; }
                        const v = dataArg ? await resolverArg(dataArg, 'data') : '';
                        if (v === null || v === undefined) { out = '[Data cancelada]'; break; }
                        const dt = this.parseDataBR(v);
                        if (!dt) { out = '[Data inválida]'; break; }
                        const sabado = opts.slice(1).some((o) => /^s[aá]bado$/i.test(o));
                        out = this.formatarDataBR(this.somarDiasUteis(dt, n, sabado));
                        break;
                    }
                    case 'salario_minimo': case 'teto_inss': case 'inss': case 'irrf':
                    case 'simples': case 'vencimento': case 'vencimentos': case 'tabelas_vigencia':
                        out = await this._variavelTabelas(nome, arg0, opts, resolverArg);
                        break;
                    default:
                        out = await this._variavelRHFiscal(nome, arg0, opts, resolverArg);
                }
            } catch (e) {
                out = '[Erro na variável]';
            }
            // undefined = não é uso desta variável (ex.: {{idade:30}} como
            // campo repetível com valor padrão) — fica para o próximo passo.
            if (out === undefined) continue;
            content = content.replace(match[0], () => escapar(out || ''));
        }
        return content;
    },

    // ========================================
    // 👥 RH (aviso prévio, experiência, férias, tempo de casa) E 🧾 NF-e
    // ========================================

    /** Soma anos/meses/dias corridos a uma data (sem mutar a original). */
    _somarData(dt, { anos = 0, meses = 0, dias = 0 }) {
        return new Date(dt.getFullYear() + anos, dt.getMonth() + meses, dt.getDate() + dias);
    },

    /**
     * Anos, meses e dias completos entre duas datas (a <= b).
     * @returns {{anos:number, meses:number, dias:number}}
     */
    diferencaDatas(a, b) {
        let anos = b.getFullYear() - a.getFullYear();
        let meses = b.getMonth() - a.getMonth();
        let dias = b.getDate() - a.getDate();
        if (dias < 0) {
            meses--;
            dias += new Date(b.getFullYear(), b.getMonth(), 0).getDate();
        }
        if (meses < 0) { anos--; meses += 12; }
        return { anos, meses, dias };
    },

    /** "3 anos, 4 meses e 12 dias" — omite as partes zeradas. */
    formatarDuracao({ anos, meses, dias }) {
        const p = [];
        if (anos) p.push(`${anos} ${anos === 1 ? 'ano' : 'anos'}`);
        if (meses) p.push(`${meses} ${meses === 1 ? 'mês' : 'meses'}`);
        if (dias) p.push(`${dias} ${dias === 1 ? 'dia' : 'dias'}`);
        if (!p.length) return '0 dias';
        return p.length === 1 ? p[0] : `${p.slice(0, -1).join(', ')} e ${p[p.length - 1]}`;
    },

    /**
     * Aviso prévio proporcional (Lei 12.506/2011): 30 dias + 3 por ano
     * completo de serviço, até 90. A contagem começa no dia seguinte ao da
     * comunicação (Súmula 380 do TST).
     * @returns {{dias:number, inicio:Date, termino:Date, anos:number}}
     */
    avisoPrevio(admissao, aviso) {
        const anos = Math.max(0, this.diferencaDatas(admissao, aviso).anos);
        const dias = Math.min(90, 30 + 3 * anos);
        return {
            dias, anos,
            inicio: this._somarData(aviso, { dias: 1 }),
            termino: this._somarData(aviso, { dias })
        };
    },

    /**
     * Fim de um período de experiência de N dias: o dia da admissão é o 1º
     * dia, então N dias terminam em admissão + N − 1 (máximo legal: 90).
     */
    fimExperiencia(admissao, dias) {
        return this._somarData(admissao, { dias: dias - 1 });
    },

    /**
     * Férias a partir da admissão, na data de referência:
     * - aquisitivo em curso;
     * - último aquisitivo completo e o concessivo dele (12 meses seguintes).
     *   Gozo depois do fim do concessivo paga em dobro (CLT art. 137).
     */
    periodosFerias(admissao, ref) {
        const completos = Math.max(0, this.diferencaDatas(admissao, ref).anos);
        const aniv = (k) => this._somarData(admissao, { anos: k });
        const vespera = (d) => this._somarData(d, { dias: -1 });
        const r = {
            completos,
            emCurso: { inicio: aniv(completos), fim: vespera(aniv(completos + 1)) },
            ultimo: null
        };
        if (completos >= 1) {
            r.ultimo = {
                inicio: aniv(completos - 1),
                fim: vespera(aniv(completos)),
                concessivoInicio: aniv(completos),
                concessivoFim: vespera(aniv(completos + 1))
            };
        }
        return r;
    },

    UF_IBGE: {
        11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO',
        21: 'MA', 22: 'PI', 23: 'CE', 24: 'RN', 25: 'PB', 26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA',
        31: 'MG', 32: 'ES', 33: 'RJ', 35: 'SP', 41: 'PR', 42: 'SC', 43: 'RS',
        50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF'
    },

    MODELOS_DFE: { '55': 'NF-e', '65': 'NFC-e', '57': 'CT-e', '67': 'CT-e OS', '58': 'MDF-e', '59': 'CF-e SAT', '62': 'NFCom', '66': 'NF3e' },

    /**
     * Decompõe uma chave de acesso de 44 posições (NF-e, NFC-e, CT-e, MDF-e):
     * cUF(2) AAMM(4) CNPJ/CPF(14) modelo(2) série(3) número(9) tpEmis(1)
     * código(8) DV(1). Aceita o CNPJ alfanumérico (a partir de 07/2026): no
     * cálculo do DV mod 11 cada caractere vale código ASCII − 48.
     * @returns {Object|null} null se não tiver 44 posições
     */
    lerChaveDFe(raw) {
        const chave = String(raw || '').toUpperCase().replace(/^(NFE|CTE|MDFE|NFCE)/, '').replace(/[^0-9A-Z]/g, '');
        if (chave.length !== 44 || !/^\d{6}[0-9A-Z]{14}\d{24}$/.test(chave)) return null;
        let soma = 0, peso = 2;
        for (let i = 42; i >= 0; i--) {
            soma += (chave.charCodeAt(i) - 48) * peso;
            peso = peso === 9 ? 2 : peso + 1;
        }
        const resto = soma % 11;
        const dv = resto < 2 ? 0 : 11 - resto;
        const doc = chave.slice(6, 20);
        const modelo = chave.slice(20, 22);
        return {
            chave,
            uf: this.UF_IBGE[+chave.slice(0, 2)] || chave.slice(0, 2),
            emissao: `${chave.slice(4, 6)}/20${chave.slice(2, 4)}`,
            cnpj: doc.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5'),
            modelo: this.MODELOS_DFE[modelo] ? `${modelo} (${this.MODELOS_DFE[modelo]})` : modelo,
            serie: String(+chave.slice(22, 25)),
            numero: (+chave.slice(25, 34)).toLocaleString('pt-BR'),
            valida: dv === +chave[43]
        };
    },

    /**
     * Variáveis de RH e fiscal. Devolve undefined quando o argumento não é
     * uma data/chave (ex.: {{idade:30}} usado como campo com valor padrão),
     * para não quebrar promptos antigos.
     */
    async _variavelRHFiscal(nome, arg0, opts, resolverArg) {
        const ehPergunta = (s) => /^{{\s*(input|calendario)\s*:/i.test(s || '');
        const data = async (s, opcional) => {
            if (!s || /^hoje$/i.test(s)) return opcional ? this.parseDataBR('') : null;
            const v = await resolverArg(s, 'data');
            if (v === null || v === undefined) return 'cancelado';
            return this.parseDataBR(v);
        };
        const fmt = (d) => this.formatarDataBR(d);

        if (nome === 'nfe') {
            if (!arg0) return undefined;
            const v = await resolverArg(arg0, 'valor');
            if (v === null || v === undefined) return '[Chave cancelada]';
            const k = this.lerChaveDFe(v);
            if (!k) return ehPergunta(arg0) || /\d{20,}/.test(v) ? '[Chave inválida — precisa de 44 dígitos]' : undefined;
            const campo = (opts[0] || '').toLowerCase();
            switch (campo) {
                case 'uf': return k.uf;
                case 'emissao': case 'emissão': return k.emissao;
                case 'cnpj': case 'emitente': return k.cnpj;
                case 'modelo': return k.modelo;
                case 'serie': case 'série': return k.serie;
                case 'numero': case 'número': return k.numero;
                case 'valida': case 'válida': return k.valida ? 'Sim' : 'Não';
                default:
                    return [
                        `${k.modelo} nº ${k.numero}, série ${k.serie}`,
                        `Emitente: ${k.cnpj}`,
                        `UF: ${k.uf}`,
                        `Emissão: ${k.emissao}`,
                        k.valida ? '' : '⚠️ Dígito verificador não confere'
                    ].filter(Boolean).join(' — ');
            }
        }

        // Daqui para baixo o 1º argumento é sempre uma data (admissão/nascimento).
        if (!arg0 || (!ehPergunta(arg0) && !this.parseDataBR(arg0))) return undefined;
        const base = await data(arg0);
        if (base === 'cancelado') return '[Data cancelada]';
        if (!base) return '[Data inválida]';

        switch (nome) {
            case 'avisoprevio': {
                // {{avisoprevio:ADMISSÃO|DATA_DO_AVISO|campo}} — sem data, usa hoje.
                const temData = opts[0] && (ehPergunta(opts[0]) || this.parseDataBR(opts[0]));
                const ref = temData ? await data(opts[0]) : this.parseDataBR('');
                if (ref === 'cancelado') return '[Data cancelada]';
                if (!ref) return '[Data inválida]';
                if (ref < base) return '[Aviso antes da admissão]';
                const a = this.avisoPrevio(base, ref);
                switch (((temData ? opts[1] : opts[0]) || '').toLowerCase()) {
                    case 'dias': return String(a.dias);
                    case 'inicio': case 'início': return fmt(a.inicio);
                    case 'termino': case 'término': case 'fim': return fmt(a.termino);
                    default: return `${a.dias} dias — de ${fmt(a.inicio)} a ${fmt(a.termino)}`;
                }
            }
            case 'experiencia': {
                // {{experiencia:ADMISSÃO}} = 45 + 45; {{experiencia:ADMISSÃO|30}} = só 30 dias
                const n = parseInt(opts[0], 10);
                if (opts[0] && !(n >= 1 && n <= 90)) return '[Período inválido — máximo 90 dias]';
                if (n) return fmt(this.fimExperiencia(base, n));
                return `1º período (45 dias): até ${fmt(this.fimExperiencia(base, 45))} — prorrogação (90 dias): até ${fmt(this.fimExperiencia(base, 90))}`;
            }
            case 'ferias': {
                const f = this.periodosFerias(base, this.parseDataBR(''));
                const periodo = (p) => `${fmt(p.inicio)} a ${fmt(p.fim)}`;
                switch ((opts[0] || '').toLowerCase()) {
                    case 'aquisitivo': return periodo(f.emCurso);
                    case 'ultimo_aquisitivo': return f.ultimo ? periodo(f.ultimo) : '';
                    case 'concessivo': return f.ultimo ? `${fmt(f.ultimo.concessivoInicio)} a ${fmt(f.ultimo.concessivoFim)}` : '';
                    case 'limite': return f.ultimo ? fmt(f.ultimo.concessivoFim) : '';
                    default:
                        return f.ultimo
                            ? `Período aquisitivo ${periodo(f.ultimo)} — conceder até ${fmt(f.ultimo.concessivoFim)} (em curso: ${periodo(f.emCurso)})`
                            : `Primeiro período aquisitivo em curso: ${periodo(f.emCurso)}`;
                }
            }
            case 'tempo_casa':
            case 'idade': {
                const temData = opts[0] && (ehPergunta(opts[0]) || this.parseDataBR(opts[0]));
                const ref = temData ? await data(opts[0]) : this.parseDataBR('');
                if (ref === 'cancelado') return '[Data cancelada]';
                if (!ref || ref < base) return '[Data inválida]';
                const d = this.diferencaDatas(base, ref);
                if (nome === 'idade') return `${d.anos} ${d.anos === 1 ? 'ano' : 'anos'}`;
                return this.formatarDuracao(d);
            }
        }
        return undefined;
    },

    // ========================================
    // 📊 TABELAS LEGAIS (INSS, IRRF, Simples, vencimentos)
    // ========================================

    /**
     * ⚠️ ATUALIZAR TODO ANO — valores mudam por lei/portaria. Ao incluir um
     * ano novo, adicione a chave dele; o código usa o ano corrente ou, se não
     * existir, o mais recente (e {{tabelas_vigencia}} avisa a defasagem).
     *
     * 2026: salário mínimo R$ 1.621,00 (Decreto de dez/2025); INSS pela
     * Portaria Interministerial MPS/MF de jan/2026; IRRF tabela progressiva
     * de mai/2025 + redução da Lei 15.270/2025 (art. 6-A da Lei 9.250/1995).
     */
    TABELAS_LEGAIS: {
        2026: {
            salarioMinimo: 1621.00,
            inss: [[1621.00, 0.075], [2902.84, 0.09], [4354.27, 0.12], [8475.55, 0.14]],
            irrf: {
                faixas: [[2428.80, 0, 0], [2826.65, 0.075, 182.16], [3751.05, 0.15, 394.16], [4664.68, 0.225, 675.49], [Infinity, 0.275, 908.73]],
                dependente: 189.59,
                simplificado: 607.20,
                // Lei 15.270/2025: até 5.000 zera (redução de até 312,89);
                // de 5.000,01 a 7.350, redução = 978,62 − 0,133145 × rendimento.
                reducao: { ateIsento: 5000.00, maxIsento: 312.89, ate: 7350.00, a: 978.62, b: 0.133145 }
            }
        }
    },

    /**
     * Simples Nacional — LC 123/2006 com a redação da LC 155/2016 (vigente
     * desde 2018). [teto RBT12, alíquota nominal, parcela a deduzir].
     */
    SIMPLES_ANEXOS: {
        I: [[180000, 0.04, 0], [360000, 0.073, 5940], [720000, 0.095, 13860], [1800000, 0.107, 22500], [3600000, 0.143, 87300], [4800000, 0.19, 378000]],
        II: [[180000, 0.045, 0], [360000, 0.078, 5940], [720000, 0.10, 13860], [1800000, 0.112, 22500], [3600000, 0.147, 85500], [4800000, 0.30, 720000]],
        III: [[180000, 0.06, 0], [360000, 0.112, 9360], [720000, 0.135, 17640], [1800000, 0.16, 35640], [3600000, 0.21, 125640], [4800000, 0.33, 648000]],
        IV: [[180000, 0.045, 0], [360000, 0.09, 8100], [720000, 0.102, 12420], [1800000, 0.14, 39780], [3600000, 0.22, 183780], [4800000, 0.33, 828000]],
        V: [[180000, 0.155, 0], [360000, 0.18, 4500], [720000, 0.195, 9900], [1800000, 0.205, 17100], [3600000, 0.23, 62100], [4800000, 0.305, 540000]]
    },

    /**
     * Vencimentos mensais (dia do mês seguinte à competência) e o ajuste
     * quando cai em dia não útil. ⚠️ Conferir com a legislação vigente.
     */
    VENCIMENTOS: {
        DAS: { nome: 'DAS (Simples Nacional)', dia: 20, ajuste: 'prorroga' },
        FGTS: { nome: 'FGTS Digital', dia: 20, ajuste: 'antecipa' },
        INSS: { nome: 'INSS / DCTFWeb (DARF previdenciário)', dia: 20, ajuste: 'antecipa' },
        IRRF: { nome: 'IRRF sobre a folha', dia: 20, ajuste: 'antecipa' },
        PIS: { nome: 'PIS/COFINS', dia: 25, ajuste: 'antecipa' },
        ESOCIAL: { nome: 'eSocial (eventos periódicos)', dia: 15, ajuste: 'antecipa' }
    },

    _tabelaAno(ano) {
        const anos = Object.keys(this.TABELAS_LEGAIS).map(Number).sort((a, b) => a - b);
        const usado = this.TABELAS_LEGAIS[ano] ? ano : anos.filter((a) => a <= ano).pop() || anos[anos.length - 1];
        return { ano: usado, t: this.TABELAS_LEGAIS[usado] };
    },

    /** Arredonda a 2 casas, meio centavo para cima (121,575 → 121,58) sem o erro do float. */
    _arred(n) { return Math.round(Math.round(n * 1e6) / 1e4) / 100; },

    /** INSS do empregado — progressivo por faixa, limitado ao teto. */
    calcularINSS(salario, ano = new Date().getFullYear()) {
        const { t } = this._tabelaAno(ano);
        let total = 0, anterior = 0;
        for (const [teto, aliq] of t.inss) {
            if (salario <= anterior) break;
            total += (Math.min(salario, teto) - anterior) * aliq;
            anterior = teto;
        }
        return this._arred(total);
    },

    /**
     * IRRF mensal sobre rendimento do trabalho: base = bruto − (INSS +
     * dependentes) ou bruto − desconto simplificado, o que for mais
     * vantajoso; depois a redução da Lei 15.270/2025 (de 2026 em diante).
     * @returns {{base:number, imposto:number, reducao:number, devido:number, simplificado:boolean, inss:number}}
     */
    calcularIRRF(bruto, dependentes = 0, ano = new Date().getFullYear()) {
        const { t } = this._tabelaAno(ano);
        const ir = t.irrf;
        const inss = this.calcularINSS(bruto, ano);
        const legal = inss + dependentes * ir.dependente;
        const simplificado = ir.simplificado > legal;
        const base = Math.max(0, bruto - Math.max(legal, ir.simplificado));
        const faixa = ir.faixas.find(([teto]) => base <= teto);
        const imposto = Math.max(0, this._arred(base * faixa[1] - faixa[2]));
        let reducao = 0;
        if (ir.reducao) {
            const r = ir.reducao;
            if (bruto <= r.ateIsento) reducao = Math.min(imposto, r.maxIsento);
            else if (bruto <= r.ate) reducao = Math.min(imposto, Math.max(0, this._arred(r.a - r.b * bruto)));
        }
        return { base: this._arred(base), imposto, reducao, devido: this._arred(imposto - reducao), simplificado, inss };
    },

    /** Faixa e alíquota efetiva do Simples: (RBT12 × nominal − dedução) / RBT12. */
    calcularSimples(anexo, rbt12) {
        const tabela = this.SIMPLES_ANEXOS[anexo];
        if (!tabela || !(rbt12 > 0)) return null;
        const idx = tabela.findIndex(([teto]) => rbt12 <= teto);
        if (idx < 0) return { excedeu: true };
        const [, nominal, deduz] = tabela[idx];
        return { faixa: idx + 1, nominal, efetiva: (rbt12 * nominal - deduz) / rbt12 };
    },

    /** Vencimento do tributo da competência (mes 0–11), ajustado ao dia útil. */
    calcularVencimento(codigo, anoComp, mesComp) {
        const v = this.VENCIMENTOS[codigo];
        if (!v) return null;
        const bruta = new Date(anoComp, mesComp + 1, v.dia);
        return { ...v, data: this.ajustarDiaUtil(bruta, v.ajuste === 'antecipa' ? -1 : 1) };
    },

    _percentual(n, casas = 2) {
        return `${(n * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
    },

    /**
     * {{salario_minimo}} {{teto_inss}} {{tabelas_vigencia}}
     * {{inss:VALOR}} {{inss:VALOR|aliquota}}
     * {{irrf:VALOR}} {{irrf:VALOR|DEPENDENTES}} {{irrf:VALOR|DEPENDENTES|detalhe}}
     * {{simples:III|RBT12}} {{simples:III|RBT12|FATURAMENTO_DO_MES}}
     * {{vencimento:DAS}} {{vencimento:FGTS|10/2026}} {{vencimentos}} {{vencimentos:10/2026}}
     * A competência padrão é o mês anterior (o que vence no mês atual).
     * Argumento inválido devolve undefined (passa adiante sem alterar).
     */
    async _variavelTabelas(nome, arg0, opts, resolverArg) {
        const hoje = new Date();
        const { ano, t } = this._tabelaAno(hoje.getFullYear());
        const moeda = (n) => this.formatarMoeda(n);
        // undefined = ausente ou não numérico (passa adiante); null = usuário cancelou.
        const valor = async (s) => {
            if (!s) return undefined;
            const v = await resolverArg(s, 'valor');
            if (v === null || v === undefined) return null;
            const n = this.parseValorBR(v);
            return n === null ? undefined : n;
        };
        const competencia = (s) => {
            const r = String(s || '').trim().match(/^(\d{1,2})\/(\d{4})$/);
            if (r) return { ano: +r[2], mes: +r[1] - 1 };
            const ant = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
            return { ano: ant.getFullYear(), mes: ant.getMonth() };
        };
        const compTxt = (c) => `${String(c.mes + 1).padStart(2, '0')}/${c.ano}`;

        switch (nome) {
            case 'salario_minimo': return moeda(t.salarioMinimo);
            case 'teto_inss': return moeda(t.inss[t.inss.length - 1][0]);
            case 'tabelas_vigencia':
                return ano === hoje.getFullYear()
                    ? `Tabelas de ${ano} (salário mínimo, INSS e IRRF)`
                    : `⚠️ Tabelas de ${ano} — ainda não atualizadas para ${hoje.getFullYear()}`;
            case 'inss': {
                const n = await valor(arg0);
                if (n === undefined) return undefined;
                if (n === null) return '[Valor cancelado]';
                if (!(n >= 0)) return '[Valor inválido]';
                const desc = this.calcularINSS(n);
                if ((opts[0] || '').toLowerCase().startsWith('aliq')) return n > 0 ? this._percentual(desc / n) : '0,00%';
                return moeda(desc);
            }
            case 'irrf': {
                const n = await valor(arg0);
                if (n === undefined) return undefined;
                if (n === null) return '[Valor cancelado]';
                if (!(n >= 0)) return '[Valor inválido]';
                let dep = 0, detalhe = false;
                for (let o of opts) {
                    if (/^{{\s*input\s*:/i.test(o)) {
                        o = String((await resolverArg(o, 'valor')) || '0').replace(/\D/g, '') || '0';
                    }
                    if (/^\d+$/.test(o)) dep = +o;
                    else if (/^detal/i.test(o)) detalhe = true;
                }
                const r = this.calcularIRRF(n, dep);
                if (!detalhe) return moeda(r.devido);
                return [
                    `Base: ${moeda(r.base)} (${r.simplificado ? 'desconto simplificado' : `INSS ${moeda(r.inss)}${dep ? ` + ${dep} dependente(s)` : ''}`})`,
                    `Imposto pela tabela: ${moeda(r.imposto)}`,
                    r.reducao ? `Redução Lei 15.270/2025: ${moeda(r.reducao)}` : '',
                    `IRRF devido: ${moeda(r.devido)}`
                ].filter(Boolean).join(' — ');
            }
            case 'simples': {
                const anexo = String(arg0 || '').trim().toUpperCase().replace(/^ANEXO\s*/, '');
                if (!this.SIMPLES_ANEXOS[anexo]) return undefined;
                const rbt = await valor(opts[0]);
                if (rbt === undefined) return '[Informe a receita bruta dos últimos 12 meses]';
                if (rbt === null) return '[Valor cancelado]';
                const s = this.calcularSimples(anexo, rbt);
                if (!s) return '[RBT12 inválida]';
                if (s.excedeu) return '[RBT12 acima de R$ 4.800.000,00 — fora do Simples]';
                const fat = opts[1] ? await valor(opts[1]) : undefined;
                if (fat === null) return '[Valor cancelado]';
                const base = `Anexo ${anexo}, ${s.faixa}ª faixa — alíquota efetiva ${this._percentual(s.efetiva)}`;
                return (typeof fat === 'number')
                    ? `DAS estimado: ${moeda(this._arred(fat * s.efetiva))} (${base})`
                    : base;
            }
            case 'vencimento': {
                const codigo = String(arg0 || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
                if (!this.VENCIMENTOS[codigo]) return undefined;
                const c = competencia(opts[0]);
                return this.formatarDataBR(this.calcularVencimento(codigo, c.ano, c.mes).data);
            }
            case 'vencimentos': {
                const c = competencia(arg0);
                const linhas = Object.keys(this.VENCIMENTOS)
                    .map((k) => this.calcularVencimento(k, c.ano, c.mes))
                    .sort((a, b) => a.data - b.data)
                    .map((v) => `${this.formatarDataBR(v.data)} — ${v.nome}`);
                return [`Vencimentos da competência ${compTxt(c)}:`, ...linhas].join('\n');
            }
        }
        return undefined;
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
