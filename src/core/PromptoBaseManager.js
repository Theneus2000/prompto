/**
 * 💾 PROMPTO BASE MANAGER
 * Classe base compartilhada entre Popup e Dashboard
 * Elimina duplicação de código e centraliza lógica comum
 * @version 1.26.0
 */

class PromptoBaseManager {
    constructor() {
        // Estado base
        this.snippets = {};
        this.isEnabled = true;
        this.formattingEnabled = true;
        this.currentLang = 'pt-BR';
        this.currentTheme = 'dark';
        this.geminiApiKey = '';
        this.geminiModel = 'gemini-1.5-flash';

        // Dados de tradução
        this.translations = typeof translations !== 'undefined' ? translations : {};

        // Configurações de sugestões
        this.suggestionData = [];
        this.suggestionTimeout = null;
        this.suggestionIndex = -1;

        // Configurações carregadas
        this.config = {
            themes: null,
            gamification: null,
            variables: null
        };
    }

    // ========================================
    // 🌐 LOCALIZAÇÃO (i18n)
    // ========================================

    /**
     * Retorna a tradução para uma chave
     * @param {string} key - Chave de tradução
     * @returns {string} Texto traduzido ou a chave se não encontrada
     */
    t(key) {
        if (this.translations[this.currentLang] && this.translations[this.currentLang][key]) {
            return this.translations[this.currentLang][key];
        }
        return key;
    }

    /**
     * Detecta o idioma do navegador
     * @returns {string} Código do idioma
     */
    detectLanguage() {
        const browserLang = navigator.language || navigator.userLanguage || 'pt-BR';

        if (browserLang.startsWith('en')) return 'en-US';
        if (browserLang.startsWith('es')) return 'es-ES';
        if (browserLang.startsWith('de')) return 'de-DE';
        if (browserLang.startsWith('uk')) return 'uk-UA';
        if (browserLang.startsWith('pt')) return browserLang === 'pt-PT' ? 'pt-PT' : 'pt-BR';

        return 'pt-BR';
    }

    /**
     * Muda o idioma atual
     * @param {string} lang - Código do idioma
     */
    async changeLanguage(lang) {
        this.currentLang = lang;
        await chrome.storage.local.set({ language: lang });
        this.applyLanguage(lang);
    }

    /**
     * Aplica traduções ao documento
     * @param {string} lang - Código do idioma
     */
    applyLanguage(lang) {
        const dict = this.translations[lang] || this.translations['pt-BR'];

        // Atualizar dados de sugestões
        this.updateSuggestionData();

        // Atualizar elementos com data-i18n
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');

            // Versão dinâmica (auto-update)
            if (key === 'version_footer') {
                const ver = chrome.runtime.getManifest().version;
                el.innerText = `PROMPTO v${ver}`;
                return;
            }

            if (dict[key]) {
                if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                    // Inputs geralmente não têm tradução direta
                    return;
                }
                el.innerHTML = dict[key];
            }

            // Placeholders
            const placeholderKey = el.getAttribute('data-i18n-placeholder');
            if (placeholderKey && dict[placeholderKey]) {
                el.setAttribute('placeholder', dict[placeholderKey]);
            }

            // Títulos
            const titleKey = el.getAttribute('data-i18n-title');
            if (titleKey && dict[titleKey]) {
                el.setAttribute('title', dict[titleKey]);
            }
        });
    }

    // ========================================
    // 🎨 TEMAS
    // ========================================

    /**
     * Aplica o tema atual ao documento
     */
    async applyTheme() {
        if (!this.config.themes) {
            await this.loadConfig('themes');
        }

        const themeConfig = this.config.themes?.themes?.[this.currentTheme];
        if (!themeConfig) return;

        const root = document.documentElement;
        Object.entries(themeConfig.colors).forEach(([key, value]) => {
            root.style.setProperty(key, value);
        });

        this.updateThemeIcon();
    }

    /**
     * Atualiza o ícone do tema no botão
     */
    updateThemeIcon() {
        if (!this.config.themes) return;

        const themeConfig = this.config.themes.themes[this.currentTheme];
        const themeToggle = document.getElementById('themeToggle');

        if (themeToggle && themeConfig) {
            themeToggle.textContent = themeConfig.icon;
            themeToggle.title = `Tema: ${themeConfig.name}`;
        }
    }

    /**
     * Carrega configuração de arquivo JSON
     * @param {string} configName - Nome da config (themes, gamification, variables)
     */
    async loadConfig(configName) {
        try {
            const response = await fetch(chrome.runtime.getURL(`src/config/${configName}.json`));
            this.config[configName] = await response.json();
        } catch (error) {
            console.error(`Erro ao carregar config ${configName}:`, error);
        }
    }

    // ========================================
    // 💾 STORAGE
    // ========================================

    /**
     * Carrega dados do storage
     */
    async loadData() {
        try {
            const data = await chrome.storage.local.get([
                'snippets', 'isEnabled', 'formattingEnabled', 'language',
                'theme', 'geminiApiKey', 'geminiModel', 'variableUsage',
                'charsSaved', 'expansionCount'
            ]);

            this.snippets = this.decompressSnippets(data.snippets || {});
            this.isEnabled = data.isEnabled !== false;
            this.formattingEnabled = data.formattingEnabled !== false;
            this.currentTheme = data.theme || 'dark';
            this.geminiApiKey = data.geminiApiKey || '';
            this.geminiModel = data.geminiModel || 'gemini-1.5-flash';
            this.variableUsage = data.variableUsage || {};
            this.charsSaved = data.charsSaved || 0;
            this.expansionCount = data.expansionCount || 0;

            // Idioma
            if (data.language) {
                this.currentLang = data.language;
            } else {
                this.currentLang = this.detectLanguage();
            }

        } catch (error) {
            console.error('Erro ao carregar dados:', error);
            this.snippets = {};
        }
    }

    /**
     * Salva dados no storage
     */
    async saveData() {
        try {
            const compressedSnippets = this.compressSnippets(this.snippets);
            await chrome.storage.local.set({
                snippets: compressedSnippets,
                isEnabled: this.isEnabled,
                formattingEnabled: this.formattingEnabled,
                language: this.currentLang,
                theme: this.currentTheme,
                geminiApiKey: this.geminiApiKey,
                geminiModel: this.geminiModel,
                variableUsage: this.variableUsage,
                charsSaved: this.charsSaved,
                expansionCount: this.expansionCount
            });
        } catch (error) {
            console.error('Erro ao salvar dados:', error);
        }
    }

    /**
     * Comprime snippets para economizar espaço
     * @param {Object} snippets - Snippets no formato expandido
     * @returns {Object} Snippets comprimidos
     */
    compressSnippets(snippets) {
        const compressed = {};
        for (const [trigger, data] of Object.entries(snippets)) {
            compressed[trigger] = {
                e: data.expansion,
                g: data.group || 'Geral',
                t: data.type || 'text',
                u: data.usage || 0,
                p: data.pinned || false
            };
        }
        return compressed;
    }

    /**
     * Descomprime snippets do storage
     * @param {Object} rawSnippets - Snippets do storage
     * @returns {Object} Snippets no formato expandido
     */
    decompressSnippets(rawSnippets) {
        const decompressed = {};

        for (const [trigger, value] of Object.entries(rawSnippets)) {
            if (!value) continue;

            // Formato comprimido: {e, g, t, u, p}
            if (typeof value === 'object' && value.e !== undefined) {
                decompressed[trigger] = {
                    expansion: value.e,
                    group: value.g || 'Geral',
                    type: value.t || 'text',
                    usage: value.u || 0,
                    pinned: value.p || false
                };
            }
            // Formato legado: string simples
            else if (typeof value === 'string') {
                decompressed[trigger] = {
                    expansion: value,
                    group: 'Geral',
                    type: 'text',
                    usage: 0,
                    pinned: false
                };
            }
        }

        return decompressed;
    }

    // ========================================
    // 📊 GAMIFICAÇÃO
    // ========================================

    /**
     * Calcula o nível baseado nos caracteres economizados
     * @param {number} chars - Caracteres economizados
     * @returns {Object} Informações do nível
     */
    async calculateLevel(chars) {
        if (!this.config.gamification) {
            await this.loadConfig('gamification');
        }

        const thresholds = this.config.gamification?.levels?.thresholds || [
            0, 3000, 9000, 18000, 54000, 144000, 432000, 1296000, 3024000, 12960000
        ];

        let level = 1;
        for (let i = 0; i < thresholds.length; i++) {
            if (chars >= thresholds[i]) {
                level = i + 1;
            } else {
                break;
            }
        }

        const currentThreshold = thresholds[level - 1] || 0;
        const nextThreshold = thresholds[level] || thresholds[thresholds.length - 1] * 1.5;
        const progressPercent = ((chars - currentThreshold) / (nextThreshold - currentThreshold)) * 100;

        return {
            level,
            currentThreshold,
            nextThreshold,
            progressPercent: Math.min(progressPercent, 100),
            isMaxLevel: level >= 10
        };
    }

    /**
     * Formata o tempo economizado
     * @param {number} chars - Caracteres economizados
     * @returns {string} Tempo formatado
     */
    formatTimeSaved(chars) {
        if (!this.config.gamification) {
            // Fallback se config não carregou
            const minutes = chars / 200;
            if (minutes < 1) return `${Math.round(minutes * 60)} segundos`;
            if (minutes < 60) return `${Math.floor(minutes)} minutos`;
            const hours = minutes / 60;
            if (hours < 24) return `${hours.toFixed(1)} horas`;
            const days = hours / 24;
            if (days < 30) return `${days.toFixed(1)} dias`;
            return `${(days / 30).toFixed(1)} meses`;
        }

        const config = this.config.gamification.timeCalculation;
        const minutes = chars / config.charsPerMinute;

        if (minutes < 1) {
            return `${Math.round(minutes * config.milestones.seconds)} ${this.t('unit_seconds')}`;
        }
        if (minutes < config.milestones.minutes) {
            return `${Math.floor(minutes)} ${this.t('unit_minutes')}`;
        }

        const hours = minutes / config.milestones.minutes;
        if (hours < config.milestones.hours) {
            return `${hours.toFixed(1)} ${this.t('unit_hours')}`;
        }

        const days = hours / config.milestones.hours;
        if (days < config.milestones.days) {
            return `${days.toFixed(1)} ${this.t('unit_days')}`;
        }

        return `${(days / config.milestones.days).toFixed(1)} ${this.t('unit_months')}`;
    }

    /**
     * Retorna o visual do nível (emoji)
     * @param {number} level - Nível
     * @returns {string} HTML com visual
     */
    async getLevelVisual(level) {
        if (!this.config.gamification) {
            await this.loadConfig('gamification');
        }

        const visual = this.config.gamification?.levels?.visuals?.[level.toString()];
        if (!visual) return `<div style="font-size: 60px;">🌱</div>`;

        const effectStyle = visual.effect ? `filter: ${visual.effect};` : '';
        return `<div style="font-size: ${visual.size}; ${effectStyle}">${visual.emoji}</div>`;
    }

    // ========================================
    // 📝 SUGESTÕES DE VARIÁVEIS
    // ========================================

    /**
     * Atualiza os dados de sugestões baseado no idioma atual
     */
    updateSuggestionData() {
        this.suggestionData = [
            { text: '{{assuntoEmail}}', description: this.t('sugg_email_subject') || 'Assunto do email' },
            { text: '{{nomeDestinatario}}', description: this.t('sugg_recipient_name') || 'Nome do destinatário' },
            { text: '{{sua_variavel}}', description: this.t('sugg_custom_var') || 'Variável personalizada' },
            { text: '{{se_vazio:variavel|Texto Alternativo}}', description: this.t('sugg_cond_var') || 'Condicional' },
            { text: '{{selecionar:Opção 1, Opção 2, Opção 3}}', description: this.t('sugg_dropdown') || 'Menu dropdown' },
            { text: '{{calc:10+5}}', description: this.t('calc_math') || 'Calculadora' },
            { text: '{{contador:nome}}', description: this.t('counter_inc') || 'Contador incremental' },
            { text: '{{UUID}}', description: 'ID único (UUID)' },
            { text: '{{calendario:Escolha a Data}}', description: this.t('sugg_calendar') || 'Seletor de data' },
            { text: '{{data:+X_dias:DD/MM/YYYY}}', description: this.t('sugg_date_calc') || 'Cálculo de data' },
            { text: '{{hora:+Y_horas:HH:mm}}', description: this.t('sugg_time_calc') || 'Cálculo de hora' },
            { text: '{{data}}', description: this.t('sugg_date_current') || 'Data atual' },
            { text: '{{hora}}', description: this.t('sugg_time_current') || 'Hora atual' },
            { text: '{{pageTitle}}', description: 'Título da página' },
            { text: '{{pageURL}}', description: 'URL da página' },
            { text: '{{clipboard}}', description: 'Área de transferência' },
            { text: '{{imagem:ID_DO_DRIVE}}', description: 'Imagem do Google Drive' },
            { text: '{{datecalc:input|+14|dias}}', description: 'Data informada + N dias/meses/anos' },
            { text: '{{datecalc:input|+1|meses}}', description: 'Data informada + N meses' },
            { text: '{{datecalc:input|-7|dias}}', description: 'Data informada - N dias' },
            { text: '\\n', description: this.t('sugg_newline') || 'Nova linha' }
        ];
    }

    // ========================================
    // 🛠️ UTILITÁRIOS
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
    }

    /**
     * Gera um UUID v4
     * @returns {string} UUID
     */
    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    /**
     * Sanitiza HTML para evitar XSS
     * @param {string} html - HTML a ser sanitizado
     * @returns {string} HTML sanitizado
     */
    sanitizeHTML(html) {
        const temp = document.createElement('div');
        temp.textContent = html;
        return temp.innerHTML;
    }

    /**
     * Mostra alerta na interface
     * @param {string} message - Mensagem
     * @param {string} type - Tipo (success, error, warning, info)
     */
    showAlert(message, type = 'info') {
        // Implementação base - deve ser sobrescrita pelas classes filhas
        console.log(`[${type.toUpperCase()}] ${message}`);
    }
}

// Exportar para uso em módulos ou como global
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PromptoBaseManager;
} else {
    window.PromptoBaseManager = PromptoBaseManager;
}
