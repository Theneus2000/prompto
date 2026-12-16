// Prompto - Popup Script OTIMIZADO (COM STORAGE COMPRIMIDO E FUNCIONALIDADES AVANÇADAS)

class PopupManager {
    constructor() {
        this.snippets = {};
        this.isEnabled = true;
        this.formattingEnabled = true;
        this.expansionCount = 0;
        this.currentFilterGroup = 'all';
        this.suggestionTimeout = null;
        this.suggestionIndex = -1;
        this.currentSearchTerm = '';
        this.quillEditor = null;
        this.quillReady = false;
        this.currentLang = 'pt-BR';
        this.translations = typeof translations !== 'undefined' ? translations : {};
        this.currentTheme = 'dark'; // Default: Midnight
        this.geminiApiKey = '';
        this.geminiModel = PromptoShared.DEFAULT_GEMINI_MODEL;

        // 🔄 Backup automático
        this.currentCustomDays = [];

        // Dados para sugestões
        this.suggestionData = []; // Will be populated by updateSuggestionData

        requestAnimationFrame(() => this.init());
    }

    async init() {
        console.log('PopupManager: Iniciando...');
        try {
            // Single batched storage read for all startup data (was 3+ separate calls).
            const ALL_KEYS = [
                'snippets', 'isEnabled', 'expansionCount', 'charsSaved',
                'formattingEnabled', 'dailyStats', 'isTourDone',
                'language', 'theme', 'geminiApiKey', 'geminiModel',
                'autoSwitchTheme'
            ];
            const storageData = await chrome.storage.local.get(ALL_KEYS);

            // Fire migration in background (non-blocking for render).
            this.migrateFromSync().catch(() => {});

            // Apply data to instance state (no I/O — data already fetched).
            this.loadData(storageData);

            // Compute effective theme ONCE before first applyTheme() call.
            // If auto-switch is enabled, override the stored theme based on
            // time-of-day so applyTheme() runs exactly once (no flash).
            if (storageData.autoSwitchTheme) {
                const hour = new Date().getHours();
                storageData.theme = (hour >= 6 && hour < 18) ? 'light' : 'dark';
                chrome.storage.local.set({ theme: storageData.theme });
            }
            this.setupLanguageAndTheme(storageData);
            // checkAutoSwitch removed — theme is already resolved above.
            console.log('PopupManager: Dados carregados.');

            // Bind statically-present listeners immediately (cheap, no data needed).
            this.setupEventListeners();
            console.log('PopupManager: Event Listeners configurados.');

            // Render snippet list FIRST — this is the first meaningful paint.
            // Quill is NOT needed for the list; it loads lazily after first paint.
            this.updateUI();
            console.log('PopupManager: UI atualizada.');

            this.setupSuggestionEvents();
            console.log('PopupManager: Sugestões configuradas.');

            // Lazy-load Quill after first paint (idle callback or setTimeout fallback).
            const preloadQuill = () => this.loadQuillOnce().catch(() => {});
            if (typeof requestIdleCallback === 'function') {
                requestIdleCallback(preloadQuill, { timeout: 200 });
            } else {
                setTimeout(preloadQuill, 150);
            }

            // Eager-load Quill if user focuses/clicks the editor area.
            const editorArea = document.getElementById('editor-container');
            if (editorArea) {
                const eagerLoad = () => { this.loadQuillOnce().catch(() => {}); };
                editorArea.addEventListener('focusin', eagerLoad, { once: true, capture: true });
                editorArea.addEventListener('pointerdown', eagerLoad, { once: true, capture: true });
            }

            // Pre-load demand modules in background (idle), ready for next click.
            if (window.PromptoShared && typeof window.PromptoShared.preloadModules === 'function') {
                window.PromptoShared.preloadModules();
            }

            // Fire-and-forget: backup alarm setup must not block startup.
            this.setupAutoBackup().then(() => {
                console.log('PopupManager: Backup automático configurado.');
            });

            if (!this.isTourDone) {
                setTimeout(() => this.startTour(), 1000);
            }

        } catch (error) {
            console.error('PopupManager: Erro fatal na inicialização:', error);
            this.showAlert(this.t('msg_error'), 'error');
        }
    }

    t(key) {
        if (this.translations[this.currentLang] && this.translations[this.currentLang][key]) {
            return this.translations[this.currentLang][key];
        }
        return key; // Fallback
    }

    async setupLanguageAndTheme(preloadedData) {
        // Load settings (use pre-fetched batch data when available).
        const data = preloadedData || await chrome.storage.local.get(['language', 'theme', 'geminiApiKey', 'geminiModel']);

        // Gemini Settings
        if (data.geminiApiKey) this.geminiApiKey = data.geminiApiKey;
        // Aceita apenas modelos do catálogo: quem salvou 'gemini-1.5-flash'
        // (descontinuado) é migrado para o padrão atual.
        if (data.geminiModel) this.geminiModel = PromptoShared.sanitizeGeminiModel(data.geminiModel);

        const apiKeyInput = document.getElementById('geminiApiKey');
        const modelSelect = document.getElementById('geminiModel');

        if (apiKeyInput) {
            apiKeyInput.value = this.geminiApiKey;
            apiKeyInput.addEventListener('input', (e) => {
                this.geminiApiKey = e.target.value.trim();
                this.saveData(); // Auto-save
            });
        }

        if (modelSelect) {
            modelSelect.value = this.geminiModel;
            modelSelect.addEventListener('change', (e) => {
                this.geminiModel = e.target.value;
                this.saveData(); // Auto-save
            });
        }

        // Language
        if (data.language) {
            this.currentLang = data.language;
        } else {
            // Detect browser language
            const browserLang = navigator.language;
            if (browserLang.startsWith('en')) this.currentLang = 'en-US';
            else if (browserLang.startsWith('es')) this.currentLang = 'es-ES';
            else if (browserLang.startsWith('de')) this.currentLang = 'de-DE';
            else if (browserLang.startsWith('uk')) this.currentLang = 'uk-UA';
            else if (browserLang.startsWith('pt')) this.currentLang = 'pt-PT';
            else this.currentLang = 'pt-BR';
        }

        // Theme
        this.currentTheme = data.theme || 'dark'; // Default is dark (Midnight)

        // Apply
        this.applyLanguage(this.currentLang);
        this.applyTheme();

        // Bind events
        const langSelector = document.getElementById('languageSelector');
        if (langSelector) {
            langSelector.value = this.currentLang;
            langSelector.addEventListener('change', (e) => this.changeLanguage(e.target.value));
        }

        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            this.updateThemeIcon();
            // Listener removido daqui, pois agora é tratado em setupEventListeners() para abrir a Galeria
        }
    }

    async changeLanguage(lang) {
        this.currentLang = lang;
        await chrome.storage.local.set({ language: lang });
        this.applyLanguage(lang);
        this.updateUI(); // Refresh dynamic UI elements (gamification, etc)
    }

    updateSuggestionData() {
        this.suggestionData = [
            { text: '{{assuntoEmail}}', description: this.t('sugg_email_subject') },
            { text: '{{nomeDestinatario}}', description: this.t('sugg_recipient_name') },
            { text: '{{sua_variavel}}', description: this.t('sugg_custom_var') },
            { text: '{{se_vazio:variavel|Texto Alternativo}}', description: this.t('sugg_cond_var') },
            { text: '{{selecionar:Opção 1, Opção 2, Opção 3}}', description: this.t('sugg_dropdown') },
            { text: '{{calc:10+5}}', description: this.t('calc_math') || 'Executa cálculos matemáticos' },
            { text: '{{contador:nome}}', description: this.t('counter_inc') || 'Contador incremental' },
            { text: '{{UUID}}', description: 'Gera um ID único (UUID)' },
            { text: '{{calendario:Escolha a Data}}', description: this.t('sugg_calendar') || 'Abre um calendário para escolher data' },
            { text: '{{data:+X_dias:DD/MM/YYYY}}', description: this.t('sugg_date_calc') },
            { text: '{{hora:+Y_horas:HH:mm}}', description: this.t('sugg_time_calc') },
            { text: '{{data}}', description: this.t('sugg_date_current') },
            { text: '{{hora}}', description: this.t('sugg_time_current') },
            { text: '{{pageTitle}}', description: 'Título da página atual' },
            { text: '{{pageURL}}', description: 'URL da página atual' },
            { text: '{{clipboard}}', description: 'Conteúdo da área de transferência' },
            { text: '{{imagem:ID_DO_DRIVE}}', description: 'Insere imagem do Google Drive (use o ID do arquivo)' },
            // 🏢 Variáveis Sociais
            { text: '{{cnpj:{{input:CNPJ?}}}}', description: '🏢 Consulta CNPJ — retorna todos os dados da empresa e o regime tributário' },
            { text: '{{cnpj.razao:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Razão Social' },
            { text: '{{cnpj.endereco:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Endereço completo' },
            { text: '{{cnpj.cidade:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Cidade' },
            { text: '{{cnpj.uf:{{input:CNPJ?}}}}', description: '🏢 CNPJ → UF' },
            { text: '{{cnpj.cep:{{input:CNPJ?}}}}', description: '🏢 CNPJ → CEP' },
            { text: '{{cnpj.cnae:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Atividade (CNAE)' },
            { text: '{{cnpj.regime:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Regime tributário (Simples, Lucro Real...)' },
            { text: '{{cnpj.simples:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Optante do Simples Nacional (Sim/Não)' },
            { text: '{{cnpj.mei:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Optante do MEI (Sim/Não)' },
            { text: '{{cnpj.porte:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Porte (ME, EPP, Demais)' },
            { text: '{{cnpj.abertura:{{input:CNPJ?}}}}', description: '🏢 CNPJ → Data de abertura (DD/MM/AAAA)' },
            { text: '{{cnpj.socios:{{input:CNPJ?}}}}', description: '🏛️ CNPJ → Sócios com qualificação (QSA)' },
            { text: '{{cnpj.socios_nomes:{{input:CNPJ?}}}}', description: '🏛️ CNPJ → Só os nomes dos sócios' },
            { text: '{{cnpj.administradores:{{input:CNPJ?}}}}', description: '🏛️ CNPJ → Administradores / diretores' },
            { text: '{{cnpj.capital:{{input:CNPJ?}}}}', description: '🏛️ CNPJ → Capital social (R$)' },
            { text: '{{cnpj.capital_extenso:{{input:CNPJ?}}}}', description: '🏛️ CNPJ → Capital social + extenso' },
            { text: '{{cnpj.natureza:{{input:CNPJ?}}}}', description: '🏛️ CNPJ → Natureza jurídica (206-2 – Sociedade Empresária Limitada)' },
            { text: '{{cnpj.data_situacao:{{input:CNPJ?}}}}', description: '🏛️ CNPJ → Data da situação cadastral' },
            { text: '{{cep:{{input:CEP?}}}}', description: '📮 Consulta CEP — retorna endereço completo' },
            { text: '{{cep.logradouro:{{input:CEP?}}}}', description: '📮 CEP → Logradouro' },
            { text: '{{cep.bairro:{{input:CEP?}}}}', description: '📮 CEP → Bairro' },
            { text: '{{cep.cidade:{{input:CEP?}}}}', description: '📮 CEP → Cidade' },
            { text: '{{cep.uf:{{input:CEP?}}}}', description: '📮 CEP → UF' },
            { text: '{{cep.ibge:{{input:CEP?}}}}', description: '📮 CEP → Código IBGE do município' },
            { text: '{{extenso:{{input:Valor}}}}', description: '✍️ Valor por extenso — mil e quinhentos reais' },
            { text: '{{extenso:{{input:Valor}}|valor}}', description: '✍️ Valor + extenso — R$ 1.500,00 (mil e quinhentos reais)' },
            { text: '{{extenso:{{input:Quantidade}}|numero}}', description: '✍️ Número por extenso, sem moeda — mil e quinhentos' },
            { text: '{{extenso:{{input:Quantidade}}|feminino}}', description: '✍️ Número no feminino — duzentas (quotas, ações)' },
            { text: '{{data_ata}}', description: '📜 Data de ata — Aos dezoito dias do mês de novembro do ano de dois mil e vinte e seis' },
            { text: '{{data_ata:{{calendario:Data da reunião}}}}', description: '📜 Data de ata escolhida no calendário' },
            { text: '{{data_por_extenso}}', description: '📜 Data por extenso — dezoito de novembro de dois mil e vinte e seis' },
            { text: '{{diautil:5}}', description: '🗓️ 5º dia útil do mês atual (pagamento de salário)' },
            { text: '{{diautil:5|proximo}}', description: '🗓️ 5º dia útil do mês seguinte' },
            { text: '{{diautil:5|sabado}}', description: '🗓️ 5º dia útil contando sábado (critério trabalhista)' },
            { text: '{{ultimo_dia_util}}', description: '🗓️ Último dia útil do mês atual' },
            { text: '{{ultimo_dia_util:proximo}}', description: '🗓️ Último dia útil do mês seguinte' },
            { text: '{{proximo_dia_util}}', description: '🗓️ Próximo dia útil depois de hoje' },
            { text: '{{proximo_dia_util:{{calendario:Vencimento}}}}', description: '🗓️ Vencimento prorrogado — a data, se útil; senão o próximo dia útil' },
            { text: '{{dia_util_anterior:{{calendario:Vencimento}}}}', description: '🗓️ Vencimento antecipado — a data, se útil; senão o dia útil anterior' },
            { text: '{{dias_uteis:+15}}', description: '⏱️ Prazo de 15 dias úteis a partir de hoje' },
            { text: '{{dias_uteis:{{calendario:Data inicial}}|+15}}', description: '⏱️ Prazo de 15 dias úteis a partir de uma data' },
            { text: '{{feriado}}', description: '🎌 Nome do feriado nacional de hoje (vazio se não for feriado)' },
            { text: '{{avisoprevio:{{calendario:Admissão}}|{{calendario:Data do aviso}}}}', description: '👥 Aviso prévio proporcional — 51 dias — de 19/11/2026 a 08/01/2027' },
            { text: '{{avisoprevio:{{calendario:Admissão}}|{{calendario:Data do aviso}}|dias}}', description: '👥 Aviso prévio — só a quantidade de dias (30 + 3 por ano, até 90)' },
            { text: '{{avisoprevio:{{calendario:Admissão}}|{{calendario:Data do aviso}}|termino}}', description: '👥 Aviso prévio — data de término' },
            { text: '{{experiencia:{{calendario:Admissão}}}}', description: '👥 Contrato de experiência — fim dos 45 dias e da prorrogação (90)' },
            { text: '{{experiencia:{{calendario:Admissão}}|45}}', description: '👥 Experiência — fim de um período de N dias (máx. 90)' },
            { text: '{{ferias:{{calendario:Admissão}}}}', description: '🏖️ Férias — último período aquisitivo e data-limite de concessão' },
            { text: '{{ferias:{{calendario:Admissão}}|limite}}', description: '🏖️ Férias — data-limite para conceder (depois disso, em dobro)' },
            { text: '{{ferias:{{calendario:Admissão}}|aquisitivo}}', description: '🏖️ Férias — período aquisitivo em curso' },
            { text: '{{ferias:{{calendario:Admissão}}|concessivo}}', description: '🏖️ Férias — período concessivo do último aquisitivo' },
            { text: '{{tempo_casa:{{calendario:Admissão}}}}', description: '⏳ Tempo de casa — 3 anos, 4 meses e 12 dias' },
            { text: '{{idade:{{calendario:Data de nascimento}}}}', description: '🎂 Idade em anos' },
            { text: '{{nfe:{{input:Chave de acesso}}}}', description: '🧾 Chave NF-e/CT-e → modelo, número, série, emitente, UF e emissão' },
            { text: '{{nfe:{{clipboard}}}}', description: '🧾 Lê a chave de acesso copiada' },
            { text: '{{nfe:{{input:Chave de acesso}}|numero}}', description: '🧾 Chave → número da nota' },
            { text: '{{nfe:{{input:Chave de acesso}}|cnpj}}', description: '🧾 Chave → CNPJ do emitente' },
            { text: '{{nfe:{{input:Chave de acesso}}|valida}}', description: '🧾 Chave → dígito verificador confere? (Sim/Não)' },
            { text: '{{salario_minimo}}', description: '📊 Salário mínimo vigente (R$ 1.621,00 em 2026)' },
            { text: '{{teto_inss}}', description: '📊 Teto do INSS vigente' },
            { text: '{{inss:{{input:Salário bruto}}}}', description: '📊 Desconto de INSS do empregado (tabela progressiva)' },
            { text: '{{inss:{{input:Salário bruto}}|aliquota}}', description: '📊 Alíquota efetiva do INSS' },
            { text: '{{irrf:{{input:Salário bruto}}}}', description: '📊 IRRF mensal (com a redução da Lei 15.270/2025)' },
            { text: '{{irrf:{{input:Salário bruto}}|{{input:Dependentes}}|detalhe}}', description: '📊 IRRF com dependentes e memória de cálculo' },
            { text: '{{simples:III|{{input:RBT12}}}}', description: '📊 Simples Nacional — faixa e alíquota efetiva (anexos I a V)' },
            { text: '{{simples:III|{{input:RBT12}}|{{input:Faturamento do mês}}}}', description: '📊 Simples Nacional — DAS estimado do mês' },
            { text: '{{vencimento:DAS}}', description: '📆 Vencimento do DAS da competência anterior (ajustado ao dia útil)' },
            { text: '{{vencimento:FGTS}}', description: '📆 Vencimento do FGTS Digital (também INSS, IRRF, PIS, ESOCIAL)' },
            { text: '{{vencimentos}}', description: '📆 Lista dos vencimentos do mês (competência anterior)' },
            { text: '{{vencimentos:12/2026}}', description: '📆 Vencimentos de uma competência específica' },
            { text: '{{tabelas_vigencia}}', description: '📊 Ano das tabelas em uso — avisa se estiverem desatualizadas' },
            { text: '\\n', description: this.t('sugg_newline') }
        ];
    }

    applyLanguage(lang) {
        const dict = this.translations[lang] || this.translations['pt-BR'];

        // Update Suggestion Data
        this.updateSuggestionData();

        // Update all data-i18n elements
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');

            // Dynamic Version (Auto-update)
            if (key === 'version_footer') {
                const ver = chrome.runtime.getManifest().version;
                el.innerText = `PROMPTO v${ver}`;
                return;
            }

            if (dict[key]) {
                if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                    // Usually value, but for buttons it might be text
                } else {
                    el.innerHTML = dict[key];
                }
            }

            // Handle placeholders
            const placeholderKey = el.getAttribute('data-i18n-placeholder');
            if (placeholderKey && dict[placeholderKey]) {
                el.setAttribute('placeholder', dict[placeholderKey]);
            }

            // Handle titles
            const titleKey = el.getAttribute('data-i18n-title');
            if (titleKey && dict[titleKey]) {
                el.setAttribute('title', dict[titleKey]);
            }
        });

        // Specific fix for select title if it has data-i18n-title
        document.querySelectorAll('select[data-i18n-title], button[data-i18n-title]').forEach(el => {
            const key = el.getAttribute('data-i18n-title');
            if (key && dict[key]) {
                el.setAttribute('title', dict[key]);
            }
        });

        // Acessibilidade: nome acessível para botões só-ícone (usa o title já traduzido)
        if (window.PromptoShared && PromptoShared.applyIconButtonLabels) {
            PromptoShared.applyIconButtonLabels(dict);
        }
        if (window.PromptoShared && PromptoShared.enhanceDialogs) {
            PromptoShared.enhanceDialogs(); // idempotente: só liga uma vez por modal
        }

        // Update placeholders
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            const key = el.getAttribute('data-i18n-placeholder');
            if (dict[key]) {
                if (el.tagName === 'DIV' && el.id === 'editor-container') {
                    el.setAttribute('data-placeholder', dict[key]);
                    if (this.quillEditor && this.quillEditor.root) {
                        this.quillEditor.root.dataset.placeholder = dict[key];
                    }
                } else {
                    el.placeholder = dict[key];
                }
            }
        });

        // Update text content of special buttons if needed
        const addSnippetBtn = document.getElementById('addSnippetBtn');
        if (addSnippetBtn) addSnippetBtn.textContent = dict['save_prompt'];

        const exportBtn = document.getElementById('exportSnippetsBtn');
        if (exportBtn) exportBtn.innerHTML = '📦 ' + dict['btn_export'].replace('📦 ', ''); // keep icon

        const importBtn = document.getElementById('importSnippetsBtn');
        if (importBtn) importBtn.innerHTML = '📥 ' + dict['btn_import'].replace('📥 ', '');

        const confirmImportBtn = document.getElementById('confirmManualImportBtn');
        if (confirmImportBtn) confirmImportBtn.innerHTML = '✅ ' + dict['btn_confirm_import'].replace('✅ ', '');

        // Re-render list to update any dynamic text there (if any, typically user content is user content, but weekdays need update)
        this.updateWeekdays(dict.weekdays);
    }

    updateWeekdays(weekdays) {
        const container = document.getElementById('weekdaysContainer');
        if (container && weekdays) {
            container.innerHTML = '';
            weekdays.forEach(day => {
                const span = document.createElement('span');
                span.textContent = day;
                container.appendChild(span);
            });
        }
    }

    async cycleTheme() {
        const themes = ['dark', 'light', 'lavender', 'sunset', 'emerald', 'cyber', 'rose', 'synthwave', 'coffee', 'terminal', 'platinum', 'dracula', 'oceanic', 'vintage', 'noite_iluminada', 'carnaval', 'bouquet', 'rose_garden', 'creme', 'papel_algodao', 'seda_perolada', 'argila_branca', 'linho_fino', 'nevoeiro', 'glass'];
        const currentIndex = themes.indexOf(this.currentTheme);
        const nextIndex = (currentIndex + 1) % themes.length;
        this.currentTheme = themes[nextIndex];

        await chrome.storage.local.set({ theme: this.currentTheme });
        this.applyTheme();
        this.updateThemeIcon();
    }

    updateThemeIcon() {
        const themeToggle = document.getElementById('themeToggle');
        if (!themeToggle) return;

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
            'dracula': '🧛',
            'oceanic': '🌊',
            'vintage': '📜',
            'noite_iluminada': '🌃',
            'carnaval': '🎭',
            'bouquet': '💐',
            'rose_garden': '🌷',
            'creme': '🍯',
            'papel_algodao': '📄',
            'seda_perolada': '🧵',
            'argila_branca': '🏺',
            'linho_fino': '🛏️',
            'nevoeiro': '🌫️',
            'glass': '🧊'
        };
        themeToggle.innerHTML = icons[this.currentTheme] || '🌙';
    }

    applyTheme() {
        const root = document.documentElement;
        const body = document.body;

        // Theme token lookup table — replaces 470-line if-else chain.
        // Each theme maps CSS custom property names to their values.
        const tokens = PopupManager.THEME_TOKENS[this.currentTheme];
        if (!tokens) return;

        // Reset classes — remove all known theme classes then add the current one.
        body.classList.remove(...PopupManager.ALL_THEME_CLASSES);
        body.classList.add(`${this.currentTheme}-theme`);

        // Apply all tokens in a tight loop (avoids per-theme branching).
        for (const [prop, val] of Object.entries(tokens)) {
            root.style.setProperty(prop, val);
        }
    }

    /**
     * Lazily load Quill CSS + JS + Format Painter plugin. Returns the same
     * promise on repeated calls. After assets are loaded, calls
     * setupQuillEditor() and sets this.quillReady = true.
     */
    loadQuillOnce() {
        if (this._quillLoadPromise) return this._quillLoadPromise;

        this._quillLoadPromise = new Promise((resolve, reject) => {
            // 1. Inject Quill Snow CSS
            if (!document.querySelector('link[href*="quill.snow.css"]')) {
                const css = document.createElement('link');
                css.rel = 'stylesheet';
                css.href = chrome.runtime.getURL('quill/quill.snow.css');
                document.head.appendChild(css);
            }

            // 2. Inject quill.min.js
            const qjs = document.createElement('script');
            qjs.src = chrome.runtime.getURL('quill/quill.min.js');
            qjs.onload = () => {
                // 3. Inject quill-format-painter.min.js (after Quill is global)
                const fpjs = document.createElement('script');
                fpjs.src = chrome.runtime.getURL('quill/quill-format-painter.min.js');
                fpjs.onload = () => {
                    this.setupQuillEditor();
                    this.quillReady = true;
                    resolve();
                };
                fpjs.onerror = () => {
                    // Format Painter is optional — still proceed
                    this.setupQuillEditor();
                    this.quillReady = true;
                    resolve();
                };
                document.head.appendChild(fpjs);
            };
            qjs.onerror = () => reject(new Error('Failed to load quill.min.js'));
            document.head.appendChild(qjs);
        });

        return this._quillLoadPromise;
    }

    setupQuillEditor() {
        const editorContainer = document.getElementById('editor-container');
        if (!editorContainer) {
            console.error('Quill Editor: Elemento #editor-container não encontrado no DOM!');
            return;
        }

        if (typeof Quill === 'undefined') {
            console.error('Quill: Biblioteca não carregada.');
            editorContainer.innerHTML = '<div style="padding: 12px; color: var(--danger); font-size: 11px;">⚠️ Editor não carregado. Verifique os arquivos.</div>';
            return;
        }

        // Registra plugin Format Painter (pincel de formatação)
        if (typeof QuillFormatPainter !== 'undefined') {
            try {
                QuillFormatPainter.registerFormatPainter(Quill);
            } catch (e) {
                console.error('Format Painter: erro ao registrar', e);
            }
        }

        const toolbarOptions = [
            [{ 'header': [1, 2, 3, false] }],
            ['bold', 'italic', 'underline', 'strike'],
            [{ 'color': [] }, { 'background': [] }],
            [{ 'list': 'ordered' }, { 'list': 'bullet' }, { 'list': 'check' }],
            [{ 'align': [] }],
            ['blockquote', 'code-block'],
            [{ 'indent': '-1' }, { 'indent': '+1' }],
            [{ 'script': 'sub' }, { 'script': 'super' }],
            ['link'],
            ['clean']
        ];

        this.quillEditor = new Quill(editorContainer, {
            modules: {
                toolbar: toolbarOptions,
                formatPainter: {}
            },
            placeholder: 'Texto que será expandido...',
            theme: 'snow'
        });

        // Monitora tamanho do conteúdo para evitar quota exceeded
        this.quillEditor.on('text-change', () => {
            const content = this.quillEditor.root.innerHTML;
            if (content.length > 50000) { // Limite preventivo
                this.showAlert(this.t('msg_long_content'), 'warning');
            }

            // Atualiza contador de caracteres
            this.updateCharCounter();

            // Autosave do rascunho (o popup fecha ao clicar fora)
            this.scheduleDraftSave();
        });

        // Inicializa contador
        this.updateCharCounter();

        // Restaura rascunho não salvo de uma sessão anterior
        this.restoreDraft();
    }

    // ── Rascunho (autosave) ───────────────────────────────────────────────
    // O popup do Chrome é descartado ao clicar fora. Sem isto, um prompto
    // longo digitado some sem aviso.
    scheduleDraftSave() {
        clearTimeout(this._draftTimer);
        this._draftTimer = setTimeout(() => this.saveDraft(), 600);
    }

    async saveDraft() {
        const triggerInput = document.getElementById('newTrigger');
        const groupInput = document.getElementById('newGroup');
        const content = this.quillEditor ? this.quillEditor.root.innerHTML : '';
        const draft = {
            trigger: triggerInput ? triggerInput.value : '',
            group: groupInput ? groupInput.value : '',
            content
        };

        const isEmpty = !draft.trigger && !draft.group && (!content || content === '<p><br></p>');
        if (isEmpty) {
            await this.clearDraft();
            return;
        }

        try {
            await chrome.storage.local.set({ popupDraft: draft });
            this.setDraftStatus(this.t('draft_saved') || 'Rascunho salvo');
        } catch (e) {
            console.warn('saveDraft: falha ao salvar rascunho', e);
        }
    }

    async clearDraft() {
        clearTimeout(this._draftTimer);
        try {
            await chrome.storage.local.remove('popupDraft');
        } catch (e) {
            console.warn('clearDraft: falha ao remover rascunho', e);
        }
        this.setDraftStatus('');
    }

    async restoreDraft() {
        try {
            const data = await chrome.storage.local.get('popupDraft');
            const draft = data.popupDraft;
            if (!draft) return;

            const triggerInput = document.getElementById('newTrigger');
            const groupInput = document.getElementById('newGroup');
            if (triggerInput) triggerInput.value = draft.trigger || '';
            if (groupInput) groupInput.value = draft.group || '';

            if (draft.content && this.quillEditor) {
                this.quillEditor.clipboard.dangerouslyPasteHTML(0, draft.content);
                this.updateCharCounter();
            }

            if (draft.trigger || draft.group || draft.content) {
                this.setDraftStatus(this.t('draft_restored') || 'Rascunho restaurado');
            }
        } catch (e) {
            console.warn('restoreDraft: falha ao restaurar rascunho', e);
        }
    }

    setDraftStatus(text) {
        const el = document.getElementById('draftStatus');
        if (el) el.textContent = text || '';
    }

    async loadData(preloadedData) {
        try {
            const data = preloadedData || await chrome.storage.local.get(['snippets', 'isEnabled', 'expansionCount', 'charsSaved', 'formattingEnabled', 'dailyStats', 'isTourDone']);
            this.snippets = this.decompressAndAdaptSnippets(data.snippets || this.getDefaultSnippets());
            this.isTourDone = data.isTourDone || false;
            this.isEnabled = data.isEnabled !== false;
            this.expansionCount = data.expansionCount || 0;
            this.charsSaved = data.charsSaved || 0;
            this.formattingEnabled = data.formattingEnabled !== false;
            this.dailyStats = data.dailyStats || {};
            console.log('loadData: Snippets carregados:', Object.keys(this.snippets).length, 'Expansões:', this.expansionCount, 'Economia:', this.charsSaved);
        } catch (error) {
            console.error('loadData: Erro ao carregar dados:', error);
            throw error;
        }
    }

    async migrateFromSync() {
        try {
            const localData = await chrome.storage.local.get(['migrationDone']);
            if (localData.migrationDone) return;

            const syncData = await chrome.storage.sync.get(['snippets', 'isEnabled', 'expansionCount', 'formattingEnabled']);
            if (syncData.snippets) {
                console.log('🚀 Migrando dados do Sync para Local Storage...');
                await chrome.storage.local.set({
                    snippets: syncData.snippets,
                    isEnabled: syncData.isEnabled !== false,
                    expansionCount: syncData.expansionCount || 0,
                    formattingEnabled: syncData.formattingEnabled !== false,
                    migrationDone: true
                });
                // Opcional: Limpar sync para economizar espaço
                // await chrome.storage.sync.clear();
            } else {
                await chrome.storage.local.set({ migrationDone: true });
            }
        } catch (e) {
            console.error('Erro na migração:', e);
        }
    }

    // NOVO: Suporta tanto formato comprimido quanto não comprimido
    decompressAndAdaptSnippets(rawSnippets) {
        const decompressed = {};

        for (const trigger in rawSnippets) {
            if (rawSnippets.hasOwnProperty(trigger)) {
                const value = rawSnippets[trigger];

                // Formato comprimido: {e: expansion, g: group, t: type, u: usage, p: pinned}
                if (value && typeof value === 'object' && value.e !== undefined) {
                    decompressed[trigger] = {
                        expansion: value.e,
                        group: value.g || 'Geral',
                        type: value.t || 'html',
                        usage: value.u || 0,
                        pinned: value.p || false
                    };
                }
                // Formato normal: {expansion: ..., group: ..., type: ..., usage: ..., pinned: ...}
                else if (value && typeof value === 'object' && value.expansion !== undefined) {
                    decompressed[trigger] = {
                        expansion: value.expansion,
                        group: value.group || 'Geral',
                        type: value.type || 'html',
                        usage: value.usage || 0,
                        pinned: value.pinned || false
                    };
                }
                // Formato legado: string simples
                else if (typeof value === 'string') {
                    const isHtml = /<[a-z][\s\S]*>/i.test(value);
                    decompressed[trigger] = {
                        expansion: value,
                        group: this.getDefaultGroupForLegacyDQE(trigger, value),
                        type: isHtml ? 'html' : 'text'
                    };
                }
            }
        }

        return decompressed;
    }

    // NOVO: Função para limpar HTML desnecessário do Quill
    // Corrige lista do Quill 2.0: o botão "bullet" emite <ol data-list="bullet">.
    // Sem o CSS do Quill, o <ol> renderiza como lista NUMERADA em qualquer página.
    // Convertemos para <ul> semântico para que apareça como marcadores (bullets).
    normalizeQuillLists(html) {
        if (typeof document === 'undefined' || !html) return html;
        const tmp = document.createElement('div');
        tmp.innerHTML = html;

        // Remove marcadores ocultos do Quill (números/bullets) antes de processar
        tmp.querySelectorAll('span.ql-ui').forEach((s) => s.remove());

        // Self-heal: <ol data-list="bullet"> (formato legado desta extensão) → <ul>,
        // que é o formato NATIVO do Quill 2.0 para listas de marcadores.
        tmp.querySelectorAll('ol[data-list="bullet"]').forEach((ol) => {
            const ul = document.createElement('ul');
            while (ol.firstChild) ul.appendChild(ol.firstChild);
            ol.replaceWith(ul);
        });

        // Garante data-list="bullet" em todo <li> de <ul> (formato nativo do Quill 2.0),
        // para fazer round-trip correto ao reabrir no editor. Também cura <ul> legados
        // que perderam o atributo (caso contrário o Quill reinterpreta como numerada).
        tmp.querySelectorAll('ul').forEach((ul) => {
            ul.querySelectorAll('li').forEach((li) => {
                if (!li.hasAttribute('data-list')) li.setAttribute('data-list', 'bullet');
            });
        });

        // Listas ordenadas (<ol>): preservadas como <ol> com <li data-list="ordered">
        // (formato nativo do Quill 2.0), para round-trip correto ao reabrir no editor.
        // Também cura <ol> legados que perderam o atributo (caso contrário o Quill
        // reinterpreta como lista de marcadores).
        tmp.querySelectorAll('ol').forEach((ol) => {
            ol.querySelectorAll('li').forEach((li) => {
                if (!li.hasAttribute('data-list')) li.setAttribute('data-list', 'ordered');
            });
        });

        return tmp.innerHTML;
    }

    cleanQuillHTML(html) {
        if (!html || html === '<p><br></p>') return '';

        html = this.normalizeQuillLists(html);

        // Remove atributos desnecessários do Quill
        let cleaned = html
            .replace(/class="[^"]*"/g, '') // Remove classes
            .replace(/data-(?!list)[^=]*="[^"]*"/g, '') // Remove data attributes (mantém data-list das listas)
            .replace(/style="[^"]*"/g, (match) => {
                // Mantém apenas estilos importantes (cor)
                if (match.includes('color:')) return match;
                return '';
            });

        // Sanitização de segurança: remove tags perigosas e handlers de eventos
        cleaned = cleaned
            .replace(/<script[\s\S]*?<\/script>/gi, '')
            .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
            .replace(/<object[\s\S]*?<\/object>/gi, '')
            .replace(/<embed[\s\S]*?\/?>/gi, '')
            .replace(/<link[\s\S]*?\/?>/gi, '')
            .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
            .replace(/\s(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '');

        // Normaliza parágrafos do Quill para quebras de linha simples
        // Converte <p>texto</p> em texto<br>
        cleaned = cleaned
            .replace(/<p><br><\/p>/g, '<br>') // <p><br></p> → <br>
            .replace(/<p><\/p>/g, '') // Remove parágrafos vazios
            .replace(/<p>/g, '') // Remove abertura de <p>
            .replace(/<\/p>/g, '<br>'); // Fecha </p> vira <br>

        // Remove <br> duplicados ou no final
        cleaned = cleaned
            .replace(/(<br>\s*){3,}/g, '<br><br>') // Máximo 2 <br> consecutivos
            .replace(/(<br>\s*)+$/g, '') // Remove <br> no final
            .replace(/\s+/g, ' ') // Normaliza espaços
            .trim();

        return cleaned;
    }

    // NOVO: Comprime dados antes de salvar
    compressSnippetData(snippets) {
        const compressed = {};

        for (const [trigger, data] of Object.entries(snippets)) {
            // Limpa o HTML e comprime
            const cleanExpansion = this.cleanQuillHTML(data.expansion);

            compressed[trigger] = {
                e: cleanExpansion, // 'e' ao invés de 'expansion'
                g: data.group || 'Geral', // 'g' ao invés de 'group'
                t: data.type || 'html', // 't' ao invés de 'type'
                u: data.usage || 0,      // 'u' ao invés de 'usage'
                p: data.pinned || false  // 'p' ao invés de 'pinned'
            };
        }

        return compressed;
    }

    getDefaultGroupForLegacyDQE(trigger, content) {
        if (trigger.startsWith('/ass')) return 'Padrão';
        if (trigger.startsWith('/meet')) return 'Reuniões';
        if (trigger.startsWith('/lorem')) return 'Dev';
        if (trigger.startsWith('/testehtml')) return 'Testes';
        if (trigger.startsWith('/darf')) return 'Fiscal';
        if (trigger.startsWith('/suporte') || trigger.startsWith('/chamado')) return 'Suporte';
        if (trigger.startsWith('/apresentacao')) return 'Comercial';
        if (trigger.startsWith('/convite') || content.includes('evento')) return 'Marketing';
        if (trigger.startsWith('/saudacao')) return 'Padrão';
        return 'Geral';
    }

    getDefaultSnippets() {
        return {
            '/boasvindas': {
                expansion: '{{SAUDACAO}}, {{nomeDestinatario}}!<br><br>Seja muito bem-vindo à nossa equipe. É um prazer ter você conosco!',
                group: '🛒 Vendas & Atendimento',
                type: 'html'
            },
            '/reuniao': {
                expansion: '{{SAUDACAO}}!<br><br>Gostaria de agendar uma breve reunião para falarmos sobre {{input:Assunto}}.<br><br>Qual destes horários fica melhor para você?<br>{{selecionar:Segunda-feira às 10h, Terça-feira às 14h, Quarta-feira às 09h}}',
                group: '📅 Agendas',
                type: 'html'
            },
            '/atestado': {
                expansion: 'Recebi o atestado médico do colaborador {{input:Nome do Funcionário}} referente ao dia {{calendario:Data do Atestado}}.<br><br>Documento processado em: {{DATA_EXTENSO}} por {{userName}}.',
                group: '🏢 RH & Depto Pessoal',
                type: 'html'
            },
            '/followup': {
                expansion: 'Oi {{nomeDestinatario}},<br><br>Escrevo sobre o e-mail "{{assuntoEmail}}".<br><br>{{se_vazio:assuntoEmail|Ainda não tive seu retorno sobre a proposta anterior. Teria alguma novidade?}}',
                group: '🛒 Vendas & Atendimento',
                type: 'html'
            },
            '/resumo': {
                expansion: '{{SAUDACAO}}!<br><br>Fiz um resumo desta página para você:<br>📌 <b>Título:</b> {{pageTitle}}<br>🔗 <b>Link:</b> {{pageURL}}<br><br>🤖 <b>Resumo IA:</b> {{gemini:Resuma os 3 pontos principais deste site: {{pageURL}}}}',
                group: '✨ Inteligência Artificial',
                type: 'html'
            },
            '/formatar': {
                expansion: 'Ajuste de cadastro realizado:<br><br>👤 <b>NOME:</b> {{MAIUSCULO:{{input:Nome Completo}}}}<br>📂 <b>SETOR:</b> {{MAIUSCULO:{{input:Departamento}}}}<br>📝 <b>NOTA:</b> {{MINUSCULO:{{input:Observação}}}}',
                group: '⚙️ Utilitários',
                type: 'html'
            },
            '/copia': {
                expansion: '{{SAUDACAO}},<br><br>Conforme conversamos, segue a informação que eu havia copiado:<br><br><blockquote style="border-left: 4px solid var(--primary); padding-left: 10px; margin: 10px 0; font-style: italic;">{{clipboard}}</blockquote>',
                group: '⚙️ Utilitários',
                type: 'html'
            },
            '/validador': {
                expansion: 'Relatório Final - ID: {{UUID}}<br>Data: {{DATA:DD/MM/YYYY}} às {{HORA}}<br><br>Verificado por: {{userEmail}}<br>Status: ✅ VALIDADO',
                group: '⚙️ Utilitários',
                type: 'html'
            },
            '/ia-traduzir': {
                expansion: '{{gemini:Traduza o seguinte texto para Inglês mantendo o tom profissional: {{clipboard}}}}',
                group: '✨ Inteligência Artificial',
                type: 'html'
            }
        };
    }

    setupEventListeners() {
        const expandBtn = document.getElementById('expandBtn');
        if (expandBtn) {
            expandBtn.addEventListener('click', () => {
                chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
            });
        }

        const lembretesBtn = document.getElementById('lembretesBtn');
        if (lembretesBtn) {
            lembretesBtn.addEventListener('click', () => {
                chrome.tabs.create({ url: chrome.runtime.getURL('src/lembretes/lembretes.html') });
            });
        }

        const s360Btn = document.getElementById('s360Btn');
        if (s360Btn) {
            s360Btn.addEventListener('click', () => {
                chrome.tabs.create({ url: chrome.runtime.getURL('s360.html') });
            });
        }

        // Sidebar Navigation
        const navNewPrompt = document.getElementById('navNewPrompt');
        if (navNewPrompt) {
            navNewPrompt.addEventListener('click', (e) => {
                e.preventDefault();
                const input = document.getElementById('newTrigger');
                if (input) {
                    input.focus();
                    input.scrollIntoView({ behavior: 'smooth' });
                }
            });
        }

        // Editor Expansion Toggle
        const editorExpandBtn = document.querySelector('.btn-expandir');
        const popupContainer = document.getElementById('popupContainer');
        if (editorExpandBtn && popupContainer) {
            editorExpandBtn.addEventListener('click', function() {
                popupContainer.classList.toggle('expandido');
                var isExpanded = popupContainer.classList.contains('expandido');
                editorExpandBtn.setAttribute('aria-expanded', String(isExpanded));
                editorExpandBtn.setAttribute('aria-label', isExpanded ? 'Colapsar editor' : 'Expandir editor');
                editorExpandBtn.setAttribute('title', isExpanded ? 'Colapsar editor' : 'Expandir editor');
                editorExpandBtn.textContent = isExpanded ? '⤡' : '⤢';
            });
        }

        const toggleSwitch = document.getElementById('toggleSwitch');
        if (toggleSwitch) {
            toggleSwitch.addEventListener('click', () => this.toggleExpander());
        }

        const formattingToggle = document.getElementById('formattingToggle');
        if (formattingToggle) {
            formattingToggle.addEventListener('click', () => this.toggleFormatting());
        }

        const addBtn = document.getElementById('addSnippetBtn');
        if (addBtn) {
            addBtn.addEventListener('click', () => this.saveDQE());
        }

        const exportSnippetsBtn = document.getElementById('exportSnippetsBtn');
        if (exportSnippetsBtn) {
            exportSnippetsBtn.addEventListener('click', () => this.exportDQEs());
        }

        const importBtn = document.getElementById('importSnippetsBtn');
        const fileInput = document.getElementById('importFileInput');
        if (importBtn && fileInput) {
            importBtn.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', (e) => this.handleFileImport(e));
        }

        const toggleManual = document.getElementById('toggleManualImport');
        if (toggleManual) {
            toggleManual.addEventListener('click', (e) => {
                e.preventDefault();
                const textarea = document.getElementById('importSnippetsTextarea');
                const btn = document.getElementById('confirmManualImportBtn');
                const isHidden = textarea.style.display === 'none';
                textarea.style.display = isHidden ? 'block' : 'none';
                if (btn) btn.style.display = isHidden ? 'block' : 'none';
            });
        }

        const confirmManualImportBtn = document.getElementById('confirmManualImportBtn');
        if (confirmManualImportBtn) {
            confirmManualImportBtn.addEventListener('click', () => this.importDQEs());
        }

        const renameGroupBtn = document.getElementById('renameGroupBtn');
        if (renameGroupBtn) {
            renameGroupBtn.addEventListener('click', () => this.renameGroup());
        }

        const communityBtn = document.getElementById('communityBtn');
        if (communityBtn) {
            communityBtn.addEventListener('click', () => {
                chrome.tabs.create({ url: 'https://t.me/+E6-6bsk8HdxhMTgx' });
            });
        }

        const magicImportBtn = document.getElementById('magicImportBtn');
        if (magicImportBtn) {
            magicImportBtn.addEventListener('click', async () => {
                try {
                    const text = await navigator.clipboard.readText();
                    if (!text) throw new Error(this.t('msg_magic_import_error'));

                    // Tenta detectar se é um JSON válido de promptos
                    JSON.parse(text); // Validação básica
                    await this.processImportData(text);
                    this.showAlert(this.t('msg_magic_import_success'), 'success');
                } catch (err) {
                    console.error('Magic Import failed:', err);
                    this.showAlert(this.t('msg_magic_import_error'), 'warning');
                }
            });
        }

        const groupFilter = document.getElementById('groupFilter');
        if (groupFilter) {
            groupFilter.addEventListener('change', (e) => {
                this.currentFilterGroup = e.target.value;
                this.updateUI();
            });
        }

        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.currentSearchTerm = e.target.value.toLowerCase().trim();
                this.updateUI();
            });
        }

        const triggerInput = document.getElementById('newTrigger');
        if (triggerInput) {
            triggerInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.saveDQE();
                }
            });
        }

        // Smart Toolbar Variable Buttons
        const smartVarButtons = document.querySelectorAll('.smart-var-btn');
        smartVarButtons.forEach(btn => {
            btn.addEventListener('mousedown', (e) => {
                e.preventDefault(); // Prevent focus loss from editor
                const varText = btn.getAttribute('data-var');
                if (varText && window.insertVar) {
                    window.insertVar(varText);
                }
            });
        });

        // Smart Variables Picker
        const smartVarsTrigger = document.getElementById('smartVarsTrigger');
        if (smartVarsTrigger) {
            smartVarsTrigger.addEventListener('click', () => this.openSmartVariablesPicker());
        }

        // Fórmula Mágica
        const formulaMagicaTrigger = document.getElementById('formulaMagicaTrigger');
        if (formulaMagicaTrigger) {
            formulaMagicaTrigger.addEventListener('click', async () => {
                try {
                    await window.PromptoShared.loadScriptOnce('src/modules/FormulaWizard.js');
                } catch (e) {
                    console.error('FormulaWizard: falha ao carregar módulo', e);
                    return;
                }
                if (typeof window.openFormulaWizard === 'function') {
                    window.openFormulaWizard('popup');
                }
            });
        }

        // Agilson — botão na toolbar (menu superior)
        const agilsonToolbarTrigger = document.getElementById('agilsonToolbarTrigger');
        if (agilsonToolbarTrigger) {
            agilsonToolbarTrigger.addEventListener('click', () => this.openAgilson());
        }

        // Badge de Nível: Clicar para ver celebração premium
        const levelBadge = document.getElementById('userLevelBadge');
        if (levelBadge) {
            levelBadge.style.cursor = 'pointer';
            levelBadge.addEventListener('click', () => {
                if (this.currentLevelInfo) {
                    this.showLevelUpCelebration(
                        this.currentLevelInfo.level,
                        this.currentLevelInfo.name,
                        this.currentLevelInfo.message
                    );
                }
            });
        }

        // ========================================
        // 🎨 GALERIA DE TEMAS
        // ========================================

        // Abrir galeria ao clicar no botão de tema
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            // Clique normal: abre galeria
            themeToggle.addEventListener('click', (e) => {
                if (!e.shiftKey) {
                    this.showThemeGallery();
                } else {
                    // Shift+Click: cicla temas (comportamento antigo)
                    this.cycleTheme();
                }
            });
        }

        // Fechar galeria
        const closeGalleryBtn = document.getElementById('closeThemeGallery');
        const closeGalleryBtn2 = document.getElementById('closeThemeGalleryBtn');
        const galleryOverlay = document.querySelector('.theme-gallery-overlay');

        if (closeGalleryBtn) {
            closeGalleryBtn.addEventListener('click', () => this.hideThemeGallery());
        }
        if (closeGalleryBtn2) {
            closeGalleryBtn2.addEventListener('click', () => this.hideThemeGallery());
        }
        if (galleryOverlay) {
            galleryOverlay.addEventListener('click', () => this.hideThemeGallery());
        }

        // Selecionar tema na galeria
        document.querySelectorAll('.theme-card').forEach(card => {
            card.addEventListener('click', async () => {
                const theme = card.dataset.theme;
                this.currentTheme = theme;
                await chrome.storage.local.set({ theme: theme });
                this.applyTheme();
                this.updateThemeIcon();
                this.updateGallerySelection();
            });
        });

        // Auto-Switch Dia/Noite
        const autoSwitchCheckbox = document.getElementById('autoSwitchTheme');
        if (autoSwitchCheckbox) {
            // Carregar estado salvo
            chrome.storage.local.get(['autoSwitchTheme'], (data) => {
                autoSwitchCheckbox.checked = data.autoSwitchTheme || false;
            });

            // Salvar ao mudar
            autoSwitchCheckbox.addEventListener('change', async (e) => {
                const enabled = e.target.checked;
                await chrome.storage.local.set({ autoSwitchTheme: enabled });

                if (enabled) {
                    this.applyAutoSwitchTheme();
                }
            });
        }

        // AI Prompto Creator
        const aiCreatorBtn = document.getElementById('aiPromptoCreator');
        if (aiCreatorBtn) {
            aiCreatorBtn.addEventListener('click', () => this.openAIPromptoCreator());
        }

        // Show Level Up Celebration on Badge Click
        // The old level badge click handler was removed as per instructions.

        // 🎨 NOVO: Advanced Vars Accordion Toggle
        const toggleAdvancedBtn = document.getElementById('toggleAdvancedVars');
        const advancedPanel = document.getElementById('advancedVarsPanel');
        if (toggleAdvancedBtn && advancedPanel) {
            toggleAdvancedBtn.addEventListener('click', () => {
                const isHidden = advancedPanel.style.display === 'none';

                if (isHidden) {
                    advancedPanel.style.display = 'block';
                    advancedPanel.classList.remove('hidden');
                    toggleAdvancedBtn.classList.add('active');
                } else {
                    advancedPanel.classList.add('hidden');
                    toggleAdvancedBtn.classList.remove('active');
                    setTimeout(() => {
                        advancedPanel.style.display = 'none';
                    }, 300);
                }
            });
        }

        // 🎨 NOVO: Toolbar Variable Chips (Quick Insert)
        const toolbarBtns = document.querySelectorAll('.toolbar-btn[data-var], .var-chip');
        toolbarBtns.forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.preventDefault();
                const varText = btn.getAttribute('data-var');
                if (!varText) return;
                await this.loadQuillOnce();
                if (this.quillEditor) {
                    const range = this.quillEditor.getSelection() || { index: this.quillEditor.getLength() };
                    this.quillEditor.insertText(range.index, varText);
                    this.quillEditor.setSelection(range.index + varText.length);

                    // Visual feedback
                    btn.style.transform = 'scale(0.95)';
                    setTimeout(() => {
                        btn.style.transform = '';
                    }, 100);
                }
            });
        });
    }

    async openAIPromptoCreator() {
        // Ensure Quill is loaded (needed to fill the editor with AI-generated content).
        await this.loadQuillOnce();

        // Check if Gemini is configured
        if (!this.geminiApiKey) {
            this.showAlert(this.t('placeholder_api_key') + '!', 'warning');
            return;
        }

        // Create modal
        const modal = document.createElement('div');
        modal.className = 'smart-vars-modal';
        modal.innerHTML = `
            <div class="smart-vars-panel">
                <div class="smart-vars-header">
                    <h3>${this.t('ai_modal_title') || '🤖 Gerar com IA'}</h3>
                    <button class="smart-vars-close">×</button>
                </div>
                <div class="smart-vars-content">
                    <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 20px; line-height: 1.6;">
                        ${this.t('ai_modal_subtitle') || 'Descreva o que você quer e a IA criará um prompto inteligente com as variáveis certas!'}
                    </p>
                    <textarea id="aiPromptoDescription"
                        placeholder="${this.t('ai_modal_placeholder') || 'Ex: Quero um email de follow-up de vendas para enviar 3 dias após uma reunião'}"
                        style="width: 100%; min-height: 100px; padding: 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--input-bg); color: var(--text); font-size: 13px; resize: vertical;"></textarea>

                    <div style="margin-top: 16px; display: flex; gap: 8px; justify-content: flex-end;">
                        <button class="btn" id="aiCancelBtn" style="background: var(--btn-secondary-bg); color: var(--text);">${this.t('btn_cancel') || 'Cancelar'}</button>
                        <button class="btn btn-primary" id="aiGenerateBtn">${this.t('btn_generate') || '✨ Gerar Prompto'}</button>
                    </div>

                    <div id="aiLoadingState" style="display: none; margin-top: 16px; text-align: center; color: var(--text-muted);">
                        <div style="font-size: 24px; margin-bottom: 8px;">🤖</div>
                        <div>${this.t('ai_loading_msg') || 'Criando seu prompto inteligente...'}</div>
                    </div>
                </div>
            </div>
        `;

        this.mount(modal);

        const descriptionInput = modal.querySelector('#aiPromptoDescription');
        const generateBtn = modal.querySelector('#aiGenerateBtn');
        const cancelBtn = modal.querySelector('#aiCancelBtn');
        const loadingState = modal.querySelector('#aiLoadingState');
        const closeBtn = modal.querySelector('.smart-vars-close');

        // Focus on textarea
        setTimeout(() => descriptionInput.focus(), 100);

        // Close handlers
        closeBtn.addEventListener('click', () => modal.remove());
        cancelBtn.addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        // Generate button
        generateBtn.addEventListener('click', async () => {
            const description = descriptionInput.value.trim();
            if (!description) {
                this.showAlert(this.t('msg_ai_description_empty') || 'Digite uma descrição do prompto que você quer criar', 'warning');
                return;
            }

            // Show loading
            generateBtn.disabled = true;
            loadingState.style.display = 'block';

            try {
                const result = await this.generatePromptoWithAI(description);
                modal.remove();

                // Fill the form with AI-generated content
                document.getElementById('newTrigger').value = result.trigger;
                document.getElementById('newGroup').value = result.group;
                if (this.quillEditor) {
                    this.quillEditor.setText(result.content);
                }

                this.showAlert('✅ Prompto criado com IA! Revise e salve.', 'success');
            } catch (error) {
                console.error('AI Generation Error:', error);
                this.showAlert('❌ Erro ao gerar prompto: ' + error.message, 'error');
                generateBtn.disabled = false;
                loadingState.style.display = 'none';
            }
        });
    }

    async improveWithAI(trigger) {
        const snippet = this.snippets[trigger];
        if (!snippet) return;

        let content = snippet.expansion;
        if (snippet.type === 'html') {
            content = this.stripHtmlAndNormalizeNewlinesForPreview(content);
        }

        await this.openAIPromptoCreator();

        // Find the newly created textarea and pre-fill it
        const descriptionInput = document.getElementById('aiPromptoDescription');
        if (descriptionInput) {
            const prefill = this.t('msg_ai_improve_prefill') || '';
            descriptionInput.value = `${prefill}\n\n---\n${this.t('shortcut')}: ${trigger}\n${this.t('cat_current')}:\n${content}`;

            // Trigger auto-focus
            descriptionInput.focus();
        }
    }

    async checkLocalAICapabilities() {
        // API atual do Chrome (LanguageModel). A antiga window.ai.createTextSession
        // saiu do Chrome e só retornava false — era um galho morto.
        const ok = await PromptoShared.hasBuiltInAI();
        if (ok) console.log('Gemini Nano utilizável localmente (custo zero).');
        return ok;
    }

    async generatePromptoWithAI(description) {
        const hasLocalAI = await this.checkLocalAICapabilities();

        // SYSTEM PROMPT (Shared)
        const systemPrompt = `Você é um assistente especializado em criar "promptos" (text expanders)... [Mesmo prompt anterior]... DESCRIÇÃO DO USUÁRIO: ${description}`;

        // 1. TENTA USAR IA LOCAL (Chrome Built-in AI) — roda na máquina, sem custo
        if (hasLocalAI) {
            try {
                const resultText = await PromptoShared.builtInAIPrompt(systemPrompt + " RESPONDA APENAS O JSON.");
                return PromptoShared.parseAIJson(resultText);
            } catch (e) {
                console.warn('Fallback: Local AI falhou, tentando nuvem...', e);
            }
        }

        // 2. FALLBACK PARA API CLOUD (Código existente)
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${this.geminiModel}:generateContent`, {
            method: 'POST',
            // Chave no header (não na URL): não vaza em logs, histórico nem Referer
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.geminiApiKey },
            body: JSON.stringify({
                contents: [{ parts: [{ text: systemPrompt }] }],
                generationConfig: PromptoShared.buildGeminiGenerationConfig(this.geminiModel, 1000)
            })
        });
        // ... existing response handling ...
        if (!response.ok) {
            if (response.status === 429) {
                throw new Error("Limite de requisições atingido. Aguarde 1 minuto e tente novamente.");
            }
            throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();
        if (data.error) {
            throw new Error(data.error.message || 'Erro desconhecido na API');
        }

        const aiText = data.candidates[0].content.parts[0].text.trim();

        // Extract JSON from response (handle markdown code blocks if present)
        let jsonText = aiText;
        if (aiText.includes('```')) {
            const match = aiText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
            if (match) jsonText = match[1];
        }

        const result = JSON.parse(jsonText);
        return result;
    }

    async openSmartVariablesPicker() {
        // Painel novo (smart-vars-panel.js + smart-vars.css): descreve-se o que vai
        // escrever e ele sugere as variáveis. Catálogo: smart_variables.json.
        const categorias = {
            'tratamento': this.t('cat_tratamento') || '🤝 Tratamento',
            'email_pessoas': this.t('cat_email_people') || '📧 Email & Pessoas',
            'cores': this.t('cat_colors') || '🎨 Cores & Marcadores',
            'cores_grifadas': this.t('cat_highlight_colors') || '🖌️ Cores de Fundo',
            'datas_prazos': this.t('cat_dates_deadlines') || '📅 Datas & Prazos',
            'documentos_prazos': '📜 Documentos & Prazos',
            'rh_fiscal': '👥 RH & Fiscal',
            'interativo': this.t('cat_interactive') || '🖱️ Interativo',
            'contexto_web': this.t('cat_web_context') || '🌍 Contexto Web',
            'logica_ia': this.t('cat_logic_ai') || '🧠 Lógica & IA',
            'texto_estilo': this.t('cat_text_style') || '✏️ Texto & Estilo',
            'forms_interativos': this.t('cat_forms') || '📝 Forms Interativos',
            'meus_dados': this.t('cat_my_data') || '👤 Meus Dados',
            'sociais': '🏢 Sociais',
            'consultas': '💱 Cotação & Clima'
        };
        try {
            await window.PromptoVarsPanel.open({
                categorias,
                t: (k) => this.t(k),
                inserir: async (varText) => {
                    if (window.insertVar) return window.insertVar(varText);
                    if (this.quillEditor) {
                        const range = this.quillEditor.getSelection() || { index: this.quillEditor.getLength() };
                        this.quillEditor.insertText(range.index, varText);
                        this.quillEditor.setSelection(range.index + varText.length);
                    }
                }
            });
        } catch (error) {
            console.error('Error opening smart variables:', error);
            this.showAlert(this.t('msg_error') || 'Erro ao abrir variáveis.', 'error');
        }
    }

    async toggleExpander() {
        this.isEnabled = !this.isEnabled;
        await this.saveData();
        await this.notifyContentScripts({ action: 'toggleExpander', enabled: this.isEnabled });
        chrome.runtime.sendMessage({ action: 'updateBadge', enabled: this.isEnabled }).catch(() => { });
        this.updateUI();
    }

    async toggleFormatting() {
        this.formattingEnabled = !this.formattingEnabled;
        await this.saveData();
        await this.notifyContentScripts({ action: 'toggleFormatting', enabled: this.formattingEnabled });
        this.updateUI();
    }

    setupSuggestionEvents() {
        const newTriggerInput = document.getElementById('newTrigger');
        if (newTriggerInput) {
            newTriggerInput.addEventListener('input', () => this.handleTriggerInputForSuggestions());
            newTriggerInput.addEventListener('input', () => this.scheduleDraftSave());
            newTriggerInput.addEventListener('keydown', (e) => this.handleSuggestionKeyDown(e));
            newTriggerInput.addEventListener('blur', () => {
                setTimeout(() => this.hideSuggestions(), 150);
            });
        }

        const newGroupInput = document.getElementById('newGroup');
        if (newGroupInput) {
            newGroupInput.addEventListener('input', () => this.scheduleDraftSave());
            // O <datalist> não abre no popup de extensão: lista própria de grupos.
            PromptoShared.sugestoesDeGrupo(newGroupInput, () => this.getUniqueGroups());
        }
    }

    handleTriggerInputForSuggestions() {
        clearTimeout(this.suggestionTimeout);
        this.suggestionTimeout = setTimeout(() => {
            const input = document.getElementById('newTrigger');
            if (!input) return;
            const cursorPosition = input.selectionStart;
            const textBeforeCursor = input.value.substring(0, cursorPosition);

            this.filterAndShowSuggestions(textBeforeCursor, cursorPosition, input);
        }, 200);
    }

    handleSuggestionKeyDown(e) {
        const suggestionBox = document.getElementById('suggestionBox');
        if (!suggestionBox || suggestionBox.style.display === 'none' || !suggestionBox.children.length) return;

        const items = Array.from(suggestionBox.children);

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            this.suggestionIndex = (this.suggestionIndex + 1) % items.length;
            this.updateSuggestionSelection(items);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            this.suggestionIndex = (this.suggestionIndex - 1 + items.length) % items.length;
            this.updateSuggestionSelection(items);
        } else if (e.key === 'Enter' || e.key === 'Tab') {
            if (this.suggestionIndex >= 0) {
                e.preventDefault();
                items[this.suggestionIndex].click();
            }
        } else if (e.key === 'Escape') {
            e.preventDefault();
            this.hideSuggestions();
        }
    }

    updateSuggestionSelection(items) {
        items.forEach((item, index) => {
            if (index === this.suggestionIndex) {
                item.classList.add('selected');
                item.scrollIntoView({ block: 'nearest' });
            } else {
                item.classList.remove('selected');
            }
        });
    }

    filterAndShowSuggestions(text, cursorPosition, inputElement) {
        const searchText = text.substring(Math.max(0, cursorPosition - 30), cursorPosition).toLowerCase();
        let relevantSuggestions = [];

        if (inputElement.id === 'newTrigger') {
            relevantSuggestions = [];
        } else {
            if (searchText.endsWith('{{')) {
                relevantSuggestions = this.suggestionData.filter(s => s.text.startsWith('{{'));
            }
            else if (searchText.match(/{{([a-zA-Z0-9_]*)$/)) {
                const partialVar = searchText.match(/{{([a-zA-Z0-9_]*)$/)[1].toLowerCase();
                relevantSuggestions = this.suggestionData.filter(s =>
                    s.text.toLowerCase().includes(partialVar) && s.text.startsWith('{{')
                );
            }
        }

        this.renderSuggestions(relevantSuggestions, inputElement);
    }

    renderSuggestions(suggestions, inputElement) {
        let suggestionBox = document.getElementById('suggestionBox');

        // Cria o suggestion box se não existir
        if (!suggestionBox) {
            suggestionBox = document.createElement('div');
            suggestionBox.id = 'suggestionBox';
            suggestionBox.style.cssText = `
                display: none;
                position: absolute;
                background: white;
                border: 1px solid #ccc;
                border-radius: 4px;
                max-height: 200px;
                overflow-y: auto;
                z-index: 10000;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            `;

            // Adiciona estilos para os itens
            const style = document.createElement('style');
            style.textContent = `
                .suggestion-item {
                    padding: 8px 12px;
                    border-bottom: 1px solid #eee;
                    cursor: pointer;
                    font-size: 12px;
                }
                .suggestion-item:hover, .suggestion-item.selected {
                    background-color: #f0f0f0;
                }
                .suggestion-item code {
                    background: #f5f5f5;
                    padding: 2px 4px;
                    border-radius: 3px;
                    font-family: monospace;
                }
                .suggestion-item small {
                    color: #666;
                    margin-left: 8px;
                }
            `;
            document.head.appendChild(style);
            document.body.appendChild(suggestionBox);
        }

        suggestionBox.innerHTML = '';
        this.suggestionIndex = -1;

        if (suggestions.length === 0) {
            this.hideSuggestions();
            return;
        }

        suggestions.forEach((sug, index) => {
            const item = document.createElement('div');
            item.className = 'suggestion-item';
            item.innerHTML = `<code>${sug.text}</code> <small>${sug.description}</small>`;
            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                this.applySuggestion(sug.text, inputElement);
            });
            suggestionBox.appendChild(item);
        });

        const inputRect = inputElement.getBoundingClientRect();

        suggestionBox.style.display = 'block';
        suggestionBox.style.position = 'fixed';
        suggestionBox.style.top = `${inputRect.bottom + 5}px`;
        suggestionBox.style.left = `${inputRect.left}px`;
        suggestionBox.style.width = `${inputRect.width}px`;
    }

    hideSuggestions() {
        const suggestionBox = document.getElementById('suggestionBox');
        if (suggestionBox) {
            suggestionBox.style.display = 'none';
            this.suggestionIndex = -1;
        }
    }

    applySuggestion(suggestionText, inputElement) {
        if (!inputElement) return;
        const start = inputElement.selectionStart;
        const end = inputElement.selectionEnd;
        const currentValue = inputElement.value;

        const textBeforeCursor = currentValue.substring(0, start);
        const match = textBeforeCursor.match(/({{([a-zA-Z0-9_]*)$)/);

        let newTextBeforeCursor = textBeforeCursor;
        if (match && match[0]) {
            newTextBeforeCursor = textBeforeCursor.substring(0, textBeforeCursor.length - match[0].length);
        }

        inputElement.value = newTextBeforeCursor + suggestionText + currentValue.substring(end);

        inputElement.selectionStart = inputElement.selectionEnd = newTextBeforeCursor.length + suggestionText.length;

        this.hideSuggestions();
        inputElement.focus();
    }

    updateUI() {
        const versionLabel = document.getElementById('versionLabel');
        if (versionLabel) {
            try {
                versionLabel.textContent = `v${chrome.runtime.getManifest().version}`;
            } catch (e) {
                versionLabel.textContent = '';
            }
        }

        // O rótulo do limite é derivado da constante compartilhada, nunca de um
        // número digitado no HTML — é assim que os dois deixam de divergir.
        if (window.PromptoShared && typeof window.PromptoShared.charLimitLabel === 'function') {
            const charLimit = document.getElementById('charLimit');
            if (charLimit) charLimit.textContent = window.PromptoShared.charLimitLabel();
        }

        const toggleSwitch = document.getElementById('toggleSwitch');
        if (toggleSwitch) {
            toggleSwitch.classList.toggle('active', this.isEnabled);
        }

        const formattingToggle = document.getElementById('formattingToggle');
        if (formattingToggle) {
            formattingToggle.classList.toggle('active', this.formattingEnabled);
        }

        // Gamification Real
        this.renderGamification();
        this.renderInsights();
        this.renderActivityChart();

        const snippetCount = document.getElementById('snippetCount');
        if (snippetCount) {
            this.animateNumber(snippetCount, Object.keys(this.snippets).length);
        }

        const expansionCount = document.getElementById('expansionCount');
        if (expansionCount) {
            this.animateNumber(expansionCount, this.expansionCount || 0, true);
        }

        this.populateGroupFilter();
        this.renderDQEsList();

        // Re-apply placeholders to editor if necessary
        if (this.quillEditor && this.quillEditor.root) {
            const placeholder = this.t('placeholder_editor');
            this.quillEditor.root.dataset.placeholder = placeholder;
        }

        const triggerInput = document.getElementById('newTrigger');
        if (this.quillEditor && (!triggerInput || !triggerInput.value)) {
            this.quillEditor.setContents([]);
        }
    }

    populateGroupFilter() {
        const groupFilter = document.getElementById('groupFilter');
        const exportGroupFilter = document.getElementById('exportGroupFilter');
        if (!groupFilter && !exportGroupFilter) return;

        const groups = this.getUniqueGroups();

        if (groupFilter) {
            const currentSelectedGroup = groupFilter.value;
            groupFilter.innerHTML = `<option value="all">${this.t('all_groups')}</option>`;
            groups.forEach(group => {
                const option = document.createElement('option');
                option.value = group;
                option.textContent = group;
                groupFilter.appendChild(option);
            });
            groupFilter.value = currentSelectedGroup;
        }

        if (exportGroupFilter) {
            const currentSelectedExportGroup = exportGroupFilter.value;
            exportGroupFilter.innerHTML = `<option value="all">${this.t('all_groups')}</option>`;
            groups.forEach(group => {
                const option = document.createElement('option');
                option.value = group;
                option.textContent = group;
                exportGroupFilter.appendChild(option);
            });
            exportGroupFilter.value = currentSelectedExportGroup;
        }

        const existingGroupsDatalist = document.getElementById('existingGroups');
        if (existingGroupsDatalist) {
            existingGroupsDatalist.innerHTML = '';
            groups.forEach(group => {
                const option = document.createElement('option');
                option.value = group;
                existingGroupsDatalist.appendChild(option);
            });
        }
    }

    async togglePin(trigger) {
        if (!this.snippets[trigger]) return;
        this.snippets[trigger].pinned = !this.snippets[trigger].pinned;
        await this.saveData();
        this.updateUI();

        const msg = this.snippets[trigger].pinned ? this.t('btn_pin') : this.t('btn_unpin');
        this.showAlert(msg, 'info');
    }

    getUniqueGroups() {
        const groups = new Set();
        for (const trigger in this.snippets) {
            if (this.snippets.hasOwnProperty(trigger) && this.snippets[trigger].group) {
                groups.add(this.snippets[trigger].group);
            }
        }
        return Array.from(groups).sort((a, b) => a.localeCompare(b));
    }

    async renameGroup() {
        const currentGroup = this.currentFilterGroup;
        if (currentGroup === 'all') {
            this.showAlert(this.t('msg_rename_all_error') || 'Não é possível renomear todos os grupos de uma vez.', 'warning');
            return;
        }

        const newName = prompt(this.t('msg_new_group_name') || 'Digite o novo nome para o grupo:', currentGroup);
        if (!newName || newName.trim() === '' || newName === currentGroup) return;

        const trimmedName = newName.trim();
        let updatedCount = 0;

        for (const trigger in this.snippets) {
            if (this.snippets[trigger].group === currentGroup) {
                this.snippets[trigger].group = trimmedName;
                updatedCount++;
            }
        }

        if (updatedCount > 0) {
            this.currentFilterGroup = trimmedName;
            await this.saveData();
            this.updateUI();
            await this.notifyContentScripts({ action: 'reloadSnippets' });
            this.showAlert(this.t('msg_group_renamed') || 'Grupo renomeado com sucesso!', 'success');
        }
    }

    renderDQEsList() {
        const listContainer = document.getElementById('snippetsList');
        if (!listContainer) return;

        listContainer.innerHTML = '';

        // Ordenação Dinâmica: Pinned primeiro, depois uso (usage), depois alfabético
        const sortedSnippets = Object.entries(this.snippets).sort((a, b) => {
            const dataA = a[1];
            const dataB = b[1];

            // 1. Pinned
            if (dataA.pinned && !dataB.pinned) return -1;
            if (!dataA.pinned && dataB.pinned) return 1;

            // 2. Uso (Usage) - Opcional, mas melhora a experiência
            if ((dataB.usage || 0) !== (dataA.usage || 0)) {
                return (dataB.usage || 0) - (dataA.usage || 0);
            }

            // 3. Alfabético
            return a[0].localeCompare(b[0]);
        });

        const filteredDQEs = sortedSnippets.filter(([trigger, dqeData]) => {
            if (this.currentFilterGroup !== 'all' && dqeData.group !== this.currentFilterGroup) return false;
            if (this.currentSearchTerm) {
                const term = this.currentSearchTerm;
                return trigger.toLowerCase().includes(term) ||
                    (dqeData.group || '').toLowerCase().includes(term) ||
                    (dqeData.expansion || '').toLowerCase().includes(term);
            }
            return true;
        });

        if (filteredDQEs.length === 0) {
            listContainer.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 20px; font-size: 12px;">${this.t('msg_empty_list') || 'Nenhum Prompto encontrado.'}</div>`;
            return;
        }

        // Build all items in a DocumentFragment for a single DOM append (no per-item reflow).
        const fragment = document.createDocumentFragment();
        // Cap animation stagger so a large list doesn't animate for seconds.
        const MAX_STAGGER_ITEMS = 20;
        const maxUsage = Math.max(1, ...Object.values(this.snippets).map((s) => s.usage || 0));

        filteredDQEs.forEach(([trigger, dqeData], index) => {
            const item = document.createElement('div');
            item.className = 'snippet-item';
            if (dqeData.pinned) item.classList.add('pinned');
            item.setAttribute('data-trigger', trigger);

            // Animation stagger (capped)
            item.style.animationDelay = `${Math.min(index, MAX_STAGGER_ITEMS) * 30}ms`;

            // Coluna 1: Pin + Trigger + Group
            const triggerCol = document.createElement('div');
            triggerCol.style.display = 'flex';
            triggerCol.style.alignItems = 'center';
            triggerCol.style.gap = '10px';

            const pinBtn = document.createElement('div');
            pinBtn.style.cursor = 'pointer';
            pinBtn.style.fontSize = '14px';
            pinBtn.style.opacity = dqeData.pinned ? '1' : '0.2';
            pinBtn.style.transition = 'opacity 0.2s, transform 0.2s';
            pinBtn.innerHTML = '📌';
            pinBtn.title = dqeData.pinned ? this.t('btn_unpin') : this.t('btn_pin');
            pinBtn.setAttribute('data-action', 'pin');
            pinBtn.setAttribute('data-trigger', trigger);
            if (dqeData.pinned) {
                pinBtn.style.filter = 'drop-shadow(0 0 5px var(--primary-glow))';
            }

            const textCol = document.createElement('div');
            textCol.style.display = 'flex';
            textCol.style.flexDirection = 'column';

            const triggerSpan = document.createElement('span');
            triggerSpan.className = 'snippet-trigger';
            triggerSpan.textContent = trigger;

            const groupSpan = document.createElement('span');
            groupSpan.style.fontSize = '10px';
            groupSpan.style.color = 'var(--text-muted)';
            groupSpan.textContent = dqeData.group || 'Geral';

            textCol.appendChild(triggerSpan);
            textCol.appendChild(groupSpan);

            triggerCol.appendChild(pinBtn);
            triggerCol.appendChild(textCol);

            // Coluna 2: Preview
            const previewCol = document.createElement('div');
            previewCol.className = 'snippet-preview';

            let previewText = dqeData.expansion;
            if (dqeData.type === 'html') {
                previewText = this.stripHtmlAndNormalizeNewlinesForPreview(previewText);
            }
            // Smart replacements for preview
            if (previewText === 'FUNÇÃO_DATA') previewText = '📅 Data atual';
            if (previewText.includes('{{assuntoEmail}}')) previewText = '✉️ Assunto do E-mail...';

            previewCol.textContent = previewText;

            // Coluna 3: Actions — use data-* attributes for delegated listener
            const actionsCol = document.createElement('div');
            actionsCol.style.display = 'flex';
            actionsCol.style.gap = '8px';

            const createBtn = (icon, title, actionType, triggerVal) => {
                const btn = document.createElement('button');
                btn.className = 'action-btn';
                btn.innerHTML = icon;
                btn.title = title;
                btn.setAttribute('data-action', actionType);
                btn.setAttribute('data-trigger', triggerVal);
                btn.style.border = 'none';
                btn.style.background = 'transparent';
                btn.style.cursor = 'pointer';
                btn.style.fontSize = '14px';
                btn.style.padding = '4px';
                btn.style.color = 'var(--text-muted)';
                return btn;
            };

            actionsCol.appendChild(createBtn('✨', this.t('btn_ai'), 'ai', trigger));
            actionsCol.appendChild(createBtn('✏️', this.t('btn_edit'), 'edit', trigger));
            actionsCol.appendChild(createBtn('🗑️', this.t('btn_remove'), 'delete', trigger));

            item.appendChild(triggerCol);
            item.appendChild(previewCol);

            const meter = document.createElement('div');
            meter.className = 'usage-meter';
            meter.title = `${dqeData.usage || 0} usos`;
            meter.innerHTML = `<span class="track"><i style="width:${((dqeData.usage || 0) / maxUsage) * 100}%"></i></span><span>${dqeData.usage || 0}×</span>`;
            item.appendChild(meter);

            item.appendChild(actionsCol);

            fragment.appendChild(item);
        });

        listContainer.appendChild(fragment);

        // ONE delegated listener on the list container for all actions (replaces per-item handlers).
        // Uses event delegation via data-action + data-trigger attributes.
        if (!listContainer._delegatedListener) {
            listContainer._delegatedListener = true;

            // Hover color for action buttons (delegated)
            listContainer.addEventListener('mouseover', (e) => {
                const btn = e.target.closest('[data-action]');
                if (btn) btn.style.color = 'var(--primary)';
            });
            listContainer.addEventListener('mouseout', (e) => {
                const btn = e.target.closest('[data-action]');
                if (btn) btn.style.color = 'var(--text-muted)';
            });

            listContainer.addEventListener('click', (e) => {
                // Pin button
                const pinBtn = e.target.closest('[data-action="pin"]');
                if (pinBtn) {
                    e.stopPropagation();
                    this.togglePin(pinBtn.getAttribute('data-trigger'));
                    return;
                }
                // AI button
                const aiBtn = e.target.closest('[data-action="ai"]');
                if (aiBtn) {
                    e.stopPropagation();
                    this.improveWithAI(aiBtn.getAttribute('data-trigger'));
                    return;
                }
                // Edit button
                const editBtn = e.target.closest('[data-action="edit"]');
                if (editBtn) {
                    e.stopPropagation();
                    this.editDQE(editBtn.getAttribute('data-trigger'));
                    return;
                }
                // Delete button
                const deleteBtn = e.target.closest('[data-action="delete"]');
                if (deleteBtn) {
                    e.stopPropagation();
                    this.deleteDQE(deleteBtn.getAttribute('data-trigger'));
                    return;
                }
                // Click on the item row itself → edit
                const item = e.target.closest('.snippet-item');
                if (item && !e.target.closest('.action-btn')) {
                    const triggerAttr = item.getAttribute('data-trigger');
                    if (triggerAttr) this.editDQE(triggerAttr);
                }
            });
        }
    }

    async editDQE(trigger) {
        await this.loadQuillOnce();

        const triggerInput = document.getElementById('newTrigger');
        const newGroupInput = document.getElementById('newGroup');

        if (!triggerInput || !newGroupInput || !this.snippets[trigger]) {
            this.showAlert(this.t('msg_error'), 'error');
            return;
        }

        const dqeData = this.snippets[trigger];
        triggerInput.value = trigger;
        newGroupInput.value = dqeData.group || '';

        if (this.quillEditor) {
            this.quillEditor.setContents([]);
            this.quillEditor.clipboard.dangerouslyPasteHTML(0, dqeData.expansion);
            this.quillEditor.setSelection(this.quillEditor.getLength(), 0);
        }

        triggerInput.focus();
        this.showAlert(`${this.t('msg_edit_prompt')} "${trigger}"`, 'info');
        this.openComposer();
    }

    stripHtmlAndNormalizeNewlinesForPreview(html) {
        if (!this._domParser) this._domParser = new DOMParser();
        const doc = this._domParser.parseFromString(html, 'text/html');
        let text = doc.body.textContent || "";
        return text.replace(/\s+/g, ' ').trim();
    }

    async saveDQE() {
        await this.loadQuillOnce();

        const saveBtn = document.getElementById('addSnippetBtn');

        try {
            // ✨ LOADING STATE
            if (saveBtn) {
                saveBtn.classList.add('loading');
                saveBtn.disabled = true;
            }

            const triggerInput = document.getElementById('newTrigger');
            const newGroupInput = document.getElementById('newGroup');

            if (!triggerInput || !newGroupInput || !this.quillEditor) {
                this.showAlert(this.t('msg_error'), 'error');
                if (saveBtn) {
                    saveBtn.classList.remove('loading');
                    saveBtn.disabled = false;
                    this.shakeElement(saveBtn);
                }
                return;
            }

            // Obtém e limpa o conteúdo HTML
            const rawContent = this.quillEditor.root.innerHTML.trim();
            const expansionContent = this.cleanQuillHTML(rawContent);

            // 📊 Validação de Limite de Caracteres (Fiscal de Letrinhas)
            const textLength = this.quillEditor.getText().trim().length;
            if (textLength > 50000) {
                this.showAlert(this.t('msg_long_content') || 'Conteúdo muito longo! Reduza para menos de 50.000 caracteres.', 'error');
                if (saveBtn) {
                    saveBtn.classList.remove('loading');
                    saveBtn.disabled = false;
                    this.shakeElement(document.getElementById('editor-container'));
                }
                return;
            }

            const trigger = triggerInput.value.trim();
            const group = newGroupInput.value.trim();

            if (!trigger || !expansionContent) {
                this.showAlert(this.t('msg_fill_fields'), 'warning');
                if (saveBtn) {
                    saveBtn.classList.remove('loading');
                    saveBtn.disabled = false;
                    this.shakeElement(triggerInput);
                }
                return;
            }

            if (!trigger.startsWith('/')) {
                this.showAlert(this.t('msg_slash_start'), 'warning');
                if (saveBtn) {
                    saveBtn.classList.remove('loading');
                    saveBtn.disabled = false;
                    this.shakeElement(triggerInput);
                }
                return;
            }

            if (trigger.length > 20) {
                this.showAlert(this.t('msg_trigger_too_long') || 'Atalho muito longo. Máximo de 20 caracteres.', 'warning');
                if (saveBtn) {
                    saveBtn.classList.remove('loading');
                    saveBtn.disabled = false;
                    this.shakeElement(triggerInput);
                }
                return;
            }

            // Verifica o tamanho do conteúdo
            if (expansionContent.length > 50000) {
                this.showAlert(this.t('msg_long_content'), 'warning');
                if (saveBtn) {
                    saveBtn.classList.remove('loading');
                    saveBtn.disabled = false;
                }
                return;
            }

            const isExistingDQE = this.snippets[trigger] !== undefined;
            const message = isExistingDQE ?
                this.t('msg_saved') :
                this.t('msg_saved');

            this.snippets[trigger] = {
                expansion: expansionContent,
                group: group || this.t('cat_general') || 'Geral',
                type: 'html',
                usage: isExistingDQE ? (this.snippets[trigger].usage || 0) : 0,
                pinned: isExistingDQE ? (this.snippets[trigger].pinned || false) : false
            };

            // Simula delay para mostrar loading (remover em produção se quiser)
            await new Promise(resolve => setTimeout(resolve, 400));

            // Limpa os campos
            triggerInput.value = '';
            newGroupInput.value = '';
            if (this.quillEditor) {
                this.quillEditor.setContents([]);
            }

            // Salvou de verdade: o rascunho não é mais necessário
            await this.clearDraft();

            await this.saveData();
            this.updateUI();
            await this.notifyContentScripts({ action: 'reloadSnippets' });

            // ✨ SUCCESS STATE
            if (saveBtn) {
                saveBtn.classList.remove('loading');
                saveBtn.classList.add('success');
                saveBtn.disabled = false;

                setTimeout(() => {
                    saveBtn.classList.remove('success');
                }, 600);
            }

            this.showAlert(message, 'success');
            this.closeComposer();

        } catch (error) {
            console.error('saveDQE: Erro ao salvar dados do Prompto:', error);
            this.showAlert(this.t('msg_error'), 'error');

            if (saveBtn) {
                saveBtn.classList.remove('loading');
                saveBtn.disabled = false;
                this.shakeElement(saveBtn);
            }
        }
    }

    // ✨ Utility: Shake animation on error
    shakeElement(element) {
        if (!element) return;
        element.classList.add('shake');
        setTimeout(() => {
            element.classList.remove('shake');
        }, 400);
    }

    // 📊 Utility: Update character counter
    updateCharCounter() {
        if (!this.quillEditor) return;

        const text = this.quillEditor.getText();
        const charCount = text.trim().length;
        const maxChars = (window.PromptoShared && window.PromptoShared.MAX_CHARS) || 50000;

        const charCountElement = document.getElementById('charCount');
        const charProgressFill = document.getElementById('charProgressFill');

        if (charCountElement) {
            charCountElement.textContent = charCount.toLocaleString();

            // Atualiza classes de warning
            charCountElement.classList.remove('warning', 'danger');
            if (charCount > maxChars * 0.9) {
                charCountElement.classList.add('danger');
            } else if (charCount > maxChars * 0.7) {
                charCountElement.classList.add('warning');
            }
        }

        if (charProgressFill) {
            const percentage = Math.min((charCount / maxChars) * 100, 100);
            charProgressFill.style.width = percentage + '%';

            // Atualiza classes de warning na barra
            charProgressFill.classList.remove('warning', 'danger');
            if (charCount > maxChars * 0.9) {
                charProgressFill.classList.add('danger');
            } else if (charCount > maxChars * 0.7) {
                charProgressFill.classList.add('warning');
            }
        }
    }

    // ✨ Utility: Animate number count-up
    animateNumber(element, targetValue, useLocale = false) {
        if (!element) return;

        const currentValue = parseInt(element.textContent.replace(/[^\d]/g, '')) || 0;

        // Se o valor não mudou, não anima
        if (currentValue === targetValue) return;

        const duration = 800; // ms
        const startTime = performance.now();
        const difference = targetValue - currentValue;

        const updateNumber = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Easing function (ease-out)
            const easeOut = 1 - Math.pow(1 - progress, 3);
            const currentNum = Math.floor(currentValue + (difference * easeOut));

            element.textContent = useLocale ? currentNum.toLocaleString() : currentNum;

            if (progress < 1) {
                requestAnimationFrame(updateNumber);
            } else {
                // Garante valor final exato
                element.textContent = useLocale ? targetValue.toLocaleString() : targetValue;
            }
        };

        requestAnimationFrame(updateNumber);
    }

    async deleteDQE(trigger) {
        try {
            const confirmMsg = this.t('msg_confirm_delete') || 'Tem certeza que deseja remover o Prompto';
            if (!confirm(`${confirmMsg} "${trigger}"?`)) {
                return;
            }

            delete this.snippets[trigger];
            await this.saveData();
            this.updateUI();
            await this.notifyContentScripts({ action: 'reloadSnippets' });

            this.showAlert(this.t('msg_deleted'), 'success');

        } catch (error) {
            console.error('deleteDQE: Erro ao deletar Prompto:', error);
            this.showAlert(this.t('msg_error'), 'error');
        }
    }

    async handleFileImport(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const content = e.target.result;
                await this.processImportData(content);
                event.target.value = ''; // Reset input
            } catch (error) {
                const errorMsg = this.t('msg_file_import_error') || 'Erro ao processar arquivo:';
                this.showAlert(`${errorMsg} ${error.message}`, 'error');
            }
        };
        reader.readAsText(file);
    }

    async importDQEs() {
        const importTextarea = document.getElementById('importSnippetsTextarea');
        if (!importTextarea) return;

        const jsonString = importTextarea.value.trim();
        if (!jsonString) {
            this.showAlert('Cole o JSON para importar.', 'warning');
            return;
        }

        await this.processImportData(jsonString);
        importTextarea.value = '';
        importTextarea.style.display = 'none';
        const btn = document.getElementById('confirmManualImportBtn');
        if (btn) btn.style.display = 'none';
    }

    async processImportData(jsonString) {
        try {
            const importedRawData = JSON.parse(jsonString);

            if (typeof importedRawData !== 'object' || importedRawData === null || Array.isArray(importedRawData)) {
                throw new Error('O conteúdo deve ser um objeto JSON válido.');
            }

            let importedCount = 0;
            let updatedCount = 0;
            const adapted = this.decompressAndAdaptSnippets(importedRawData);

            for (const trigger in adapted) {
                if (adapted.hasOwnProperty(trigger)) {
                    const data = adapted[trigger];
                    // Arquivo importado pode vir de terceiros: limpa HTML perigoso
                    if (data && typeof data.expansion === 'string' && window.PromptoShared) {
                        data.expansion = PromptoShared.sanitizeHTML(data.expansion);
                    }
                    if (this.snippets[trigger]) updatedCount++;
                    else importedCount++;
                    this.snippets[trigger] = data;
                }
            }

            await this.saveData();
            this.updateUI();
            await this.notifyContentScripts({ action: 'reloadSnippets' });

            const successMsg = this.t('msg_import_success')
                .replace('{{i}}', importedCount)
                .replace('{{u}}', updatedCount);
            this.showAlert(successMsg, 'success');

        } catch (error) {
            console.error('processImportData error:', error);
            this.showAlert(this.t('msg_import_error'), 'error');
        }
    }

    exportDQEs() {
        this.openExportWizard();
    }

    async saveData() {
        try {
            const compressed = this.compressSnippetData(this.snippets);
            await chrome.storage.local.set({
                snippets: compressed,
                isEnabled: this.isEnabled,
                expansionCount: this.expansionCount,
                formattingEnabled: this.formattingEnabled,
                geminiApiKey: this.geminiApiKey,
                geminiModel: this.geminiModel
            });
            if (chrome.runtime.lastError) {
                throw new Error(chrome.runtime.lastError.message);
            }

            // Gemini status indicator
            const st = document.getElementById('geminiStatusText');
            if (st) { st.textContent = this.geminiApiKey ? 'Conectado' : 'Sem chave'; st.style.color = this.geminiApiKey ? 'var(--p-success)' : 'var(--p-muted)'; }
        } catch (error) {
            console.error('saveData error:', error);
            this.showAlert('Erro crítico: ' + error.message, 'error');
        }
    }

    async notifyContentScripts(message) {
        try {
            const tabs = await chrome.tabs.query({});
            tabs.forEach(tab => {
                if (tab.id && !(tab.url || '').startsWith('chrome')) {
                    chrome.tabs.sendMessage(tab.id, message).catch(() => { });
                }
            });
        } catch (error) { }
    }

    renderGamification() {
        const thresholds = [
            0, 3000, 9000, 18000, 54000, 144000, 432000, 1296000, 3024000, 12960000
        ];
        const totalPoints = this.charsSaved || 0;

        let level = 1;
        for (let i = thresholds.length - 1; i >= 0; i--) {
            if (totalPoints >= thresholds[i]) {
                level = i + 1;
                break;
            }
        }

        const currentThreshold = thresholds[level - 1];
        const nextThreshold = thresholds[level] || thresholds[thresholds.length - 1] * 1.5;
        const ptsInCurrentLevel = totalPoints - currentThreshold;
        const ptsRequiredForNext = nextThreshold - currentThreshold;
        const progressPercent = Math.min(100, (ptsInCurrentLevel / ptsRequiredForNext) * 100);

        this.checkLevelUp(level);

        // Update Level Badge
        const levelBadge = document.getElementById('userLevelBadge');
        const levelNames = this.t('levels') || [];
        const name = levelNames[Math.min(level - 1, levelNames.length - 1)] || 'PRO';
        const messages = this.t('level_up_messages') || [];
        const message = messages[level - 1] || this.t('msg_level_up_default') || "Parabéns por subir de nível!";

        // Salva info para o clique manual
        this.currentLevelInfo = { level, name, message };

        if (levelBadge) {
            levelBadge.textContent = `${name} • Lvl ${level}`;
        }

        // Update Level Ring + Compact Format
        this._lvl = { level, name, totalPoints, nextThreshold, progressPercent };
        PromptoCharts.ring(document.getElementById('levelRing'), progressPercent);
        const compact = new Intl.NumberFormat(this.currentLang, { notation: 'compact', maximumFractionDigits: 2 });
        const setText = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
        setText('levelPct', `${Math.round(progressPercent)}%`);
        setText('levelProgressText', `${compact.format(totalPoints)} / ${compact.format(nextThreshold)} chars`);
        const levelBarFill = document.getElementById('levelBarFill');
        if (levelBarFill) levelBarFill.style.width = progressPercent + '%';

        // Atualiza Texto do Próximo Objetivo
        const nextGoalText = document.getElementById('nextGoalText');
        if (nextGoalText) {
            const nextLevel = level + 1;
            // Se já estiver no nível máximo (10), mostra mensagem especial
            if (level >= 10) {
                nextGoalText.innerHTML = this.t('next_goal_completed');
            } else {
                nextGoalText.innerHTML = `${this.t('next_goal')}: Nível ${nextLevel}`;
            }
        }

        const timeSavedMsg = document.getElementById('timeSavedMsg');
        if (timeSavedMsg) {
            const hoursValue = (totalPoints / 12000); // 12k chars = ~1 hora
            let timeString = "";

            if (hoursValue < 1) {
                const minutes = Math.round(hoursValue * 60);
                timeString = `${minutes} ${this.t('unit_minutes') || 'minutos'}`;
            } else {
                timeString = `${hoursValue.toFixed(1)} ${this.t('unit_hours') || 'horas'}`;
            }

            const prefix = this.t('time_saved_prefix') || '✨ Você já economizou';
            const suffix = this.t('time_saved_suffix') || 'de vida!';

            timeSavedMsg.innerHTML = `${prefix} <strong>${timeString}</strong> ${suffix}`;
        }

        // ✨ LEGENDARY MODE ACTIVATION (Level 10)
        this.activateLegendaryMode(level);
    }

    activateLegendaryMode(level) {
        if (level >= 10) {
            if (!document.body.classList.contains('legendary-mode')) {
                document.body.classList.add('legendary-mode');

                // Celebração única na primeira ativação
                chrome.storage.local.get(['legendaryModeActivated'], (data) => {
                    if (!data.legendaryModeActivated) {
                        setTimeout(() => {
                            this.showLegendaryModeWelcome();
                        }, 500);
                        chrome.storage.local.set({ legendaryModeActivated: true });
                    }
        });

        // Composer & Settings sheets
        document.getElementById('editorFocusBtn')?.addEventListener('click', () => {
            const input = document.getElementById('newTrigger');
            if (input) {
                input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                input.focus();
            }
        });
        document.getElementById('closeComposerBtn')?.addEventListener('click', () => {});
        document.getElementById('settingsBtn')?.addEventListener('click', () => this.openSettings());
        document.getElementById('quickExportBtn')?.addEventListener('click', () => this.exportDQEs());
        document.getElementById('closeSettingsBtn')?.addEventListener('click', () => this.closeSettings());
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { this.closeComposer(); this.closeSettings(); } });

        document.getElementById('rangeSwitch')?.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-range]'); if (!b) return;
            this.chartRange = +b.dataset.range;
            document.querySelectorAll('#rangeSwitch button').forEach((x) => x.classList.toggle('active', x === b));
            this.renderInsights();
        });
    }
        } else {
            document.body.classList.remove('legendary-mode');
        }
    }

    showLegendaryModeWelcome() {
        const modal = document.createElement('div');
        modal.className = 'smart-vars-modal';
        modal.style.animation = 'fadeIn 0.4s ease';

        modal.innerHTML = `
            <div class="smart-vars-panel" style="max-width: 450px; text-align: center; background: linear-gradient(135deg, oklch(20% 0.05 85 / 0.9), var(--surface)); border: 2px solid oklch(80% 0.22 85); box-shadow: 0 0 60px oklch(80% 0.22 85 / 0.5);">
                <div style="padding: 50px 30px;">
                    <div style="margin-bottom: 20px; filter: drop-shadow(0 0 20px oklch(80% 0.22 85));">
                        ${this.getLevelVisual(10)}
                    </div>
                    <h2 style="font-size: 32px; font-weight: 700; color: oklch(80% 0.22 85); margin-bottom: 10px; text-shadow: 0 0 20px oklch(80% 0.22 85 / 0.5); font-family: 'Outfit', sans-serif;">
                        LEGENDARY MODE
                    </h2>
                    <p style="font-size: 14px; color: var(--text-muted); margin-bottom: 30px; line-height: 1.6;">
                        Você atingiu o <strong style="color: oklch(80% 0.22 85);">Nível 10</strong>!<br>
                        Bem-vindo ao status de <strong>Lenda</strong> do Prompto. 🌟
                    </p>
                    <div style="background: rgba(0,0,0,0.3); padding: 20px; border-radius: 12px; margin-bottom: 25px;">
                        <p style="font-size: 12px; color: var(--text); line-height: 1.7;">
                            ✨ Borda dourada animada ativada<br>
                            🎨 Visual premium exclusivo<br>
                            🏆 Status permanente de elite
                        </p>
                    </div>
                    <button onclick="this.closest('.smart-vars-modal').remove()"
                            style="background: linear-gradient(135deg, oklch(80% 0.22 85), oklch(75% 0.20 60));
                                   color: black; border: none; padding: 14px 40px; border-radius: 10px;
                                   font-weight: 700; font-size: 14px; cursor: pointer;
                                   box-shadow: 0 0 30px oklch(80% 0.22 85 / 0.6);
                                   font-family: 'Outfit', sans-serif;
                                   transition: 0.3s ease; transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;">
                        INCRÍVEL! 🚀
                    </button>
                </div>
            </div>
        `;

        this.mount(modal);

        // Auto-remove após 12 segundos
        setTimeout(() => {
            if (modal.parentElement) {
                modal.style.animation = 'fadeOut 0.3s ease';
                setTimeout(() => modal.remove(), 300);
            }
        }, 12000);
    }

    formatTimeSaved(chars) {
        const minutes = chars / 200; // Média: 200 caracteres por minuto
        if (minutes < 1) return `${Math.round(minutes * 60)} ${this.t('unit_seconds') || 'segundos'}`;
        if (minutes < 60) return `${Math.floor(minutes)} ${this.t('unit_minutes') || 'minutos'}`;
        const hours = minutes / 60;
        if (hours < 24) return `${hours.toFixed(1)} ${this.t('unit_hours') || 'horas'}`;
        const days = hours / 24;
        if (days < 30) return `${days.toFixed(1)} ${this.t('unit_days') || 'dias'}`;
        return `${(days / 30).toFixed(1)} ${this.t('unit_months') || 'meses'}`;
    }

    async checkLevelUp(currentLevel) {
        try {
            const data = await chrome.storage.local.get(['lastLevelShown']);
            const lastLevel = data.lastLevelShown || 1;

            if (currentLevel > lastLevel) {
                const messages = this.t('level_up_messages') || [];
                const msg = messages[currentLevel - 1] || this.t('msg_level_up_default') || "Parabéns por subir de nível!";
                const levelNames = this.t('levels') || [];
                const name = levelNames[currentLevel - 1] || 'PRO';
                const title = this.t('msg_level_up_title') || '🚀 LEVEL UP';

                // Pequeno delay para a UI carregar primeiro
                setTimeout(() => {
                    this.showLevelUpCelebration(currentLevel, name, msg);
                }, 800);

                await chrome.storage.local.set({ lastLevelShown: currentLevel });
            }
        } catch (error) {
            console.error('Erro ao verificar Level Up:', error);
        }
    }

    showLevelUpCelebration(level, name, message) {
        const modal = document.createElement('div');
        modal.className = 'smart-vars-modal level-up-celebration';
        modal.style.cssText = 'display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.5s ease; z-index: 10001;';

        let accentColor;
        let glowColor;

        if (level === 1 || level === 2) {
            // Jade Green for Level 1 and 2
            accentColor = 'oklch(65% 0.15 150)';
            glowColor = 'oklch(65% 0.15 150 / 0.5)';
        } else if (level >= 9) {
            // Gold for Level 9 and 10
            accentColor = 'oklch(80% 0.22 85)';
            glowColor = 'oklch(80% 0.22 85 / 0.5)';
        } else {
            // Default primary color for other levels
            accentColor = 'var(--primary)';
            glowColor = 'var(--primary-glow)';
        }

        modal.innerHTML = `
            <div class="premium-level-card" style="
                position: relative;
                background: linear-gradient(135deg, oklch(25% 0.04 260 / 0.9), oklch(15% 0.03 260 / 0.95));
                backdrop-filter: blur(25px) saturate(180%);
                border: 1px solid oklch(100% 0 0 / 0.15);
                border-radius: 32px;
                width: 90%;
                max-width: 420px;
                padding: 48px 32px;
                text-align: center;
                box-shadow: 0 40px 100px -20px rgba(0,0,0,0.8), 0 0 40px ${glowColor};
                transform: scale(0.8) translateY(20px);
                transition: 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
                transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
            ">
                <!-- Top Light Beam -->
                <div style="position: absolute; top: -100px; left: 50%; transform: translateX(-50%); width: 200px; height: 200px; background: ${accentColor}; filter: blur(80px); opacity: 0.3; pointer-events: none;"></div>

                <!-- Level Badge Hub -->
                <div class="badge-container" style="position: relative; margin-bottom: 32px; display: inline-block;">
                    ${this.getLevelVisual(level)}
                </div>

                <h2 style="
                    font-family: 'Outfit', sans-serif;
                    font-size: 14px;
                    letter-spacing: 4px;
                    text-transform: uppercase;
                    color: ${accentColor};
                    margin-bottom: 12px;
                    font-weight: 800;
                    text-shadow: 0 0 15px ${glowColor};
                ">
                    ${this.t('msg_level_up_title') || '🚀 LEVEL UP'}
                </h2>

                <div style="
                    font-family: 'Outfit', sans-serif;
                    font-size: 32px;
                    font-weight: 900;
                    color: white;
                    margin-bottom: 5px;
                    background: linear-gradient(to bottom, #fff, #aaa);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                ">
                    ${name}
                </div>

                <div style="font-size: 11px; color: ${accentColor}; opacity: 0.8; margin-bottom: 25px; font-weight: 700; font-family: 'Outfit'; letter-spacing: 1px;">
                    ${level === 10 ? '👑 STATUS: LENDA' : `CONQUISTA DO NÍVEL ${level}`}
                </div>

                <p style="
                    font-size: 15px;
                    color: oklch(85% 0.02 260);
                    line-height: 1.7;
                    margin-bottom: 36px;
                    padding: 0 10px;
                ">
                    ${message}
                </p>

                <button id="levelUpCloseBtn" style="
                    width: 100%;
                    padding: 18px;
                    background: linear-gradient(135deg, ${accentColor}, oklch(60% 0.25 250));
                    border: none;
                    border-radius: 16px;
                    color: white;
                    font-weight: 800;
                    font-family: 'Outfit', sans-serif;
                    font-size: 16px;
                    cursor: pointer;
                    transition: 0.3s ease;
                    transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                    box-shadow: 0 10px 25px -5px ${glowColor};
                    position: relative;
                    overflow: hidden;
                ">
                    <span style="position: relative; z-index: 2;">${this.t('msg_copied').replace('!', '') || 'Pronto'}!</span>
                </button>

                <!-- Floating Particles (Decorative) -->
                <div style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; overflow: hidden;" id="confetti-container"></div>
            </div>

            <style>
                @keyframes float-prompto {
                    0%, 100% { transform: translateY(0) rotate(0deg); }
                    50% { transform: translateY(-15px) rotate(3deg); }
                }
                @keyframes bounce-prompto {
                    0%, 100% { transform: scale(1); }
                    50% { transform: scale(1.2); }
                }
                .confetti-p {
                    position: absolute;
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    animation: drift-prompto linear forwards;
                }
                .confetti-star {
                    position: absolute;
                    width: 10px;
                    height: 10px;
                    clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
                    animation: drift-prompto linear forwards;
                }
                @keyframes drift-prompto {
                    from { transform: translateY(-20px) rotate(0deg); opacity: 1; }
                    to { transform: translateY(450px) rotate(720deg); opacity: 0; }
                }
                .premium-level-card.show {
                    transform: scale(1) translateY(0);
                }
            </style>
        `;

        this.mount(modal);

        // Trigger animations
        setTimeout(() => {
            modal.style.opacity = '1';
            modal.querySelector('.premium-level-card').classList.add('show');
        }, 50);

        // Add confetti
        const container = modal.querySelector('#confetti-container');
        const particlesColors = level >= 9 ? ['#FFD700', '#FFF', '#C0C0C0'] : ['#20C997', '#007BFF', '#FFD700', '#FF4757', '#A55EEA'];

        for (let i = 0; i < 60; i++) {
            const p = document.createElement('div');
            const isStar = Math.random() > 0.7;
            p.className = isStar ? 'confetti-star' : 'confetti-p';
            p.style.left = Math.random() * 100 + '%';
            p.style.background = particlesColors[Math.floor(Math.random() * particlesColors.length)];
            p.style.animationDuration = (Math.random() * 2 + 2) + 's';
            p.style.animationDelay = (Math.random() * 1.5) + 's';
            const size = (Math.random() * 6 + 4) + 'px';
            p.style.width = size;
            p.style.height = size;
            container.appendChild(p);
        }

        modal.querySelector('#levelUpCloseBtn').addEventListener('click', () => {
            modal.style.opacity = '0';
            modal.querySelector('.premium-level-card').style.transform = 'scale(0.9) translateY(-20px)';
            setTimeout(() => modal.remove(), 500);
        });
    }

    getLevelVisual(level) {
        const accentColor = level >= 9 ? 'oklch(80% 0.22 85)' : 'var(--primary, #20C997)';

        // Desenhos divertidos em SVG para cada estágio (Agora .avif)
        const drawings = {
            1: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 1.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='🌱'">
                </div>`,
            2: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 2.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='🚀'">
                </div>`,
            3: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 3.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='⚡'">
                </div>`,
            4: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 4.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='🔥'">
                </div>`,
            5: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 5.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='🤖'">
                </div>`,
            6: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 6.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='⚙️'">
                </div>`,
            7: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 7.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='🛡️'">
                </div>`,
            8: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 8.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='✨'">
                </div>`,
            9: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 9.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='👑'">
                </div>`,
            10: `<div style="width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
                    <img src="${chrome.runtime.getURL('NivelDesenho/Nivel 10.avif')}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.parentElement.innerHTML='🏆'">
                </div>`
        };

        const emojiBackup = ['🌱', '🚀', '⚡', '🔥', '🤖', '⚙️', '🛡️', '⏳', '👁️', '👑'];
        const visual = drawings[level] || `<div style="font-size: 80px;">${emojiBackup[Math.min(level - 1, 9)]}</div>`;

        return `
            <div class="drawing-container" style="position: relative; animation: float-prompto 3s ease-in-out infinite;">
                ${visual}
                <div style="position: absolute; top: -10px; right: -10px; font-size: 24px; animation: bounce-prompto 2s ease-in-out infinite;">✨</div>
            </div>
        `;
    }

    startTour() {
        const tourData = this.t('tour') || {};
        const steps = [
            { title: tourData.title, desc: tourData.step1, icon: '👋' },
            { title: tourData.step2_title || 'Atalhos', desc: tourData.step2, icon: '⌨️' },
            { title: tourData.step3_title || 'Variáveis', desc: tourData.step3, icon: '✨' },
            { title: tourData.step4_title || 'Gamificação', desc: tourData.step4, icon: '🏆' }
        ];

        let currentStep = 0;

        const tourOverlay = document.createElement('div');
        tourOverlay.className = 'smart-vars-modal';
        tourOverlay.style.zIndex = '20000';

        const renderStep = (index) => {
            const step = steps[index];
            const isLast = index === steps.length - 1;

            tourOverlay.innerHTML = `
                <div class="smart-vars-panel" style="max-width: 350px; padding: 30px; text-align: center;">
                    <div style="font-size: 50px; margin-bottom: 20px;">${step.icon}</div>
                    <h2 style="font-size: 20px; color: var(--primary); margin-bottom: 15px;">${step.title}</h2>
                    <p style="font-size: 14px; color: var(--text); line-height: 1.6; margin-bottom: 30px;">
                        ${step.desc}
                    </p>

                    <div style="display: flex; gap: 10px; flex-direction: column;">
                        <button class="btn btn-primary" id="tourNextBtn" style="height: 48px;">
                            ${isLast ? (tourData.btn_finish || 'Começar') : (tourData.btn_next || 'Próximo')}
                        </button>
                        <div style="display: flex; justify-content: center; gap: 6px; margin-top: 15px;">
                            ${steps.map((_, i) => `
                                <div style="width: 8px; height: 8px; border-radius: 50%; background: ${i === index ? 'var(--primary)' : 'rgba(255,255,255,0.1)'};"></div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            `;

            tourOverlay.querySelector('#tourNextBtn').onclick = () => {
                if (isLast) {
                    this.finishTour(tourOverlay);
                } else {
                    currentStep++;
                    renderStep(currentStep);
                }
            };
        };

        this.mount(tourOverlay);
        renderStep(0);
    }

    async finishTour(overlay) {
        overlay.style.opacity = '0';
        overlay.style.transition = 'opacity 0.3s';
        setTimeout(() => overlay.remove(), 300);

        this.isTourDone = true;
        await chrome.storage.local.set({ isTourDone: true });

        this.showAlert('🎉 Setup complete!', 'success');
    }

    renderActivityChart() {
        const container = document.getElementById('activityHeatmap');
        if (!container) return;

        const days = 31;
        const unit = this.t('expansions_count') || 'expansões';
        const today = new Date();
        const series = [];

        for (let i = days - 1; i >= 0; i--) {
            const d = new Date(today.getTime());
            d.setDate(today.getDate() - i);
            const key = d.toISOString().split('T')[0];
            series.push({ key, count: this.dailyStats[key] || 0 });
        }

        const total = series.reduce((sum, item) => sum + item.count, 0);
        const maxCount = series.reduce((max, item) => Math.max(max, item.count), 0);

        container.innerHTML = series.map(item => {
            const level = item.count === 0 || maxCount === 0
                ? 0
                : Math.min(4, Math.ceil((item.count / maxCount) * 4));
            const title = `${item.count.toLocaleString()} ${unit} — ${item.key}`;
            return `<div class="activity-cell" data-level="${level}" title="${title}"></div>`;
        }).join('');

        container.setAttribute('aria-label', `${total.toLocaleString()} ${unit} ${this.t('activity_last_31_days') || 'nos últimos 31 dias'}`);

        const totalLabel = document.getElementById('activityTotalLabel');
        if (totalLabel) {
            totalLabel.textContent = `${total.toLocaleString()} ${unit}`;
        }
    }

    async openAgilson() {
        await this.loadQuillOnce();
        if (!this.quillEditor) {
            this.showAlert(this.t('msg_error'), 'error');
            return;
        }
        if (this.quillEditor.getText().trim() === '') {
            this.showAlert('Nada para formatar', 'warning');
            return;
        }
        // Lazy-load: PromptFormatter só é necessário quando o Agilson é aberto.
        try {
            await window.PromptoShared.loadScriptOnce('src/modules/PromptFormatter.js');
        } catch (e) {
            console.error('PromptFormatter: falha ao carregar módulo', e);
            return;
        }
        const rules = await this.loadAgilsonRules();
        const html = this.quillEditor.root.innerHTML;
        const result = window.PromptFormatter.suggest(html, rules);
        this._showAgilsonModal(result.suggestions, rules);
    }

    async loadAgilsonRules() {
        if (this.agilsonRulesLoaded) return this.agilsonRules;
        this.agilsonRulesLoaded = true;
        try {
            const response = await fetch(chrome.runtime.getURL('agilson_rules.json'));
            if (!response.ok) throw new Error('rules ' + response.status);
            const data = await response.json();
            this.agilsonRules = (data && data.rules) || [];
        } catch (e) {
            this.agilsonRules = null; // fallback: só heurísticas de estrutura
            this.agilsonRulesLoaded = false; // permite nova tentativa no próximo clique
        }
        return this.agilsonRules;
    }

    toggleAgilsonAura(on) {
        const toolbarBtn = document.getElementById('agilsonToolbarTrigger');
        if (toolbarBtn) toolbarBtn.classList.toggle('agilson-aura', on);
    }

    _showAgilsonModal(suggestions, rules) {
        // Remove existing modal if any
        if (this._agilsonModal) {
            this._agilsonModal.remove();
            this._agilsonModal = null;
        }

        const self = this;
        const modal = document.createElement('div');
        modal.className = 'agilson-modal';
        this._agilsonModal = modal;

        // Panel
        const panel = document.createElement('div');
        panel.className = 'agilson-panel';

        // Header
        const header = document.createElement('div');
        header.className = 'agilson-header';
        const title = document.createElement('h3');
        title.textContent = '\uD83D\uDC54 Agilson \u2014 Sugest\u00F5es de formata\u00E7\u00E3o';
        header.appendChild(title);
        const closeBtn = document.createElement('button');
        closeBtn.className = 'agilson-close';
        closeBtn.innerHTML = '&times;';
        closeBtn.setAttribute('aria-label', 'Fechar');
        header.appendChild(closeBtn);
        panel.appendChild(header);

        // Body
        const body = document.createElement('div');
        body.className = 'agilson-body';
        panel.appendChild(body);

        // Footer
        const footer = document.createElement('div');
        footer.className = 'agilson-footer';
        const applyAllBtn = document.createElement('button');
        applyAllBtn.className = 'agilson-btn agilson-btn-primary';
        applyAllBtn.textContent = 'Aplicar todas';
        const closeFooterBtn = document.createElement('button');
        closeFooterBtn.className = 'agilson-btn agilson-btn-ghost';
        closeFooterBtn.textContent = 'Fechar';
        footer.appendChild(applyAllBtn);
        footer.appendChild(closeFooterBtn);
        panel.appendChild(footer);

        modal.appendChild(panel);
        this.mount(modal);

        // State
        let pendingSuggestions = suggestions.slice();

        const renderList = () => {
            body.innerHTML = '';

            if (!pendingSuggestions.length) {
                const empty = document.createElement('div');
                empty.className = 'agilson-empty';
                empty.textContent = 'Seu prompto j\u00E1 est\u00E1 muito bom! N\u00E3o encontrei nada que precise de ajustes por aqui. \uD83D\uDC4D';
                body.appendChild(empty);
                footer.style.display = 'none';
                self.toggleAgilsonAura(false);
                return;
            }

            footer.style.display = '';

            pendingSuggestions.forEach(s => {
                const item = document.createElement('div');
                item.className = 'agilson-suggestion-item';

                const label = document.createElement('div');
                label.className = 'agilson-suggestion-label';
                label.textContent = s.label;
                item.appendChild(label);

                const msg = document.createElement('div');
                msg.className = 'agilson-suggestion-message';
                msg.textContent = s.message;
                item.appendChild(msg);

                const applyBtn = document.createElement('button');
                applyBtn.className = 'agilson-btn agilson-btn-primary';
                applyBtn.textContent = 'Aplicar';
                applyBtn.addEventListener('click', () => {
                    self.quillEditor.setContents([]);
                    self.quillEditor.clipboard.dangerouslyPasteHTML(0, s.html);
                    const fresh = window.PromptFormatter.suggest(self.quillEditor.root.innerHTML, rules);
                    pendingSuggestions = fresh.suggestions;
                    renderList();
                });
                item.appendChild(applyBtn);
                body.appendChild(item);
            });
        };

        renderList();

        // Close handlers
        const close = () => {
            modal.remove();
            self._agilsonModal = null;
            document.removeEventListener('keydown', escHandler);
            self.toggleAgilsonAura(false);
        };
        const escHandler = (e) => { if (e.key === 'Escape') close(); };
        closeBtn.addEventListener('click', close);
        closeFooterBtn.addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
        document.addEventListener('keydown', escHandler);

        // Apply all
        applyAllBtn.addEventListener('click', async () => {
            for (const s of pendingSuggestions.slice()) {
                self.quillEditor.setContents([]);
                self.quillEditor.clipboard.dangerouslyPasteHTML(0, s.html);
                const fresh = window.PromptFormatter.suggest(self.quillEditor.root.innerHTML, rules);
                pendingSuggestions = fresh.suggestions;
                renderList();
                if (!pendingSuggestions.length) break;
            }
        });

        // Aura
        if (pendingSuggestions.length) {
            self.toggleAgilsonAura(true);
        }
    }

    escapeHtml(str) {
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    showAlert(message, type = 'info') {
        const existingAlerts = document.querySelectorAll('.prompto-alert');
        existingAlerts.forEach(alert => alert.remove());

        const alert = document.createElement('div');
        alert.className = 'prompto-alert';

        const colors = {
            success: 'var(--primary)',
            warning: 'var(--accent)',
            error: 'var(--danger)',
            info: 'var(--text-muted)'
        };

        alert.style.cssText = `
            position: fixed;
            bottom: 30px;
            left: 50%;
            transform: translateX(-50%) translateY(20px);
            background: var(--surface-solid);
            backdrop-filter: var(--glass);
            border: 1px solid ${colors[type] || colors.info};
            color: var(--text);
            padding: 14px 28px;
            border-radius: var(--radius-md);
            font-size: 13px;
            font-weight: 600;
            z-index: 10000;
            box-shadow: var(--shadow-premium);
            opacity: 0;
            transition: 0.4s var(--ease);
            transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
            max-width: 400px;
            text-align: center;
            display: flex;
            align-items: center;
            gap: 12px;
        `;

        const icon = type === 'success' ? '✅' : type === 'warning' ? '⚠️' : type === 'error' ? '❌' : 'ℹ️';
        alert.innerHTML = `<span>${icon}</span> <span>${message}</span>`;

        document.body.appendChild(alert);

        requestAnimationFrame(() => {
            alert.style.opacity = '1';
            alert.style.transform = 'translateX(-50%) translateY(0)';
        });

        setTimeout(() => {
            alert.style.opacity = '0';
            alert.style.transform = 'translateX(-50%) translateY(10px)';
            setTimeout(() => alert.remove(), 400);
        }, 3500);
    }


    openExportWizard() {
        // Get unique groups
        const groups = this.getUniqueGroups();

        // Create modal
        const modal = document.createElement('div');
        modal.className = 'smart-vars-modal';
        modal.style.zIndex = '11000'; // Higher than others
        modal.innerHTML = `
            <div class="export-wizard-panel">
                <div class="export-wizard-header">
                    <h3>📦 ${this.t('export_wizard_title') || 'Fábrica de Packs'}</h3>
                    <button class="export-wizard-close">×</button>
                </div>

                <!-- Step indicators -->
                <div class="export-steps">
                    <div class="export-step">
                        <div class="export-step-num">1</div>
                        <span class="export-step-label">${this.t('export_step1_label') || 'Nome'}</span>
                    </div>
                    <div class="export-step-connector"></div>
                    <div class="export-step">
                        <div class="export-step-num">2</div>
                        <span class="export-step-label">${this.t('export_step2_label') || 'Grupos'}</span>
                    </div>
                </div>

                <div class="export-wizard-body">
                    <!-- Step 1: Naming -->
                    <div class="export-step-section">
                        <input type="text" id="packNameInput"
                            class="export-name-input"
                            placeholder="${this.t('export_name_placeholder') || 'Ex: RH_Docs, Resposta_Comercial'}">
                        <p class="export-name-hint">
                            ${this.t('export_name_help') || 'Este será o nome do arquivo .json gerado.'}
                        </p>
                    </div>

                    <!-- Step 2: Selection -->
                    <div class="export-step-section">
                        <div class="export-groups-header">
                            <div class="export-groups-actions">
                                <button id="exportSelectAll">✅ ${this.t('btn_select_all') || 'Todos'}</button>
                                <button id="exportSelectNone">❌ ${this.t('btn_select_none') || 'Nenhum'}</button>
                            </div>
                        </div>
                        <div id="exportGroupsList" class="export-groups-grid">
                            <!-- Group cards injected here -->
                        </div>
                    </div>
                </div>

                <div class="export-wizard-footer">
                    <button class="export-cancel-btn" id="exportCancelBtn">
                        ${this.t('btn_cancel') || 'Cancelar'}
                    </button>
                    <button class="export-confirm-btn" id="exportConfirmBtn">
                        ✨ ${this.t('btn_export_pack') || 'Gerar Pack Lendário'}
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Populate Groups
        const listContainer = modal.querySelector('#exportGroupsList');
        if (groups.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'export-empty';
            empty.textContent = this.t('export_no_groups') || 'Nenhum grupo encontrado.';
            listContainer.appendChild(empty);
        } else {
            groups.forEach(group => {
                const card = document.createElement('div');
                card.className = 'export-group-card is-checked';
                card.style.cursor = 'pointer';

                const check = document.createElement('div');
                check.className = 'export-group-check';

                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.value = group;
                checkbox.checked = true;
                checkbox.style.position = 'absolute';
                checkbox.style.opacity = '0';
                checkbox.style.width = '0';
                checkbox.style.height = '0';
                checkbox.style.pointerEvents = 'none';

                const label = document.createElement('span');
                label.className = 'export-group-label';
                label.textContent = group;

                card.appendChild(checkbox);
                card.appendChild(check);
                card.appendChild(label);
                listContainer.appendChild(card);

                card.addEventListener('click', () => {
                    checkbox.checked = !checkbox.checked;
                    card.classList.toggle('is-checked', checkbox.checked);
                });
            });
        }

        // Focus Name Input
        setTimeout(() => modal.querySelector('#packNameInput').focus(), 100);

        // Handlers
        const close = () => modal.remove();
        modal.querySelector('.export-wizard-close').onclick = close;
        modal.querySelector('#exportCancelBtn').onclick = close;
        modal.onclick = (e) => { if (e.target === modal) close(); };

        // Select All/None
        modal.querySelector('#exportSelectAll').onclick = () => {
            listContainer.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                cb.checked = true;
                cb.closest('.export-group-card')?.classList.add('is-checked');
            });
        };
        modal.querySelector('#exportSelectNone').onclick = () => {
            listContainer.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
                cb.closest('.export-group-card')?.classList.remove('is-checked');
            });
        };

        // Confirm Export
        modal.querySelector('#exportConfirmBtn').onclick = () => {
            const packName = modal.querySelector('#packNameInput').value.trim() || 'Custom_Pack';
            const checkboxes = Array.from(listContainer.querySelectorAll('input[type="checkbox"]:checked'));
            const selectedGroups = checkboxes.map(cb => cb.value);

            if (selectedGroups.length === 0) {
                this.showAlert(this.t('msg_select_one_group') || 'Selecione pelo menos um grupo!', 'warning');
                return;
            }

            this.performMultiGroupExport(packName, selectedGroups);
            close();
        };
    }

    performMultiGroupExport(packName, selectedGroups) {
        try {
            const dataToExport = {};
            let count = 0;

            for (const trigger in this.snippets) {
                if (selectedGroups.includes(this.snippets[trigger].group)) {
                    dataToExport[trigger] = this.snippets[trigger];
                    count++;
                }
            }

            if (count === 0) {
                this.showAlert('Nenhum prompto encontrado nos grupos selecionados.', 'warning');
                return;
            }

            // Create Filename
            const sanitizedPackName = packName.replace(/[^a-zA-Z0-9_\-]/g, '_');
            const dateStr = new Date().toISOString().slice(0, 10);
            const filename = `PROMPTO_PACK_${sanitizedPackName}_${dateStr}.json`;

            // Download
            const jsonString = JSON.stringify(dataToExport, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            const msg = this.t('msg_export_success_multi') || 'Pack "{{name}}" exportado com {{count}} promptos!';
            this.showAlert(msg.replace('{{name}}', sanitizedPackName).replace('{{count}}', count), 'success');

        } catch (error) {
            console.error('Multi Export Error:', error);
            this.showAlert(this.t('msg_export_error'), 'error');
        }
    }

    // ========================================
    // 🎨 MÉTODOS DA GALERIA DE TEMAS
    // ========================================

    showThemeGallery() {
        const modal = document.getElementById('themeGalleryModal');
        if (modal) {
            modal.style.display = 'flex';
            this.updateGallerySelection();
        }
    }

    hideThemeGallery() {
        const modal = document.getElementById('themeGalleryModal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    updateGallerySelection() {
        // Remove seleção anterior
        document.querySelectorAll('.theme-card').forEach(card => {
            card.classList.remove('active');
        });

        // Marca tema atual
        const currentCard = document.querySelector(`.theme-card[data-theme="${this.currentTheme}"]`);
        if (currentCard) {
            currentCard.classList.add('active');
        }
    }

    // ========================================
    // 🌓 AUTO-SWITCH DIA/NOITE
    // ========================================

    async applyAutoSwitchTheme() {
        const hour = new Date().getHours();
        let newTheme;

        if (hour >= 6 && hour < 18) {
            // Dia (6h - 18h): Temas claros
            newTheme = 'light'; // Pode ser 'light', 'lavender' ou 'platinum'
        } else {
            // Noite (18h - 6h): Temas escuros
            newTheme = 'dark'; // Pode ser 'dark', 'midnight', 'cyber', etc
        }

        this.currentTheme = newTheme;
        await chrome.storage.local.set({ theme: newTheme });
        this.applyTheme();
        this.updateThemeIcon();
    }

    // Verificar auto-switch ao iniciar
    async checkAutoSwitch(preloadedData) {
        const data = preloadedData || await chrome.storage.local.get(['autoSwitchTheme']);
        if (data.autoSwitchTheme) {
            await this.applyAutoSwitchTheme();
        }
    }
}

// ---- Theme token data (static) ----
// Lookup table replacing the 470-line if-else chain in applyTheme().
// Each key is a theme name; the value maps CSS custom property names to values.
PopupManager.THEME_TOKENS = {
    dark: {
        '--bg': 'oklch(12% 0.04 260)',
        '--bg-gradient': 'radial-gradient(circle at 30% 20%, oklch(25% 0.15 260 / 0.15) 0%, transparent 50%), radial-gradient(circle at 70% 80%, oklch(20% 0.12 280 / 0.1) 0%, transparent 50%)',
        '--surface': 'oklch(20% 0.04 260 / 0.65)',
        '--surface-solid': 'oklch(18% 0.04 260)',
        '--text': 'oklch(99% 0.01 260)',
        '--text-muted': 'oklch(75% 0.02 260)',
        '--border': 'oklch(35% 0.05 260 / 0.5)',
        '--primary': 'oklch(70% 0.20 250)',
        '--primary-glow': 'oklch(70% 0.20 250 / 0.35)',
        '--accent': 'oklch(82% 0.12 200)',
        '--input-bg': 'oklch(15% 0.04 260 / 0.8)',
        '--snippet-bg': 'oklch(22% 0.05 260 / 0.4)',
        '--tag-bg': 'oklch(85% 0.15 90 / 0.15)',
        '--tag-text': 'oklch(85% 0.15 90)',
        '--glass': 'blur(20px) saturate(180%)'
    },
    light: {
        '--bg': 'oklch(98% 0.01 260)',
        '--bg-gradient': 'radial-gradient(circle at top right, oklch(90% 0.05 200 / 0.3), transparent 50%), radial-gradient(circle at bottom left, oklch(95% 0.05 150 / 0.2), transparent 50%)',
        '--surface': 'oklch(100% 0 0 / 0.8)',
        '--surface-solid': 'oklch(100% 0 0)',
        '--text': 'oklch(15% 0.03 260)',
        '--text-muted': 'oklch(45% 0.02 260)',
        '--border': 'oklch(90% 0.02 260)',
        '--primary': 'oklch(60% 0.18 250)',
        '--primary-glow': 'oklch(60% 0.18 250 / 0.15)',
        '--accent': 'oklch(55% 0.20 260)',
        '--input-bg': 'oklch(99% 0 0)',
        '--snippet-bg': 'oklch(96% 0.01 260 / 0.8)',
        '--tag-bg': 'oklch(75% 0.15 90 / 0.1)',
        '--tag-text': 'oklch(65% 0.15 90)',
        '--glass': 'blur(10px) saturate(100%)'
    },
    lavender: {
        '--bg': 'oklch(97% 0.01 290)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(98% 0.01 290) 0%, oklch(94% 0.03 300) 100%)',
        '--surface': 'rgba(255, 255, 255, 0.7)',
        '--surface-solid': 'oklch(100% 0 0)',
        '--text': 'oklch(25% 0.06 290)',
        '--text-muted': 'oklch(50% 0.05 290)',
        '--border': 'oklch(90% 0.03 290 / 0.6)',
        '--primary': 'oklch(60% 0.15 300)',
        '--primary-glow': 'oklch(60% 0.15 300 / 0.25)',
        '--accent': 'oklch(70% 0.12 250)',
        '--input-bg': 'rgba(255, 255, 255, 0.9)',
        '--snippet-bg': 'oklch(96% 0.02 290 / 0.5)',
        '--tag-bg': 'oklch(60% 0.15 300 / 0.15)',
        '--tag-text': 'oklch(50% 0.12 300)',
        '--glass': 'blur(12px) saturate(180%)'
    },
    platinum: {
        '--bg': 'oklch(90% 0 0)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(95% 0.01 250) 0%, oklch(85% 0.02 250) 100%)',
        '--surface': 'rgba(255, 255, 255, 0.5)',
        '--surface-solid': 'oklch(95% 0 0)',
        '--text': 'oklch(25% 0.02 250)',
        '--text-muted': 'oklch(50% 0.02 250)',
        '--border': 'oklch(80% 0.02 250 / 0.5)',
        '--primary': 'oklch(45% 0.05 250)',
        '--primary-glow': 'oklch(45% 0.05 250 / 0.2)',
        '--accent': 'oklch(60% 0.05 250)',
        '--input-bg': 'rgba(255, 255, 255, 0.8)',
        '--snippet-bg': 'rgba(0, 0, 0, 0.03)',
        '--tag-bg': 'oklch(45% 0.05 250 / 0.1)',
        '--tag-text': 'oklch(45% 0.05 250)',
        '--glass': 'blur(10px) saturate(140%)'
    },
    sunset: {
        '--bg': 'oklch(18% 0.04 300)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(25% 0.08 320) 0%, oklch(15% 0.04 300) 100%)',
        '--surface': 'rgba(40, 20, 50, 0.6)',
        '--surface-solid': 'oklch(22% 0.06 300)',
        '--text': 'oklch(98% 0.01 300)',
        '--text-muted': 'oklch(80% 0.05 320)',
        '--border': 'oklch(45% 0.12 330 / 0.4)',
        '--primary': 'oklch(75% 0.18 45)',
        '--primary-glow': 'oklch(75% 0.18 45 / 0.3)',
        '--accent': 'oklch(70% 0.25 330)',
        '--input-bg': 'rgba(0, 0, 0, 0.3)',
        '--snippet-bg': 'oklch(28% 0.1 320 / 0.4)',
        '--tag-bg': 'oklch(75% 0.18 45 / 0.2)',
        '--tag-text': 'oklch(80% 0.15 50)',
        '--glass': 'blur(15px) saturate(160%)'
    },
    emerald: {
        '--bg': 'oklch(15% 0.05 160)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(20% 0.08 160) 0%, oklch(12% 0.04 150) 100%)',
        '--surface': 'rgba(15, 30, 20, 0.6)',
        '--surface-solid': 'oklch(18% 0.06 160)',
        '--text': 'oklch(98% 0.01 160)',
        '--text-muted': 'oklch(80% 0.05 150)',
        '--border': 'oklch(40% 0.12 150 / 0.4)',
        '--primary': 'oklch(75% 0.18 155)',
        '--primary-glow': 'oklch(75% 0.18 155 / 0.3)',
        '--accent': 'oklch(85% 0.12 180)',
        '--input-bg': 'rgba(0, 20, 10, 0.3)',
        '--snippet-bg': 'oklch(22% 0.08 160 / 0.4)',
        '--tag-bg': 'oklch(75% 0.18 155 / 0.15)',
        '--tag-text': 'oklch(75% 0.18 155)',
        '--glass': 'blur(12px) saturate(150%)'
    },
    cyber: {
        '--bg': 'oklch(12% 0.03 240)',
        '--bg-gradient': 'linear-gradient(180deg, oklch(15% 0.05 240) 0%, oklch(10% 0.02 240) 100%)',
        '--surface': 'rgba(20, 25, 40, 0.7)',
        '--surface-solid': 'oklch(18% 0.06 240)',
        '--text': 'oklch(95% 0.02 200)',
        '--text-muted': 'oklch(65% 0.08 220)',
        '--border': 'oklch(40% 0.15 190 / 0.4)',
        '--primary': 'oklch(80% 0.18 190)',
        '--primary-glow': 'oklch(80% 0.18 190 / 0.4)',
        '--accent': 'oklch(85% 0.22 150)',
        '--input-bg': 'rgba(0, 5, 20, 0.5)',
        '--snippet-bg': 'rgba(255, 255, 255, 0.03)',
        '--tag-bg': 'oklch(80% 0.18 190 / 0.15)',
        '--tag-text': 'oklch(80% 0.18 190)',
        '--glass': 'blur(12px) saturate(200%)'
    },
    rose: {
        '--bg': 'oklch(15% 0.04 15)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(22% 0.08 15) 0%, oklch(12% 0.04 20) 100%)',
        '--surface': 'rgba(40, 15, 20, 0.6)',
        '--surface-solid': 'oklch(20% 0.06 15)',
        '--text': 'oklch(98% 0.01 15)',
        '--text-muted': 'oklch(80% 0.05 20)',
        '--border': 'oklch(45% 0.15 15 / 0.4)',
        '--primary': 'oklch(70% 0.22 15)',
        '--primary-glow': 'oklch(70% 0.22 15 / 0.3)',
        '--accent': 'oklch(80% 0.12 350)',
        '--input-bg': 'rgba(20, 0, 0, 0.3)',
        '--snippet-bg': 'oklch(25% 0.08 15 / 0.4)',
        '--tag-bg': 'oklch(70% 0.22 15 / 0.15)',
        '--tag-text': 'oklch(70% 0.22 15)',
        '--glass': 'blur(15px) saturate(140%)'
    },
    synthwave: {
        '--bg': 'oklch(15% 0.12 290)',
        '--bg-gradient': 'linear-gradient(180deg, oklch(12% 0.1 290) 0%, oklch(22% 0.18 320) 100%)',
        '--surface': 'rgba(30, 10, 50, 0.6)',
        '--surface-solid': 'oklch(18% 0.15 290)',
        '--text': 'oklch(95% 0.05 320)',
        '--text-muted': 'oklch(75% 0.1 300)',
        '--border': 'oklch(50% 0.25 320 / 0.4)',
        '--primary': 'oklch(65% 0.3 320)',
        '--primary-glow': 'oklch(65% 0.3 320 / 0.5)',
        '--accent': 'oklch(75% 0.25 190)',
        '--input-bg': 'rgba(10, 0, 30, 0.4)',
        '--snippet-bg': 'rgba(255, 0, 255, 0.03)',
        '--tag-bg': 'oklch(65% 0.3 320 / 0.2)',
        '--tag-text': 'oklch(75% 0.2 320)',
        '--glass': 'blur(10px) saturate(220%)'
    },
    coffee: {
        '--bg': 'oklch(18% 0.04 45)',
        '--bg-gradient': 'radial-gradient(circle at top right, oklch(25% 0.06 60 / 0.3), transparent), radial-gradient(circle at bottom left, oklch(22% 0.05 30 / 0.2), transparent)',
        '--surface': 'rgba(45, 30, 25, 0.7)',
        '--surface-solid': 'oklch(22% 0.05 45)',
        '--text': 'oklch(94% 0.03 70)',
        '--text-muted': 'oklch(80% 0.04 65)',
        '--border': 'oklch(40% 0.08 50 / 0.5)',
        '--primary': 'oklch(65% 0.15 65)',
        '--primary-glow': 'oklch(65% 0.15 65 / 0.4)',
        '--accent': 'oklch(75% 0.1 80)',
        '--input-bg': 'rgba(30, 15, 10, 0.4)',
        '--snippet-bg': 'rgba(255, 255, 255, 0.02)',
        '--tag-bg': 'oklch(65% 0.15 65 / 0.2)',
        '--tag-text': 'oklch(75% 0.1 70)',
        '--glass': 'blur(12px) saturate(120%)'
    },
    terminal: {
        '--bg': 'oklch(0% 0 0)',
        '--bg-gradient': 'repeating-linear-gradient(0deg, oklch(5% 0.05 140 / 0.1) 0px, transparent 2px, transparent 4px), radial-gradient(circle at 50% 50%, oklch(15% 0.1 140 / 0.15), transparent)',
        '--surface': 'rgba(0, 15, 0, 0.8)',
        '--surface-solid': 'oklch(8% 0.05 140)',
        '--text': 'oklch(85% 0.22 140)',
        '--text-muted': 'oklch(60% 0.18 140)',
        '--border': 'oklch(45% 0.25 140 / 0.5)',
        '--primary': 'oklch(75% 0.3 140)',
        '--primary-glow': 'oklch(75% 0.3 140 / 0.5)',
        '--accent': 'oklch(80% 0.2 140)',
        '--input-bg': 'rgba(0, 5, 0, 0.6)',
        '--snippet-bg': 'rgba(0, 255, 0, 0.03)',
        '--tag-bg': 'oklch(75% 0.3 140 / 0.2)',
        '--tag-text': 'oklch(75% 0.3 140)',
        '--glass': 'blur(5px) saturate(150%)'
    },
    dracula: {
        '--bg': 'oklch(18% 0.06 300)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(22% 0.08 300) 0%, oklch(15% 0.05 310) 100%)',
        '--surface': 'rgba(40, 30, 50, 0.7)',
        '--surface-solid': 'oklch(22% 0.06 300)',
        '--text': 'oklch(95% 0.02 300)',
        '--text-muted': 'oklch(75% 0.05 300)',
        '--border': 'oklch(40% 0.12 310 / 0.5)',
        '--primary': 'oklch(70% 0.25 330)',
        '--primary-glow': 'oklch(70% 0.25 330 / 0.4)',
        '--accent': 'oklch(75% 0.20 190)',
        '--input-bg': 'rgba(20, 10, 30, 0.5)',
        '--snippet-bg': 'rgba(255, 0, 255, 0.04)',
        '--tag-bg': 'oklch(70% 0.25 330 / 0.2)',
        '--tag-text': 'oklch(70% 0.25 330)',
        '--glass': 'blur(12px) saturate(160%)'
    },
    oceanic: {
        '--bg': 'oklch(15% 0.06 220)',
        '--bg-gradient': 'linear-gradient(180deg, oklch(18% 0.08 220) 0%, oklch(12% 0.05 230) 100%)',
        '--surface': 'rgba(15, 30, 45, 0.7)',
        '--surface-solid': 'oklch(18% 0.06 220)',
        '--text': 'oklch(95% 0.02 220)',
        '--text-muted': 'oklch(75% 0.05 220)',
        '--border': 'oklch(40% 0.15 200 / 0.5)',
        '--primary': 'oklch(70% 0.20 200)',
        '--primary-glow': 'oklch(70% 0.20 200 / 0.4)',
        '--accent': 'oklch(75% 0.18 180)',
        '--input-bg': 'rgba(10, 20, 35, 0.5)',
        '--snippet-bg': 'rgba(0, 150, 255, 0.04)',
        '--tag-bg': 'oklch(70% 0.20 200 / 0.2)',
        '--tag-text': 'oklch(70% 0.20 200)',
        '--glass': 'blur(12px) saturate(150%)'
    },
    vintage: {
        '--bg': 'oklch(25% 0.04 60)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(30% 0.06 60) 0%, oklch(20% 0.04 50) 100%)',
        '--surface': 'rgba(60, 50, 40, 0.7)',
        '--surface-solid': 'oklch(28% 0.05 60)',
        '--text': 'oklch(90% 0.03 70)',
        '--text-muted': 'oklch(70% 0.04 65)',
        '--border': 'oklch(45% 0.08 60 / 0.5)',
        '--primary': 'oklch(65% 0.12 70)',
        '--primary-glow': 'oklch(65% 0.12 70 / 0.3)',
        '--accent': 'oklch(70% 0.10 50)',
        '--input-bg': 'rgba(40, 30, 20, 0.5)',
        '--snippet-bg': 'rgba(255, 200, 100, 0.03)',
        '--tag-bg': 'oklch(65% 0.12 70 / 0.2)',
        '--tag-text': 'oklch(65% 0.12 70)',
        '--glass': 'blur(10px) saturate(130%)'
    },
    noite_iluminada: {
        '--bg': 'oklch(10% 0.01 260)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(12% 0.01 260) 0%, oklch(8% 0.01 260) 100%)',
        '--surface': 'rgba(25, 30, 35, 0.6)',
        '--surface-solid': 'oklch(16% 0.02 260)',
        '--text': 'oklch(98% 0 0)',
        '--text-muted': 'oklch(70% 0.05 260)',
        '--border': 'oklch(25% 0.02 260 / 0.5)',
        '--primary': 'oklch(72% 0.18 45)',
        '--primary-glow': 'oklch(72% 0.18 45 / 0.3)',
        '--accent': 'oklch(75% 0.15 190)',
        '--input-bg': 'rgba(255, 255, 255, 0.05)',
        '--btn-secondary-bg': 'rgba(255, 255, 255, 0.1)',
        '--snippet-bg': 'rgba(255, 255, 255, 0.03)',
        '--tag-bg': 'oklch(72% 0.18 45 / 0.15)',
        '--tag-text': 'oklch(72% 0.18 45)',
        '--glass': 'blur(15px) saturate(140%)'
    },
    carnaval: {
        '--bg': 'oklch(99% 0 0)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(98% 0.01 250) 0%, oklch(99% 0 0) 100%)',
        '--surface': 'rgba(255, 255, 255, 0.9)',
        '--surface-solid': 'oklch(100% 0 0)',
        '--text': 'oklch(20% 0.05 260)',
        '--text-muted': 'oklch(60% 0.05 260)',
        '--border': 'oklch(90% 0.02 260)',
        '--primary': 'oklch(55% 0.22 260)',
        '--primary-glow': 'oklch(55% 0.22 260 / 0.2)',
        '--secondary': 'oklch(65% 0.20 25)',
        '--accent': 'oklch(80% 0.18 85)',
        '--input-bg': 'oklch(96% 0.01 260)',
        '--btn-secondary-bg': 'oklch(92% 0.01 260)',
        '--snippet-bg': 'oklch(98% 0.01 260)',
        '--tag-bg': 'oklch(55% 0.22 260 / 0.1)',
        '--tag-text': 'oklch(50% 0.20 260)',
        '--glass': 'none'
    },
    bouquet: {
        '--bg': 'oklch(96% 0.02 350)',
        '--sidebar-bg': 'oklch(92% 0.03 350)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(98% 0.02 340) 0%, oklch(94% 0.04 355) 50%, oklch(96% 0.02 350) 100%)',
        '--surface': 'rgba(255, 250, 252, 0.85)',
        '--surface-solid': 'oklch(98% 0.02 350)',
        '--text': 'oklch(35% 0.06 345)',
        '--text-muted': 'oklch(60% 0.05 350)',
        '--border': 'oklch(85% 0.04 350 / 0.6)',
        '--primary': 'oklch(70% 0.18 355)',
        '--primary-glow': 'oklch(70% 0.18 355 / 0.25)',
        '--accent': 'oklch(78% 0.12 45)',
        '--input-bg': 'oklch(96% 0.02 350)',
        '--btn-secondary-bg': 'oklch(92% 0.03 350)',
        '--snippet-bg': 'rgba(255, 245, 248, 0.7)',
        '--tag-bg': 'oklch(70% 0.18 355 / 0.12)',
        '--tag-text': 'oklch(65% 0.15 355)',
        '--glass': 'blur(12px) saturate(150%)'
    },
    rose_garden: {
        '--bg': 'oklch(96% 0.02 355)',
        '--bg-gradient': 'linear-gradient(180deg, oklch(98% 0.02 350) 0%, oklch(94% 0.04 355) 50%, oklch(96% 0.02 355) 100%)',
        '--surface': 'rgba(255, 250, 252, 0.9)',
        '--surface-solid': 'oklch(97% 0.02 355)',
        '--text': 'oklch(30% 0.08 345)',
        '--text-muted': 'oklch(55% 0.06 350)',
        '--border': 'oklch(88% 0.05 355 / 0.7)',
        '--primary': 'oklch(72% 0.22 10)',
        '--primary-glow': 'oklch(72% 0.22 10 / 0.35)',
        '--accent': 'oklch(75% 0.15 40)',
        '--secondary': 'oklch(68% 0.12 330)',
        '--input-bg': 'oklch(95% 0.02 355)',
        '--btn-secondary-bg': 'oklch(90% 0.03 355)',
        '--snippet-bg': 'rgba(255, 245, 248, 0.8)',
        '--tag-bg': 'oklch(72% 0.22 10 / 0.1)',
        '--tag-text': 'oklch(68% 0.18 10)',
        '--glass': 'blur(15px) saturate(180%)'
    },
    creme: {
        '--bg': '#F5E4D4',
        '--bg-gradient': 'linear-gradient(135deg, oklch(95% 0.04 70) 0%, oklch(92% 0.05 75) 100%)',
        '--surface': 'rgba(255, 252, 245, 0.9)',
        '--surface-solid': 'oklch(95% 0.03 75)',
        '--text': '#3F362E',
        '--text-muted': 'oklch(45% 0.04 50)',
        '--border': 'oklch(70% 0.06 70 / 0.6)',
        '--primary': '#3F362E',
        '--primary-glow': 'oklch(25% 0.04 45 / 0.3)',
        '--accent': 'oklch(55% 0.12 35)',
        '--input-bg': 'oklch(98% 0.02 75)',
        '--btn-secondary-bg': 'oklch(90% 0.04 75)',
        '--snippet-bg': 'rgba(255, 255, 255, 0.6)',
        '--tag-bg': 'oklch(25% 0.04 45 / 0.1)',
        '--tag-text': '#3F362E',
        '--glass': 'blur(8px) saturate(100%)'
    },
    papel_algodao: {
        '--bg': '#FAFBFC',
        '--bg-gradient': 'linear-gradient(135deg, #FFFFFF 0%, #F5F7FA 50%, #FAFBFC 100%)',
        '--surface': 'rgba(255, 255, 255, 0.98)',
        '--surface-solid': '#FFFFFF',
        '--text': '#1A1A2E',
        '--text-muted': '#5A6A7A',
        '--border': '#E1E8ED',
        '--primary': '#2D9CDB',
        '--primary-glow': 'rgba(45, 156, 219, 0.25)',
        '--accent': '#1ABC9C',
        '--input-bg': '#FFFFFF',
        '--snippet-bg': 'rgba(245, 247, 250, 0.9)',
        '--tag-bg': 'rgba(45, 156, 219, 0.12)',
        '--tag-text': '#1A7BB0',
        '--glass': 'blur(8px) saturate(100%)'
    },
    seda_perolada: {
        '--bg': 'oklch(95% 0.015 330)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(97% 0.02 330) 0%, oklch(93% 0.025 30) 50%, oklch(95% 0.02 280) 100%)',
        '--surface': 'rgba(255, 252, 254, 0.9)',
        '--surface-solid': 'oklch(97% 0.015 330)',
        '--text': 'oklch(30% 0.05 330)',
        '--text-muted': 'oklch(55% 0.04 330)',
        '--border': 'oklch(88% 0.03 330 / 0.6)',
        '--primary': 'oklch(60% 0.12 340)',
        '--primary-glow': 'oklch(60% 0.12 340 / 0.35)',
        '--accent': 'oklch(75% 0.1 55)',
        '--input-bg': 'oklch(98% 0.01 330)',
        '--snippet-bg': 'rgba(255, 250, 252, 0.85)',
        '--tag-bg': 'oklch(60% 0.12 340 / 0.15)',
        '--tag-text': 'oklch(55% 0.1 340)',
        '--glass': 'blur(12px) saturate(140%)'
    },
    argila_branca: {
        '--bg': 'oklch(88% 0.02 60)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(90% 0.025 55) 0%, oklch(85% 0.02 65) 100%)',
        '--surface': 'rgba(250, 247, 244, 0.9)',
        '--surface-solid': 'oklch(92% 0.02 60)',
        '--text': 'oklch(28% 0.04 50)',
        '--text-muted': 'oklch(50% 0.04 55)',
        '--border': 'oklch(80% 0.04 60 / 0.5)',
        '--primary': 'oklch(55% 0.12 45)',
        '--primary-glow': 'oklch(55% 0.12 45 / 0.3)',
        '--accent': 'oklch(70% 0.1 85)',
        '--input-bg': 'oklch(95% 0.015 60)',
        '--snippet-bg': 'rgba(250, 245, 240, 0.8)',
        '--tag-bg': 'oklch(55% 0.12 45 / 0.12)',
        '--tag-text': 'oklch(50% 0.1 45)',
        '--glass': 'blur(10px) saturate(110%)'
    },
    linho_fino: {
        '--bg': 'oklch(94% 0.015 100)',
        '--bg-gradient': 'linear-gradient(135deg, oklch(96% 0.02 95) 0%, oklch(92% 0.015 105) 100%)',
        '--surface': 'rgba(252, 252, 248, 0.95)',
        '--surface-solid': 'oklch(96% 0.015 100)',
        '--text': 'oklch(25% 0.03 95)',
        '--text-muted': 'oklch(50% 0.03 100)',
        '--border': 'oklch(85% 0.025 100 / 0.5)',
        '--primary': 'oklch(55% 0.1 140)',
        '--primary-glow': 'oklch(55% 0.1 140 / 0.28)',
        '--accent': 'oklch(70% 0.08 160)',
        '--input-bg': 'oklch(98% 0.01 100)',
        '--snippet-bg': 'rgba(250, 252, 245, 0.85)',
        '--tag-bg': 'oklch(55% 0.1 140 / 0.1)',
        '--tag-text': 'oklch(50% 0.08 140)',
        '--glass': 'blur(9px) saturate(115%)'
    },
    nevoeiro: {
        '--bg': 'oklch(85% 0.02 250)',
        '--bg-gradient': 'linear-gradient(180deg, oklch(88% 0.015 250) 0%, oklch(82% 0.025 260) 100%)',
        '--surface': 'rgba(245, 247, 250, 0.85)',
        '--surface-solid': 'oklch(90% 0.02 250)',
        '--text': 'oklch(25% 0.03 250)',
        '--text-muted': 'oklch(50% 0.03 250)',
        '--border': 'oklch(78% 0.03 250 / 0.5)',
        '--primary': 'oklch(55% 0.1 250)',
        '--primary-glow': 'oklch(55% 0.1 250 / 0.25)',
        '--accent': 'oklch(65% 0.08 240)',
        '--input-bg': 'oklch(92% 0.015 250)',
        '--snippet-bg': 'rgba(245, 247, 250, 0.7)',
        '--tag-bg': 'oklch(55% 0.1 250 / 0.12)',
        '--tag-text': 'oklch(50% 0.08 250)',
        '--glass': 'blur(12px) saturate(130%)'
    },
    glass: {
        '--bg': 'oklch(16% 0.06 260)',
        '--bg-gradient': 'radial-gradient(circle at 25% 15%, oklch(42% 0.18 250 / 0.15) 0%, transparent 40%), radial-gradient(circle at 75% 85%, oklch(30% 0.12 280 / 0.1) 0%, transparent 40%), linear-gradient(135deg, oklch(22% 0.10 260 / 0.3) 0%, transparent 30%, oklch(28% 0.12 240 / 0.15) 60%, transparent 100%), linear-gradient(180deg, oklch(18% 0.06 260) 0%, oklch(14% 0.05 260) 100%)',
        '--surface': 'oklch(28% 0.10 260 / 0.35)',
        '--surface-solid': 'oklch(20% 0.06 260)',
        '--text': 'oklch(99% 0.01 260)',
        '--text-muted': 'oklch(70% 0.04 260)',
        '--border': 'oklch(55% 0.10 260 / 0.12)',
        '--primary': 'oklch(72% 0.22 250)',
        '--primary-glow': 'oklch(72% 0.22 250 / 0.2)',
        '--accent': 'oklch(82% 0.15 200)',
        '--input-bg': 'oklch(30% 0.10 260 / 0.2)',
        '--snippet-bg': 'oklch(28% 0.10 260 / 0.18)',
        '--tag-bg': 'oklch(72% 0.22 250 / 0.15)',
        '--tag-text': 'oklch(68% 0.18 250)',
        '--glass': 'blur(50px) saturate(250%)'
    }
};

// All theme class names for bulk removal in applyTheme().
PopupManager.ALL_THEME_CLASSES = [
    'dark-theme', 'light-theme', 'lavender-theme', 'sunset-theme',
    'emerald-theme', 'cyber-theme', 'rose-theme', 'synthwave-theme',
    'coffee-theme', 'terminal-theme', 'platinum-theme', 'dracula-theme',
    'oceanic-theme', 'vintage-theme', 'noite_iluminada-theme',
    'carnaval-theme', 'bouquet-theme', 'rose_garden-theme',
    'creme-theme', 'papel_algodao-theme', 'seda_perolada-theme',
    'argila_branca-theme', 'linho_fino-theme', 'nevoeiro-theme',
    'glass-theme'
];

// Helper global para os botões da toolbar
window.insertVar = async function (text) {
    console.log('[insertVar] Chamado com:', text);

    const editorContainer = document.getElementById('editor-container');
    if (!editorContainer) { console.error('[insertVar] Editor container não encontrado!'); return; }
    if (!window.promptoManager) { console.error('[insertVar] window.promptoManager não existe!'); return; }
    // Ensure Quill is loaded before trying to use it.
    try { await window.promptoManager.loadQuillOnce(); } catch (e) { /* ignore */ }
    if (!window.promptoManager.quillEditor) { console.error('[insertVar] quillEditor não existe no manager!'); return; }

    // NÃO processar variáveis sociais aqui — inserir o texto literal no editor
    // O processamento acontece apenas quando o snippet é expandido numa página web (content.js)

    const quill = window.promptoManager.quillEditor;
    quill.focus();
    const range = quill.getSelection();
    if (range) {
        quill.insertText(range.index, text);
        quill.setSelection(range.index + text.length);
    } else {
        const length = quill.getLength();
        quill.insertText(length - 1, text);
        quill.setSelection(length - 1 + text.length);
    }
};

// Processador de variáveis sociais (CNPJ e CEP) para popup/dashboard
window._processSocialVars = async function (content) {
    // CNPJ
    if (content.includes('{{cnpj')) {
        const matches = [...content.matchAll(/{{cnpj(?:\.(\w+))?:([^}]+)}}/g)];
        for (const match of matches) {
            const field = match[1] || 'completo';
            let raw = match[2].trim();
            if (raw.startsWith('{{input:')) {
                const label = raw.match(/{{input:([^}]+)}}/)?.[1] || 'CNPJ';
                raw = await window._showSocialInputDialog(label, '00.000.000/0000-00');
                if (!raw) { content = content.replace(match[0], '[CNPJ cancelado]'); continue; }
            }
            const result = await window._fetchCNPJData(raw.replace(/\D/g, ''), field);
            content = content.replace(match[0], result);
        }
    }
    // CEP
    if (content.includes('{{cep')) {
        const matches = [...content.matchAll(/{{cep(?:\.(\w+))?:([^}]+)}}/g)];
        for (const match of matches) {
            const field = match[1] || 'completo';
            let raw = match[2].trim();
            if (raw.startsWith('{{input:')) {
                const label = raw.match(/{{input:([^}]+)}}/)?.[1] || 'CEP';
                raw = await window._showSocialInputDialog(label, '00000-000');
                if (!raw) { content = content.replace(match[0], '[CEP cancelado]'); continue; }
            }
            const result = await window._fetchCEPData(raw.replace(/\D/g, ''), field);
            content = content.replace(match[0], result);
        }
    }
    // Cotação: {{cotacao:USD}}, {{cotacao:USD|venda}}, {{ptax:USD}}
    if (content.includes('{{cotacao:') || content.includes('{{ptax:')) {
        const matches = [...content.matchAll(/{{(cotacao|ptax):((?:[^{}]|{{[^{}]*}})*)}}/g)];
        for (const match of matches) {
            const oficial = match[1] === 'ptax';
            const arg = PromptoShared.splitVarArg(match[2]);
            let moeda = arg.valor;
            if (/^\{\{input:/i.test(moeda)) {
                const label = moeda.match(/\{\{input:([^}]+)\}\}/i)?.[1] || 'Moeda';
                moeda = await window._showSocialInputDialog(label, 'USD');
                if (!moeda) { content = content.replace(match[0], '[Moeda cancelada]'); continue; }
            }
            moeda = String(moeda).trim().toUpperCase();
            const d = await PromptoShared.lookupCotacao(moeda, oficial);
            const txt = PromptoShared.formatCotacao(d, arg.campo);
            content = content.replace(match[0], txt || '[Cotação indisponível]');
        }
    }
    // Clima: {{clima:São Paulo}}, {{clima:São Paulo|max}}
    if (content.includes('{{clima:')) {
        const matches = [...content.matchAll(/{{clima:((?:[^{}]|{{[^{}]*}})*)}}/g)];
        for (const match of matches) {
            const arg = PromptoShared.splitVarArg(match[1]);
            let cidade = arg.valor;
            if (/^\{\{input:/i.test(cidade)) {
                const label = cidade.match(/\{\{input:([^}]+)\}\}/i)?.[1] || 'Cidade';
                cidade = await window._showSocialInputDialog(label, 'São Paulo');
                if (!cidade) { content = content.replace(match[0], '[Cidade cancelada]'); continue; }
            }
            const d = await PromptoShared.lookupClima(cidade);
            const txt = PromptoShared.formatClima(d, arg.campo);
            content = content.replace(match[0], txt || '[Clima indisponível]');
        }
    }
    return content;
};

window._fetchCNPJData = async function (cnpj, field) {
    if (!cnpj || cnpj.length !== 14) return '[CNPJ inválido]';
    try {
        const d = await PromptoShared.lookupCNPJ(cnpj);
        if (!d) return '[CNPJ não encontrado]';
        const razao = d.razao_social || '';
        const fantasia = d.nome_fantasia || razao;
        const logradouro = d.logradouro || '';
        const numero = d.numero || 'S/N';
        const complemento = d.complemento ? `, ${d.complemento}` : '';
        const bairro = d.bairro || '';
        const municipio = d.municipio || '';
        const uf = d.uf || '';
        const cep = d.cep ? d.cep.replace(/(\d{5})(\d{3})/, '$1-$2') : '';
        const cnae = d.cnae_fiscal_descricao || '';
        const situacao = d.descricao_situacao_cadastral || '';
        const telefone = d.ddd_telefone_1 ? `(${d.ddd_telefone_1.substring(0, 2)}) ${d.ddd_telefone_1.substring(2)}` : '';
        const email = d.email || '';
        const regime = PromptoShared.cnpjRegime(d);
        const abertura = PromptoShared.cnpjAbertura(d);
        const enderecoCompleto = `${logradouro}, ${numero}${complemento} — ${bairro}, ${municipio}/${uf} — CEP: ${cep}`;
        switch (field) {
            case 'razao': return razao;
            case 'fantasia': return fantasia;
            case 'logradouro': return logradouro;
            case 'numero': return numero;
            case 'bairro': return bairro;
            case 'cidade': case 'municipio': return municipio;
            case 'uf': case 'estado': return uf;
            case 'cep': return cep;
            case 'cnae': return cnae;
            case 'situacao': return situacao;
            case 'regime': case 'regime_tributario': return regime.regime;
            case 'simples': case 'simples_nacional': return regime.simples;
            case 'mei': case 'simei': return regime.mei;
            case 'porte': return regime.porte;
            case 'abertura': case 'data_abertura': return abertura;
            case 'telefone': return telefone;
            case 'email': return email;
            case 'endereco': return enderecoCompleto;
            default:
                return [
                    `Razão Social: ${razao}`,
                    fantasia && fantasia !== razao ? `Nome Fantasia: ${fantasia}` : '',
                    `CNPJ: ${cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')}`,
                    `Endereço: ${enderecoCompleto}`,
                    cnae ? `CNAE: ${cnae}` : '',
                    situacao ? `Situação: ${situacao}` : '',
                    abertura ? `Data de Abertura: ${abertura}` : '',
                    `Regime Tributário: ${regime.regime}`,
                    regime.porte ? `Porte: ${regime.porte}` : '',
                    telefone ? `Telefone: ${telefone}` : '',
                    email ? `Email: ${email}` : '',
                ].filter(Boolean).join('\n');
        }
    } catch (e) { return '[Erro ao consultar CNPJ]'; }
};

window._fetchCEPData = async function (cep, field) {
    if (!cep || cep.length !== 8) return '[CEP inválido]';
    try {
        const d = await PromptoShared.lookupCEP(cep);
        if (!d) return '[CEP não encontrado]';
        const logradouro = d.logradouro || '';
        const bairro = d.bairro || '';
        const cidade = d.localidade || '';
        const uf = d.uf || '';
        const cepFmt = d.cep || cep.replace(/(\d{5})(\d{3})/, '$1-$2');
        switch (field) {
            case 'logradouro': return logradouro;
            case 'complemento': return d.complemento || '';
            case 'bairro': return bairro;
            case 'cidade': case 'municipio': return cidade;
            case 'uf': case 'estado': return uf;
            case 'ibge': return d.ibge || '';
            default:
                return [logradouro, bairro ? `Bairro: ${bairro}` : '', `${cidade}/${uf}`, `CEP: ${cepFmt}`].filter(Boolean).join(' — ');
        }
    } catch (e) { return '[Erro ao consultar CEP]'; }
};

window._showSocialInputDialog = function (label, placeholder) {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6);backdrop-filter:blur(4px);font-family:Segoe UI,sans-serif;';
        overlay.innerHTML = `
        <div style="background:oklch(22% 0.02 260/0.97);border:1px solid rgba(255,255,255,0.15);border-radius:16px;padding:24px;min-width:300px;box-shadow:0 24px 64px rgba(0,0,0,0.5);color:#f0f0f0;display:flex;flex-direction:column;gap:14px;">
            <p style="margin:0;font-size:0.95rem;font-weight:600;color:#a78bfa;">🔍 ${label}</p>
            <input id="_social_input" type="text" placeholder="${placeholder}"
                style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:10px 12px;color:#f0f0f0;font-size:1rem;outline:none;width:100%;box-sizing:border-box;">
            <div style="display:flex;gap:8px;justify-content:flex-end;">
                <button id="_social_cancel" style="background:none;border:1px solid rgba(255,255,255,0.2);border-radius:8px;color:#aaa;padding:8px 16px;cursor:pointer;font-size:0.85rem;">Cancelar</button>
                <button id="_social_confirm" style="background:#a78bfa;border:none;border-radius:8px;color:#fff;padding:8px 18px;cursor:pointer;font-size:0.85rem;font-weight:600;">🔍 Buscar</button>
            </div>
        </div>`;
        document.body.appendChild(overlay);
        const input = overlay.querySelector('#_social_input');
        input.focus();
        const confirm = () => { const v = input.value.trim(); document.body.removeChild(overlay); resolve(v || null); };
        const cancel = () => { document.body.removeChild(overlay); resolve(null); };
        overlay.querySelector('#_social_confirm').addEventListener('click', confirm);
        overlay.querySelector('#_social_cancel').addEventListener('click', cancel);
        overlay.addEventListener('keydown', e => { if (e.key === 'Enter') confirm(); if (e.key === 'Escape') cancel(); });
    });
};

// EMOJI PICKER v3.0 - Com categorias expandidas, recentes e busca por nome
const EMOJI_DATA = {
    recent: { n: 'Recentes', i: '🕐', e: [] },
    escritorio: { n: 'Escritório', i: '💼', e: ['📁', '📂', '🗂️', '🗄️', '🗃️', '📄', '📑', '📋', '📝', '📎', '📌', '✂️', '📏', '🖋️', '✏️', '🗑️', '📧', '📥', '📤', '📞', '📠', '📣', '🔔', '💬', '📅', '🗓️', '⏰', '⏳', '⏱️', '🕐', '💼', '🧑💼', '👔', '🏢', '🤝', '📈', '📉', '📊', '💰', '💳', '⚖️', '🏆', '🎯', '💡', '🚀', '✅', '☕', '🔑', '🖥️', '💻', '⌨️', '🖨️', '🧰', '⚙️'] },
    animados: { n: 'Animados', i: '🎬', e: PromptoShared.EMOJIS_ANIMADOS },
    faces: { n: 'Carinhas', i: '😊', e: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯', '😦', '😧', '😮', '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐', '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕', '🤑', '🤠', '😈', '👿', '👹', '👺', '🤡', '💩', '👻', '💀', '☠️', '👽', '👾', '🤖', '🎃', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾'] },
    hearts: { n: 'Corações', i: '❤️', e: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '♥️', '💌', '💋'] },
    hands: { n: 'Mãos', i: '👋', e: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳'] },
    animals: { n: 'Animais', i: '🐾', e: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🙈', '🙉', '🙊', '🐒', '🐔', '🐧', '🐦', '🐤', '🐣', '🐥', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐜', '🦟', '🦗', '🕷️', '🦂', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳', '🐋', '🦈', '🐊', '🐅', '🐆', '🦓', '🦍', '🦧', '🐘', '🦛', '🦏', '🐪', '🐫', '🦒', '🦘', '🐃', '🐂', '🐄', '🐎', '🐖', '🐏', '🐑', '🦙', '🐐', '🦌', '🐕', '🐩', '🦮', '🐈', '🐓', '🦃', '🦚', '🦜', '🦢', '🦩', '🐇', '🦝', '🦨', '🦡', '🦦', '🦥'] },
    nature: { n: 'Natureza', i: '🌸', e: ['🌸', '💮', '🏵️', '🌹', '🥀', '🌺', '🌻', '🌼', '🌷', '🌱', '🌲', '🌳', '🌴', '🌵', '🌾', '🌿', '☘️', '🍀', '🍁', '🍂', '🍃', '🍄', '🌰', '🌍', '🌎', '🌏', '🌐', '🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘', '🌙', '🌚', '🌛', '🌜', '☀️', '🌝', '🌞', '⭐', '🌟', '✨', '⚡', '🔥', '💥', '☄️', '🌤️', '⛅', '🌥️', '☁️', '🌦️', '🌧️', '⛈️', '🌩️', '🌨️', '❄️', '☃️', '⛄', '🌬️', '💨', '🌪️', '🌫️', '🌈', '☔', '💧', '💦', '🌊', '☂️'] },
    food: { n: 'Comida', i: '🍕', e: ['🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🍈', '🍒', '🍑', '🍍', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️', '🌽', '🥕', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🦴', '🌭', '🍔', '🍟', '🍕', '🥪', '🥙', '🧆', '🌮', '🌯', '🥗', '🥘', '🥫', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯', '🥛', '🍼', '☕', '🫖', '🍵', '🧃', '🥤', '🧋', '🍶', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧉', '🍾', '🧊'] },
    sports: { n: 'Esportes', i: '⚽', e: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '🥅', '⛳', '🪁', '🏹', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛼', '🛷', '⛸️', '🥌', '🎿', '⛷️', '🏂', '🪂', '🏋️', '🤼', '🤸', '⛹️', '🤺', '🤾', '🏌️', '🏇', '🧘', '🏄', '🏊', '🤽', '🚣', '🧗', '🚴', '🚵', '🎖️', '🏆', '🏅', '🥇', '🥈', '🥉'] },
    travel: { n: 'Viagens', i: '✈️', e: ['🚗', '🚕', '🚙', '🚌', '🚎', '🏎️', '🚓', '🚑', '🚒', '🚐', '🚚', '🚛', '🚜', '🦯', '🦽', '🦼', '🛴', '🚲', '🛵', '🏍️', '🛺', '🚨', '🚔', '🚍', '🚘', '🚖', '🚡', '🚠', '🚟', '🚃', '🚋', '🚞', '🚝', '🚄', '🚅', '🚈', '🚂', '🚆', '🚇', '🚊', '🚉', '✈️', '🛫', '🛬', '🛩️', '💺', '🛰️', '🚀', '🛸', '🚁', '🛶', '⛵', '🚤', '🛥️', '🛳️', '⛴️', '🚢', '⚓', '⛽', '🚧', '🚦', '🚥', '🚏', '🗺️', '🗿', '🗽', '🗼', '🏰', '🏯', '🏟️', '🎡', '🎢', '🎠', '⛲', '⛱️', '🏖️', '🏝️', '🏜️', '🌋', '⛰️', '🏔️', '🗻', '🏕️', '⛺', '🏠', '🏡', '🏘️', '🏚️', '🏗️', '🏭', '🏢', '🏬', '🏣', '🏤', '🏥', '🏦', '🏨', '🏪', '🏫', '🏩', '💒', '🏛️', '⛪', '🕌', '🕍', '🛕', '🕋', '⛩️', '🛤️', '🛣️'] },
    objects: { n: 'Objetos', i: '🎉', e: ['🎉', '🎊', '🎈', '🎂', '🎁', '🎄', '🎃', '🎅', '🤶', '🧑‍🎄', '🎆', '🎇', '🧨', '✨', '🎐', '🎑', '🎀', '🎗️', '🎟️', '🎫', '🎖️', '🏆', '🏅', '🥇', '🥈', '🥉', '💡', '🔦', '🕯️', '🧯', '🛢️', '💸', '💵', '💴', '💶', '💷', '💰', '💳', '💎', '⚖️', '🔧', '🔨', '⚒️', '🛠️', '⛏️', '🔩', '⚙️', '⛓️', '🧱', '🧲', '🔫', '💣', '🔪', '🗡️', '⚔️', '🛡️', '🚬', '⚰️', '⚱️', '🏺', '🔮', '📿', '🧿', '💈', '🔭', '🔬', '🕳️', '🩹', '🩺', '💊', '💉', '🧬', '🦠', '🧫', '🧪', '🌡️', '🧹', '🧺', '🧻', '🚽', '🚰', '🚿', '🛁', '🛀', '🧼', '🧽', '🧴', '🛎️', '🔑', '🗝️', '🚪', '🪑', '🛋️', '🛏️', '🛌', '🧸', '🖼️', '🛍️', '🛒'] },
    tech: { n: 'Tecnologia', i: '💻', e: ['📱', '📲', '☎️', '📞', '📟', '📠', '🔋', '🔌', '💻', '🖥️', '🖨️', '⌨️', '🖱️', '🖲️', '💽', '💾', '💿', '📀', '🧮', '🎥', '🎞️', '📽️', '🎬', '📺', '📷', '📸', '📹', '📼', '🔍', '🔎', '📡', '🛰️', '🚀', '🛸', '🤖', '🧠', '👾', '🎮', '🕹️', '🎰', '🎲', '🧩', '🧬', '🔬', '🔭', '📡'] },
    music: { n: 'Música', i: '🎵', e: ['🎵', '🎶', '🎼', '🎹', '🥁', '🪘', '🎷', '🎺', '🪗', '🎸', '🪕', '🎻', '🎤', '🎧', '📻', '🎚️', '🎛️', '🎤', '🎼', '🎵', '🎶', '🔔', '🔕', '📯'] },
    symbols: { n: 'Símbolos', i: '⚠️', e: ['⚠️', '🚸', '⛔', '🚫', '🚳', '🚭', '🚯', '🚱', '🚷', '📵', '🔞', '☢️', '☣️', '⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️', '↕️', '↔️', '↩️', '↪️', '⤴️', '⤵️', '🔃', '🔄', '🔙', '🔚', '🔛', '🔜', '🔝', '🛐', '⚛️', '🕉️', '✡️', '☸️', '☯️', '✝️', '☦️', '☪️', '☮️', '🕎', '🔯', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓', '⛎', '🔀', '🔁', '🔂', '▶️', '⏩', '⏭️', '⏯️', '◀️', '⏪', '⏮️', '🔼', '⏫', '🔽', '⏬', '⏸️', '⏹️', '⏺️', '⏏️', '🎦', '🔅', '🔆', '📶', '📳', '📴', '♀️', '♂️', '⚕️', '♾️', '♻️', '⚜️', '🔱', '📛', '🔰', '⭕', '✅', '☑️', '✔️', '✖️', '❌', '❎', '➕', '➖', '➗', '➰', '➿', '〽️', '✳️', '✴️', '❇️', '‼️', '⁉️', '❓', '❔', '❕', '❗', '〰️', '©️', '®️', '™️', '#️⃣', '*️⃣', '0️⃣', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟', '🔠', '🔡', '🔢', '🔣', '🔤', '🅰️', '🆎', '🅱️', '🆑', '🆒', '🆓', 'ℹ️', '🆔', 'Ⓜ️', '🆕', '🆖', '🅾️', '🆗', '🅿️', '🆘', '🆙', '🆚', '🈁', '🈂️', '🈷️', '🈶', '🈯', '🉐', '🈹', '🈚', '🈲', '🉑', '🈸', '🈴', '🈳', '㊗️', '㊙️', '🈺', '🈵', '🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '🟤', '⚫', '⚪', '🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '🟫', '⬛', '⬜', '◼️', '◻️', '◾', '◽', '▪️', '▫️', '🔶', '🔷', '🔸', '🔹', '🔺', '🔻', '💠', '🔘', '🔳', '🔲'] },
    flags: { n: 'Bandeiras', i: '🏳️', e: ['🏳️', '🏳️‍🌈', '🏳️‍⚧️', '🏴', '🏴‍☠️', '🏁', '🚩', '🎌', '🏁', '🇦🇨', '🇦🇩', '🇦🇪', '🇦🇫', '🇦🇬', '🇦🇮', '🇦🇱', '🇦🇲', '🇦🇴', '🇦🇶', '🇦🇷', '🇦🇸', '🇦🇹', '🇦🇺', '🇦🇼', '🇦🇽', '🇦🇿', '🇧🇦', '🇧🇧', '🇧🇩', '🇧🇪', '🇧🇫', '🇧🇬', '🇧🇭', '🇧🇮', '🇧🇯', '🇧🇱', '🇧🇲', '🇧🇳', '🇧🇴', '🇧🇶', '🇧🇷', '🇧🇸', '🇧🇹', '🇧🇻', '🇧🇼', '🇧🇾', '🇧🇿', '🇨🇦', '🇨🇨', '🇨🇩', '🇨🇫', '🇨🇬', '🇨🇭', '🇨🇮', '🇨🇰', '🇨🇱', '🇨🇲', '🇨🇳', '🇨🇴', '🇨🇵', '🇨🇷', '🇨🇺', '🇨🇻', '🇨🇼', '🇨🇽', '🇨🇾', '🇨🇿', '🇩🇪', '🇩🇬', '🇩🇯', '🇩🇰', '🇩🇲', '🇩🇴', '🇩🇿', '🇪🇦', '🇪🇨', '🇪🇪', '🇪🇬', '🇪🇭', '🇪🇷', '🇪🇸', '🇪🇹', '🇪🇺', '🇫🇮', '🇫🇯', '🇫🇰', '🇫🇲', '🇫🇴', '🇫🇷', '🇬🇦', '🇬🇧', '🇬🇩', '🇬🇪', '🇬🇫', '🇬🇬', '🇬🇭', '🇬🇮', '🇬🇱', '🇬🇲', '🇬🇳', '🇬🇵', '🇬🇶', '🇬🇷', '🇬🇸', '🇬🇹', '🇬🇺', '🇬🇼', '🇬🇾', '🇭🇰', '🇭🇲', '🇭🇳', '🇭🇷', '🇭🇹', '🇭🇺', '🇮🇨', '🇮🇩', '🇮🇪', '🇮🇱', '🇮🇲', '🇮🇳', '🇮🇴', '🇮🇶', '🇮🇷', '🇮🇸', '🇮🇹', '🇯🇪', '🇯🇲', '🇯🇴', '🇯🇵', '🇰🇪', '🇰🇬', '🇰🇭', '🇰🇮', '🇰🇲', '🇰🇳', '🇰🇵', '🇰🇷', '🇰🇼', '🇰🇾', '🇰🇿', '🇱🇦', '🇱🇧', '🇱🇨', '🇱🇮', '🇱🇰', '🇱🇷', '🇱🇸', '🇱🇹', '🇱🇺', '🇱🇻', '🇱🇾', '🇲🇦', '🇲🇨', '🇲🇩', '🇲🇪', '🇲🇫', '🇲🇬', '🇲🇭', '🇲🇰', '🇲🇱', '🇲🇲', '🇲🇳', '🇲🇴', '🇲🇵', '🇲🇶', '🇲🇷', '🇲🇸', '🇲🇹', '🇲🇺', '🇲🇻', '🇲🇼', '🇲🇽', '🇲🇾', '🇲🇿', '🇳🇦', '🇳🇨', '🇳🇪', '🇳🇫', '🇳🇬', '🇳🇮', '🇳🇱', '🇳🇴', '🇳🇵', '🇳🇷', '🇳🇺', '🇳🇿', '🇴🇲', '🇵🇦', '🇵🇪', '🇵🇫', '🇵🇬', '🇵🇭', '🇵🇰', '🇵🇱', '🇵🇲', '🇵🇳', '🇵🇷', '🇵🇸', '🇵🇹', '🇵🇼', '🇵🇾', '🇶🇦', '🇷🇪', '🇷🇴', '🇷🇸', '🇷🇺', '🇷🇼', '🇸🇦', '🇸🇧', '🇸🇨', '🇸🇩', '🇸🇪', '🇸🇬', '🇸🇭', '🇸🇮', '🇸🇯', '🇸🇰', '🇸🇱', '🇸🇲', '🇸🇳', '🇸🇴', '🇸🇷', '🇸🇸', '🇸🇹', '🇸🇻', '🇸🇽', '🇸🇾', '🇸🇿', '🇹🇦', '🇹🇨', '🇹🇩', '🇹🇫', '🇹🇬', '🇹🇭', '🇹🇯', '🇹🇰', '🇹🇱', '🇹🇲', '🇹🇳', '🇹🇴', '🇹🇷', '🇹🇹', '🇹🇻', '🇹🇼', '🇹🇿', '🇺🇦', '🇺🇬', '🇺🇲', '🇺🇳', '🇺🇸', '🇺🇾', '🇺🇿', '🇻🇦', '🇻🇨', '🇻🇪', '🇻🇬', '🇻🇮', '🇻🇳', '🇻🇺', '🇼🇫', '🇼🇸', '🇽🇰', '🇾🇪', '🇾🇹', '🇿🇦', '🇿🇲', '🇿🇼'] }
};

// Mapeamento de nomes para busca por emoji
const EMOJI_NAMES = {
    '📁': 'pasta arquivo', '📂': 'pasta aberta', '🗂️': 'organizador índice', '🗄️': 'arquivo gaveta', '🗃️': 'caixa arquivo', '📄': 'documento página', '📑': 'marcadores documento', '📋': 'prancheta clipboard', '📝': 'memorando anotações', '📎': 'clipe papel', '📌': 'pino tachinha', '✂️': 'tesoura cortar', '📏': 'régua', '🖋️': 'caneta tinteiro', '✏️': 'lápis escrever', '🗑️': 'lixeira', '📧': 'e-mail', '📥': 'caixa entrada recebido', '📤': 'caixa saída enviado', '📣': 'megafone anúncio', '💬': 'balão conversa', '📅': 'calendário data', '🗓️': 'agenda calendário espiral', '⏰': 'despertador hora', '⏳': 'ampulheta tempo espera', '⏱️': 'cronômetro', '🕐': 'relógio uma hora', '💼': 'maleta pasta negócios', '🧑💼': 'trabalhador escritório profissional', '👔': 'gravata terno', '📈': 'gráfico aumento crescimento', '📉': 'gráfico queda decréscimo', '📊': 'gráfico barras dados', '💰': 'dinheiro saco', '💳': 'cartão crédito', '⚖️': 'balança justiça', '🎯': 'alvo objetivo', '💡': 'lâmpada ideia', '☕': 'café', '🔑': 'chave', '🧰': 'caixa ferramentas', '⚙️': 'engrenagem configurações',
    '😀': 'feliz rosto sorrindo', '😃': 'feliz sorrindo grande', '😄': 'feliz olhos sorrindo', '😁': 'feliz dentes', '😆': 'feliz risada', '😅': 'suor risada', '😂': 'chorando risada', '🤣': 'rolando chão risada', '😊': 'sorrindo olhos fechados', '😇': 'anjo inocente', '🙂': 'sorrindo leve', '🙃': 'de cabeça para baixo', '😉': 'piscando', '😌': 'aliviado relaxado', '😍': 'olhos coração amor', '🥰': 'amor carinho', '😘': 'beijo coração', '😗': 'beijo', '😙': 'beijo olhos fechados', '😚': 'beijo corado', '😋': 'saboroso delicioso', '😛': 'língua de fora', '😝': 'língua de fora piscando', '😜': 'língua de fora piscando', '🤪': 'doido maluco', '🤨': 'sobrancelha levantada desconfiado', '🧐': 'monóculo examinando', '🤓': 'nerd óculos', '😎': 'óculos escuros legal', '🤩': 'olhos estrelas', '🥳': 'festa aniversário', '😏': 'sorriso malicioso', '😒': 'descontente chateado', '😞': 'triste desapontado', '😔': 'triste pensativo', '😟': 'preocupado', '😕': 'confuso', '🙁': 'levemente triste', '☹️': 'triste', '😣': 'perseverante', '😖': 'confuso perturbado', '😫': 'cansado frustrado', '😩': 'cansado lamentando', '🥺': 'suplicando por favor', '😢': 'chorando triste', '😭': 'chorando alto', '😤': 'irritado bufando', '😠': 'bravo', '😡': 'muito bravo', '🤬': 'xingando', '🤯': 'mente explodindo', '😳': 'surpreso corado', '🥵': 'calor quente', '🥶': 'frio congelando', '😱': 'gritando medo', '😨': 'medo assustado', '😰': 'ansioso suor', '😥': 'triste aliviado', '😓': 'suor', '🤗': 'abraço', '🤔': 'pensando', '🤭': 'gargalhando mão', '🤫': 'silêncio segredo', '🤥': 'mentira mentiroso', '😶': 'boca fechada silêncio', '😐': 'neutro', '😑': 'sem expressão', '😬': 'careta', '🙄': 'revirando olhos', '😯': 'surpreso', '😦': 'surpreso triste', '😧': 'angustiado', '😮': 'boca aberta', '😲': 'chocado', '🥱': 'bocejando cansado', '😴': 'dormindo', '🤤': 'babando', '😪': 'sonolento', '😵': 'tonto', '🤐': 'boca fechada segredo', '🥴': 'bêbado tonto', '🤢': 'enjoado', '🤮': 'vomitando', '🤧': 'espirrando resfriado', '😷': 'máscara doente', '🤒': 'termômetro doente', '🤕': 'band-aid machucado', '🤑': 'dinheiro rico', '🤠': 'caubói', '😈': 'diabinho', '👿': 'diabo', '👹': 'ogro', '👺': 'duende', '🤡': 'palhaço', '💩': 'cocô', '👻': 'fantasma', '💀': 'caveira', '☠️': 'caveira ossos', '👽': 'alienígena', '👾': 'monstro jogo', '🤖': 'robô', '🎃': 'abóbora halloween',
    '❤️': 'coração amor', '🧡': 'coração laranja', '💛': 'coração amarelo', '💚': 'coração verde', '💙': 'coração azul', '💜': 'coração roxo', '🖤': 'coração preto', '🤍': 'coração branco', '🤎': 'coração marrom', '💔': 'coração partido', '❣️': 'exclamação coração', '💕': 'dois corações', '💞': 'corações girando', '💓': 'coração batendo', '💗': 'coração crescendo', '💖': 'coração brilhando', '💘': 'coração flecha', '💝': 'coração laço', '💟': 'coração decorativo', '♥️': 'coração naipe', '💌': 'carta amor', '💋': 'beijo batom',
    '👋': 'tchau acenando', '🤚': 'mão levantada', '🖐️': 'mão aberta', '✋': 'pare mão', '🖖': 'saudação vulcana', '👌': 'ok perfeito', '🤌': 'gesto italiano', '🤏': 'pouco pequeno', '✌️': 'paz vitória', '🤞': 'dedos cruzados sorte', '🤟': 'te amo', '🤘': 'rock chifres', '🤙': 'ligar', '👈': 'esquerda', '👉': 'direita', '👆': 'para cima', '👇': 'para baixo', '☝️': 'um acima', '👍': 'joia gostei', '👎': 'não gostei', '✊': 'punho fechado', '👊': 'soco cumprimento', '🤛': 'soco esquerda', '🤜': 'soco direita', '👏': 'palmas aplauso', '🙌': 'mãos para cima comemoração', '👐': 'mãos abertas', '🤲': 'mãos para cima juntas', '🤝': 'aperto de mão acordo', '🙏': 'oração por favor', '✍️': 'escrevendo', '💅': 'unha esmalte', '🤳': 'selfie',
    '🐶': 'cachorro', '🐱': 'gato', '🐭': 'rato', '🐹': 'hamster', '🐰': 'coelho', '🦊': 'raposa', '🐻': 'urso', '🐼': 'panda', '🐨': 'coala', '🐯': 'tigre', '🦁': 'leão', '🐮': 'vaca', '🐷': 'porco', '🐸': 'sapo', '🐵': 'macaco', '🙈': 'macaco tapa olhos', '🙉': 'macaco tapa ouvidos', '🙊': 'macaco tapa boca', '🐒': 'macaco', '🐔': 'galinha', '🐧': 'pinguim', '🐦': 'pássaro', '🐤': 'pintinho', '🐣': 'pintinho saindo ovo', '🐥': 'pintinho frente', '🦆': 'pato', '🦅': 'águia', '🦉': 'coruja', '🦇': 'morcego', '🐺': 'lobo', '🐗': 'javali', '🐴': 'cavalo', '🦄': 'unicórnio', '🐝': 'abelha', '🐛': 'lagarta', '🦋': 'borboleta', '🐌': 'caracol', '🐞': 'joaninha', '🐜': 'formiga', '🦟': 'mosquito', '🦗': 'grilo', '🕷️': 'aranha', '🦂': 'escorpião', '🐢': 'tartaruga', '🐍': 'cobra', '🦎': 'lagarto', '🦖': 'tiranossauro', '🦕': 'dinossauro', '🐙': 'polvo', '🦑': 'lula', '🦐': 'camarão', '🦞': 'lagosta', '🦀': 'caranguejo', '🐡': 'baiacu', '🐠': 'peixe tropical', '🐟': 'peixe', '🐬': 'golfinho', '🐳': 'baleia', '🐋': 'baleia grande', '🦈': 'tubarão', '🐊': 'crocodilo', '🐅': 'tigre', '🐆': 'leopardo', '🦓': 'zebra', '🦍': 'gorila', '🦧': 'orangotango', '🐘': 'elefante', '🦛': 'hipopótamo', '🦏': 'rinoceronte', '🐪': 'camelo', '🐫': 'camelo duas corcovas', '🦒': 'girafa', '🦘': 'canguru', '🐃': 'búfalo', '🐂': 'boi', '🐄': 'vaca', '🐎': 'cavalo corrida', '🐖': 'porco', '🐏': 'carneiro', '🐑': 'ovelha', '🦙': 'lhama', '🐐': 'cabra', '🦌': 'cervo', '🐕': 'cachorro', '🐩': 'poodle', '🦮': 'cão guia', '🐈': 'gato', '🐓': 'galo', '🦃': 'peru', '🦚': 'pavão', '🦜': 'papagaio', '🦢': 'cisne', '🦩': 'flamingo', '🐇': 'coelho', '🦝': 'guaxinim', '🦨': 'gambá', '🦡': 'texugo', '🦦': 'lontra', '🦥': 'bicho preguiça',
    '⚽': 'futebol bola', '🏀': 'basquete', '🏈': 'futebol americano', '⚾': 'beisebol', '🥎': 'softbol', '🎾': 'tênis', '🏐': 'voleibol', '🏉': 'rugby', '🥏': 'frisbee', '🎱': 'sinuca bilhar', '🪀': 'ioiô', '🏓': 'ping pong', '🏸': 'badminton', '🏒': 'hóquei gelo', '🏑': 'hóquei grama', '🥍': 'lacrosse', '🏏': 'cricket', '🥅': 'gol rede', '⛳': 'golf', '🪁': 'pipa', '🏹': 'arco flecha', '🎣': 'pesca', '🤿': 'mergulho', '🥊': 'boxe', '🥋': 'artes marciais', '🎽': 'corrida camisa', '🛹': 'skate', '🛼': 'patins', '🛷': 'trenó', '⛸️': 'patins gelo', '🥌': 'curling', '🎿': 'esqui', '⛷️': 'esquiador', '🏂': 'snowboard', '🪂': 'paraquedas', '🏋️': 'levantamento peso', '🤼': 'luta', '🤸': 'ginástica', '⛹️': 'basquete', '🤺': 'esgrima', '🤾': 'handebol', '🏌️': 'golfista', '🏇': 'cavalo corrida', '🧘': 'yoga meditação', '🏄': 'surf', '🏊': 'natação', '🤽': 'polo aquático', '🚣': 'remo', '🧗': 'escalada', '🚴': 'ciclismo', '🚵': 'mountain bike', '🎖️': 'medalha militar', '🏆': 'troféu campeão', '🏅': 'medalha esporte', '🥇': 'ouro primeiro', '🥈': 'prata segundo', '🥉': 'bronze terceiro',
    '✈️': 'avião voo', '🚗': 'carro', '🚕': 'táxi', '🚙': 'suv', '🚌': 'ônibus', '🚎': 'trólebus', '🏎️': 'carro corrida', '🚓': 'polícia', '🚑': 'ambulância', '🚒': 'bombeiro', '🚐': 'van', '🚚': 'caminhão', '🚛': 'caminhão grande', '🚜': 'trator', '🛴': 'patinete', '🚲': 'bicicleta', '🛵': 'motoneta', '🏍️': 'motocicleta', '🛺': 'rickshaw', '🚨': 'sirene polícia', '🚔': 'carro polícia', '🚍': 'ônibus frente', '🚘': 'carro frente', '🚖': 'táxi frente', '🚡': 'teleférico', '🚠': 'bondinho', '🚟': 'monotrilho', '🚃': 'vagão trem', '🚋': 'bonde', '🚞': 'trem montanha', '🚝': 'trem leve', '🚄': 'trem rápido', '🚅': 'trem bala', '🚈': 'trem leve urbano', '🚂': 'locomotiva', '🚆': 'trem', '🚇': 'metrô', '🚊': 'bonde', '🚉': 'estação', '🛫': 'decolagem', '🛬': 'pouso', '🛩️': 'avião pequeno', '💺': 'assento', '🛰️': 'satélite', '🚀': 'foguete', '🛸': 'disco voador ovni', '🚁': 'helicóptero', '🛶': 'canoa', '⛵': 'vela barco', '🚤': 'lancha', '🛥️': 'iate', '🛳️': 'navio passageiro', '⛴️': 'balsa', '🚢': 'navio', '⚓': 'âncora', '⛽': 'combustível gasolina', '🚧': 'obras construção', '🚦': 'semáforo', '🚥': 'semáforo horizontal', '🚏': 'ponto ônibus', '🗺️': 'mapa', '🗿': 'moai', '🗽': 'estátua liberdade', '🗼': 'torre tokyo', '🏰': 'castelo', '🏯': 'castelo japonês', '🏟️': 'estádio', '🎡': 'roda gigante', '🎢': 'montanha russa', '🎠': 'carrossel', '⛲': 'fonte', '⛱️': 'guarda sol praia', '🏖️': 'praia', '🏝️': 'ilha', '🏜️': 'deserto', '🌋': 'vulcão', '⛰️': 'montanha', '🏔️': 'montanha neve', '🗻': 'monte fuji', '🏕️': 'acampamento', '⛺': 'tenda', '🏠': 'casa', '🏡': 'casa jardim', '🏘️': 'casas', '🏚️': 'casa abandonada', '🏗️': 'construção', '🏭': 'fábrica', '🏢': 'prédio escritório', '🏬': 'shopping', '🏣': 'correios', '🏤': 'correios japonês', '🏥': 'hospital', '🏦': 'banco', '🏨': 'hotel', '🏪': 'conveniência', '🏫': 'escola', '🏩': 'motel', '💒': 'casamento igreja', '🏛️': 'prédio governo', '⛪': 'igreja', '🕌': 'mesquita', '🕍': 'sinagoga', '🛕': 'templo hindu', '🕋': 'kaaba', '⛩️': 'templo shinto', '🛤️': 'trilho trem', '🛣️': 'estrada',
    '💻': 'computador notebook', '📱': 'celular smartphone', '📲': 'celular seta', '☎️': 'telefone', '📞': 'telefone fio', '📟': 'pager', '📠': 'fax', '🔋': 'bateria', '🔌': 'tomada', '🖥️': 'computador desktop', '🖨️': 'impressora', '⌨️': 'teclado', '🖱️': 'mouse', '🖲️': 'trackball', '💽': 'minidisc', '💾': 'disquete', '💿': 'cd', '📀': 'dvd', '🧮': 'ábaco', '🎥': 'câmera vídeo', '🎞️': 'filme', '📽️': 'projetor', '🎬': 'claquete', '📺': 'televisão', '📷': 'câmera foto', '📸': 'câmera flash', '📹': 'videocâmera', '📼': 'videocassete', '🔍': 'lupa esquerda', '🔎': 'lupa direita', '📡': 'antena', '🛰️': 'satélite', '🚀': 'foguete', '🛸': 'ovni', '🤖': 'robô', '🧠': 'cérebro', '👾': 'alienígena jogo', '🎮': 'videogame', '🕹️': 'joystick', '🎰': 'caça níquel', '🎲': 'dado', '🧩': 'quebra cabeça', '🧬': 'dna', '🔬': 'microscópio', '🔭': 'telescópio',
    '🎵': 'nota musical', '🎶': 'notas musicais', '🎼': 'partitura', '🎹': 'piano teclado', '🥁': 'bateria', '🪘': 'tambor', '🎷': 'saxofone', '🎺': 'trompete', '🪗': 'acordeão', '🎸': 'guitarra', '🪕': 'banjo violino', '🎻': 'violino', '🎤': 'microfone', '🎧': 'fone ouvido', '📻': 'rádio', '🎚️': 'controle volume', '🎛️': 'controle knob', '🔔': 'sino', '🔕': 'sino mudo', '📯': 'corneta',
    '⚠️': 'alerta perigo', '🚸': 'crianças cruzamento', '⛔': 'proibido', '🚫': 'proibido entrada', '🚳': 'proibido bicicleta', '🚭': 'proibido fumar', '🚯': 'proibido lixo', '🚱': 'água não potável', '🚷': 'proibido pedestres', '📵': 'proibido celular', '🔞': 'maior 18', '☢️': 'radioativo', '☣️': 'perigo biológico', '⬆️': 'seta cima', '↗️': 'seta diagonal cima direita', '➡️': 'seta direita', '↘️': 'seta diagonal baixo direita', '⬇️': 'seta baixo', '↙️': 'seta diagonal baixo esquerda', '⬅️': 'seta esquerda', '↖️': 'seta diagonal cima esquerda', '↕️': 'seta cima baixo', '↔️': 'seta esquerda direita', '↩️': 'seta volta', '↪️': 'seta vai', '⤴️': 'seta curva cima', '⤵️': 'seta curva baixo', '🔃': 'setas sentido horário', '🔄': 'setas anti-horário', '🔙': 'voltar', '🔚': 'fim', '🔛': 'ligado', '🔜': 'em breve', '🔝': 'topo', '🛐': 'lugar oração', '⚛️': 'átomo', '🕉️': 'om', '✡️': 'estrela david', '☸️': 'roda dharma', '☯️': 'yin yang', '✝️': 'cruz', '☦️': 'cruz ortodoxa', '☪️': 'lua estrela islã', '☮️': 'paz', '🕎': 'menorá', '🔯': 'estrela seis pontas', '♈': 'áries', '♉': 'touro', '♊': 'gêmeos', '♋': 'câncer', '♌': 'leão', '♍': 'virgem', '♎': 'libra', '♏': 'escorpião', '♐': 'sagitário', '♑': 'capricórnio', '♒': 'aquário', '♓': 'peixes', '⛎': 'ofiúco', '🔀': 'embaralhar', '🔁': 'repetir', '🔂': 'repetir uma', '▶️': 'play', '⏩': 'avançar rápido', '⏭️': 'próxima faixa', '⏯️': 'play pause', '◀️': 'voltar', '⏪': 'voltar rápido', '⏮️': 'faixa anterior', '🔼': 'botão cima', '⏫': 'botão cima rápido', '🔽': 'botão baixo', '⏬': 'botão baixo rápido', '⏸️': 'pause', '⏹️': 'stop', '⏺️': 'gravar', '⏏️': 'ejetar', '🎦': 'cinema', '🔅': 'brilho baixo', '🔆': 'brilho alto', '📶': 'sinal', '📳': 'vibração', '📴': 'desligado', '♀️': 'feminino', '♂️': 'masculino', '⚕️': 'saúde medicina', '♾️': 'infinito', '♻️': 'reciclagem', '⚜️': 'flor de lis', '🔱': 'tridente', '📛': 'nome crachá', '🔰': 'iniciante', '⭕': 'círculo vermelho', '✅': 'check verde', '☑️': 'check caixa', '✔️': 'check', '✖️': 'x vermelho', '❌': 'x', '❎': 'x botão', '➕': 'mais', '➖': 'menos', '➗': 'divisão', '➰': 'laço', '➿': 'laço duplo', '〽️': 'parte alternar', '✳️': 'asterisco', '✴️': 'estrela oito pontas', '❇️': 'brilho', '‼️': 'exclamação dupla', '⁉️': 'exclamação interrogação', '❓': 'interrogação', '❔': 'interrogação branco', '❕': 'exclamação', '❗': 'exclamação vermelho', '〰️': 'traço', '©️': 'copyright', '®️': 'registrado', '™️': 'marca', '#️⃣': 'hashtag', '*️⃣': 'asterisco tecla', '0️⃣': 'zero', '1️⃣': 'um', '2️⃣': 'dois', '3️⃣': 'três', '4️⃣': 'quatro', '5️⃣': 'cinco', '6️⃣': 'seis', '7️⃣': 'sete', '8️⃣': 'oito', '9️⃣': 'nove', '🔟': 'dez', '🔴': 'círculo vermelho', '🟠': 'círculo laranja', '🟡': 'círculo amarelo', '🟢': 'círculo verde', '🔵': 'círculo azul', '🟣': 'círculo roxo', '🟤': 'círculo marrom', '⚫': 'círculo preto', '⚪': 'círculo branco', '🟥': 'quadrado vermelho', '🟧': 'quadrado laranja', '🟨': 'quadrado amarelo', '🟩': 'quadrado verde', '🟦': 'quadrado azul', '🟪': 'quadrado roxo', '🟫': 'quadrado marrom', '⬛': 'quadrado preto', '⬜': 'quadrado branco', '🔶': 'losango laranja', '🔷': 'losango azul', '🔸': 'losango pequeno laranja', '🔹': 'losango pequeno azul', '🔺': 'triângulo vermelho', '🔻': 'triângulo invertido', '💠': 'losango azul', '🔘': 'botão radio', '🔳': 'botão branco', '🔲': 'botão preto',
    '🏳️': 'bandeira branca', '🏳️‍🌈': 'bandeira arco-íris lgbt', '🏳️‍⚧️': 'bandeira trans', '🏴': 'bandeira preta', '🏴‍☠️': 'bandeira pirata', '🏁': 'bandeira xadrez', '🚩': 'bandeira triangular', '🎌': 'bandeira japão', '🇧🇷': 'brasil brasileira', '🇺🇸': 'estados unidos eua', '🇬🇧': 'inglaterra reino unido', '🇦🇷': 'argentina', '🇵🇹': 'portugal', '🇪🇸': 'espanha', '🇫🇷': 'frança', '🇩🇪': 'alemanha', '🇮🇹': 'itália', '🇯🇵': 'japão', '🇨🇳': 'china', '🇰🇷': 'coreia sul', '🇲🇽': 'méxico', '🇨🇦': 'canadá', '🇦🇺': 'austrália', '🇮🇳': 'índia', '🇷🇺': 'rússia', '🇺🇦': 'ucrânia'
};

// ============================================
// 🔄 BACKUP AUTOMÁTICO - FUNÇÕES ADICIONADAS
// ============================================

PopupManager.prototype.setupAutoBackup = async function () {
    try {
        // Buscar configuração atual ou usar padrão
        const data = await chrome.storage.local.get(['autoBackupConfig']);
        const config = data.autoBackupConfig || {
            enabled: true,
            frequency: 'weekly',
            dayOfWeek: 1,
            time: '09:00',
            customDays: []
        };

        // Configurar UI
        this.setupAutoBackupUI(config);

        // Notificar background sobre a configuração
        await chrome.runtime.sendMessage({
            action: 'updateAutoBackupConfig',
            config: config
        });
    } catch (error) {
        console.error('setupAutoBackup error:', error);
    }
};

PopupManager.prototype.setupAutoBackupUI = function (config) {
    const enabledCheckbox = document.getElementById('autoBackupEnabled');
    const frequencySelect = document.getElementById('autoBackupFrequency');
    const dayOfWeekSelect = document.getElementById('autoBackupDayOfWeek');
    const timeInput = document.getElementById('autoBackupTime');
    const statusBadge = document.getElementById('autoBackupStatus');
    const weeklyContainer = document.getElementById('weeklyDayContainer');
    const customContainer = document.getElementById('customDaysContainer');

    // Definir valores
    if (enabledCheckbox) enabledCheckbox.checked = config.enabled !== false;
    if (frequencySelect) frequencySelect.value = config.frequency || 'weekly';
    if (dayOfWeekSelect) dayOfWeekSelect.value = String(config.dayOfWeek !== undefined ? config.dayOfWeek : 1);
    if (timeInput) timeInput.value = config.time || '09:00';

    // Atualizar badge de status
    if (statusBadge) {
        if (config.enabled !== false) {
            statusBadge.textContent = 'ON';
            statusBadge.style.background = '#20C997';
        } else {
            statusBadge.textContent = 'OFF';
            statusBadge.style.background = '#dc3545';
        }
    }

    // Atualizar visibilidade dos containers
    this.updateAutoBackupVisibility(config.frequency, weeklyContainer, customContainer);

    // Guardar referência aos dias customizados
    this.currentCustomDays = config.customDays || [];

    // Gerar grid de dias customizados
    this.generateCustomDaysGrid(this.currentCustomDays);

    // Event listeners
    if (enabledCheckbox) {
        enabledCheckbox.addEventListener('change', () => this.saveAutoBackupConfig());
    }
    if (frequencySelect) {
        frequencySelect.addEventListener('change', (e) => {
            this.updateAutoBackupVisibility(e.target.value, weeklyContainer, customContainer);
            this.saveAutoBackupConfig();
        });
    }
    if (dayOfWeekSelect) dayOfWeekSelect.addEventListener('change', () => this.saveAutoBackupConfig());
    if (timeInput) timeInput.addEventListener('change', () => this.saveAutoBackupConfig());

    // Carregar lista de backups automáticos
    this.loadAutoBackupsList();
};

PopupManager.prototype.updateAutoBackupVisibility = function (frequency, weeklyContainer, customContainer) {
    if (weeklyContainer) {
        weeklyContainer.style.display = frequency === 'weekly' ? 'block' : 'none';
    }
    if (customContainer) {
        customContainer.style.display = frequency === 'custom' ? 'block' : 'none';
    }
};

PopupManager.prototype.generateCustomDaysGrid = function (selectedDays) {
    const container = document.getElementById('customDaysGrid');
    if (!container) return;

    container.innerHTML = '';
    for (let day = 1; day <= 31; day++) {
        const dayBtn = document.createElement('button');
        dayBtn.type = 'button';
        dayBtn.textContent = day;
        const isSelected = selectedDays.includes(day);
        dayBtn.style.cssText = `
            padding: 4px;
            font-size: 10px;
            border: 1px solid var(--border);
            border-radius: 4px;
            background: ${isSelected ? 'var(--primary)' : 'transparent'};
            color: ${isSelected ? 'white' : 'var(--text)'};
            cursor: pointer;
        `;
        dayBtn.addEventListener('click', () => {
            const idx = selectedDays.indexOf(day);
            if (idx > -1) {
                selectedDays.splice(idx, 1);
            } else {
                selectedDays.push(day);
                selectedDays.sort((a, b) => a - b);
            }
            // Atualizar referência global
            this.currentCustomDays = selectedDays;
            this.generateCustomDaysGrid(selectedDays);
            this.saveAutoBackupConfig();
        });
        container.appendChild(dayBtn);
    }
};

PopupManager.prototype.saveAutoBackupConfig = async function () {
    try {
        const enabledCheckbox = document.getElementById('autoBackupEnabled');
        const frequencySelect = document.getElementById('autoBackupFrequency');
        const dayOfWeekSelect = document.getElementById('autoBackupDayOfWeek');
        const timeInput = document.getElementById('autoBackupTime');
        const statusBadge = document.getElementById('autoBackupStatus');

        const config = {
            enabled: enabledCheckbox ? enabledCheckbox.checked : true,
            frequency: frequencySelect ? frequencySelect.value : 'weekly',
            dayOfWeek: dayOfWeekSelect ? parseInt(dayOfWeekSelect.value) : 1,
            time: timeInput ? timeInput.value : '09:00',
            customDays: this.currentCustomDays || []
        };

        // Atualizar badge
        if (statusBadge) {
            if (config.enabled) {
                statusBadge.textContent = 'ON';
                statusBadge.style.background = '#20C997';
            } else {
                statusBadge.textContent = 'OFF';
                statusBadge.style.background = '#dc3545';
            }
        }

        // Salvar configuração
        await chrome.storage.local.set({ autoBackupConfig: config });

        // Notificar background para reagendar
        await chrome.runtime.sendMessage({
            action: 'updateAutoBackupConfig',
            config: config
        });

        console.log('Configuração de backup automático salva:', config);
    } catch (error) {
        console.error('saveAutoBackupConfig error:', error);
    }
};

PopupManager.prototype.loadAutoBackupsList = async function () {
    try {
        const container = document.getElementById('autoBackupsList');
        if (!container) return;

        const data = await chrome.storage.local.get(['autoBackups']);
        const autoBackups = data.autoBackups || [];

        if (autoBackups.length === 0) {
            container.innerHTML = `
                <div style="font-size: 10px; color: var(--text-muted); text-align: center; padding: 10px;">
                    Nenhum backup automático ainda
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div style="font-size: 10px; font-weight: 600; color: var(--text); margin-bottom: 6px;">
                📋 Backups Automáticos (${autoBackups.length}/7)
            </div>
        `;

        autoBackups.forEach((backup, idx) => {
            const date = new Date(backup.timestamp);
            const item = document.createElement('div');
            item.style.cssText = `
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 8px;
                background: rgba(0,0,0,0.2);
                border-radius: 6px;
                margin-bottom: 6px;
                font-size: 10px;
            `;
            item.innerHTML = `
                <div>
                    <div style="font-weight: 600; color: var(--text);">${backup.name}</div>
                    <div style="color: var(--text-muted);">${backup.stats.totalSnippets} promptos</div>
                </div>
                <button class="restore-auto-backup" data-idx="${idx}" style="
                    padding: 4px 10px;
                    font-size: 9px;
                    background: var(--primary);
                    color: white;
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                ">Restaurar</button>
            `;
            container.appendChild(item);
        });

        // Event listeners para botões de restaurar
        container.querySelectorAll('.restore-auto-backup').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const idx = parseInt(e.target.dataset.idx);
                await this.restoreAutoBackup(idx);
            });
        });

    } catch (error) {
        console.error('loadAutoBackupsList error:', error);
    }
};

PopupManager.prototype.restoreAutoBackup = async function (index) {
    try {
        const data = await chrome.storage.local.get(['autoBackups']);
        const autoBackups = data.autoBackups || [];

        if (!autoBackups[index]) {
            this.showAlert('Backup não encontrado!', 'error');
            return;
        }

        const backup = autoBackups[index];
        const confirmRestore = confirm(
            `Restaurar backup de ${new Date(backup.timestamp).toLocaleString()}?\n\n` +
            `Isso substituirá todos os promptos atuais.`
        );

        if (!confirmRestore) return;

        // Restaurar dados
        this.snippets = backup.data.snippets || {};
        this.expansionCount = backup.data.expansionCount || 0;
        this.charsSaved = backup.data.charsSaved || 0;

        await this.saveData();
        this.updateUI();

        this.showAlert('Backup automático restaurado!', 'success');
        console.log('Auto backup restaurado:', backup.id);

    } catch (error) {
        console.error('restoreAutoBackup error:', error);
        this.showAlert('Erro ao restaurar backup!', 'error');
    }
};

class EmojiPicker {
    constructor() {
        this.c = 'recent';
        this.s = '';
        this.m = null;
        this.o = null;
        this.g = null;
        this.q = null;
        this.cg = {};
        this.co = [];
        this.hc = [];
        this.rc = {};
        this.d = null;
        this.recent = [];
        this.maxRecent = 24;
    }

    async i() {
        this.m = document.getElementById('emojiPickerModal');
        this.o = document.getElementById('emojiPickerOverlay');
        this.g = document.getElementById('emojiPickerGrid');
        if (!this.m) return;
        await this.lc();
        this.se();
        this.sg();
        this.rg();
    }

    sq(q) { this.q = q; }

    async lc() {
        try {
            let d = null;
            if (typeof chrome !== 'undefined' && chrome.storage) {
                const r = await chrome.storage.local.get(['emojiCustomGroups', 'emojiCategoryOrder', 'emojiHiddenCategories', 'emojiRenamedCategories', 'emojiRecent']);
                d = {
                    g: r.emojiCustomGroups,
                    o: r.emojiCategoryOrder,
                    h: r.emojiHiddenCategories,
                    r: r.emojiRenamedCategories,
                    recent: r.emojiRecent
                };
            } else {
                d = {
                    g: JSON.parse(localStorage.getItem('emojiCustomGroups') || '{}'),
                    o: JSON.parse(localStorage.getItem('emojiCategoryOrder') || '[]'),
                    h: JSON.parse(localStorage.getItem('emojiHiddenCategories') || '[]'),
                    r: JSON.parse(localStorage.getItem('emojiRenamedCategories') || '{}'),
                    recent: JSON.parse(localStorage.getItem('emojiRecent') || '[]')
                };
            }
            if (d.g) this.cg = d.g;
            if (d.o) this.co = d.o;
            if (d.h) this.hc = d.h;
            if (d.r) this.rc = d.r;
            if (d.recent) this.recent = d.recent;
            // Atualiza categoria de recentes
            EMOJI_DATA.recent.e = this.recent;
            // Migração: garante que o grupo 'escritorio' fique logo após 'recent' na ordem persistida (executa uma única vez)
            if (this.co.length > 0 && !this.co.includes('escritorio')) {
                const ri = this.co.indexOf('recent');
                if (ri === -1) {
                    this.co.unshift('escritorio');
                } else {
                    this.co.splice(ri + 1, 0, 'escritorio');
                }
                await this.sc();
            }
        } catch (e) { }
    }

    async sc() {
        try {
            const d = {
                emojiCustomGroups: this.cg,
                emojiCategoryOrder: this.co,
                emojiHiddenCategories: this.hc,
                emojiRenamedCategories: this.rc,
                emojiRecent: this.recent
            };
            if (typeof chrome !== 'undefined' && chrome.storage) {
                await chrome.storage.local.set(d);
            } else {
                localStorage.setItem('emojiCustomGroups', JSON.stringify(this.cg));
                localStorage.setItem('emojiCategoryOrder', JSON.stringify(this.co));
                localStorage.setItem('emojiHiddenCategories', JSON.stringify(this.hc));
                localStorage.setItem('emojiRenamedCategories', JSON.stringify(this.rc));
                localStorage.setItem('emojiRecent', JSON.stringify(this.recent));
            }
        } catch (e) { }
    }

    ga() { return { ...EMOJI_DATA, ...this.cg }; }

    gv() {
        const a = this.ga();
        const v = {};
        Object.keys(a).forEach(k => {
            if (!this.hc.includes(k)) v[k] = a[k];
        });
        return v;
    }

    go() {
        const v = Object.keys(this.gv());
        // Sempre mostrar recentes primeiro se tiver emojis
        if (this.recent.length > 0 && v.includes('recent')) {
            v.splice(v.indexOf('recent'), 1);
            v.unshift('recent');
        }
        if (!this.co?.length) return v;
        const ordem = [...this.co.filter(k => v.includes(k)), ...v.filter(k => !this.co.includes(k))];
        // Quem já tinha ordem salva não a vê esquecida no fim: entra após Recentes/Escritório
        if (v.includes('animados') && !this.co.includes('animados')) {
            ordem.splice(ordem.indexOf('animados'), 1);
            ordem.splice(Math.max(ordem.indexOf('recent'), ordem.indexOf('escritorio')) + 1, 0, 'animados');
        }
        return ordem;
    }

    gn(k) { return this.rc[k] || this.cg[k]?.n || EMOJI_DATA[k]?.n || k; }
    gi(k) { return this.cg[k]?.i || EMOJI_DATA[k]?.i || '📁'; }

    ge(k) {
        if (k === 'recent') {
            return this.recent.length > 0 ? this.recent : [];
        }
        if (this.cg[k]) {
            const e = this.cg[k].e;
            return typeof e === 'string' ? [...e] : e;
        }
        return EMOJI_DATA[k]?.e || [];
    }

    rcb() {
        const c = document.querySelector('.emoji-categories');
        if (!c) return;
        c.innerHTML = '';
        this.go().forEach(k => {
            const d = !!EMOJI_DATA[k];
            const n = this.gn(k);
            const i = this.gi(k);
            const a = k === this.c;
            const b = document.createElement('button');
            b.className = 'emoji-cat-btn' + (a ? ' active' : '');
            b.dataset.cat = k;
            b.title = n;
            b.innerHTML = i + '<span class="cat-label">' + n + '</span>';
            c.appendChild(b);
        });
        c.querySelectorAll('.emoji-cat-btn').forEach(b => {
            b.addEventListener('click', e => {
                c.querySelectorAll('.emoji-cat-btn').forEach(x => x.classList.remove('active'));
                e.target.closest('.emoji-cat-btn').classList.add('active');
                this.c = e.target.closest('.emoji-cat-btn').dataset.cat;
                this.s = '';
                document.getElementById('emojiSearch').value = '';
                this.rg();
            });
        });
    }

    se() {
        const t = document.getElementById('emojiPickerTrigger');
        if (t) t.addEventListener('click', () => this.o_());
        const c = document.getElementById('closeEmojiPicker');
        if (c) c.addEventListener('click', () => this.c_());
        if (this.o) this.o.addEventListener('click', () => this.c_());
        const s = document.getElementById('emojiSearch');
        if (s) s.addEventListener('input', e => {
            this.s = e.target.value.toLowerCase();
            this.rg();
        });
        // Captura: fecha só o seletor, sem o Esc chegar ao editor ou ao popup do Chrome
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && this.i_()) {
                e.preventDefault();
                e.stopImmediatePropagation();
                this.c_();
            }
        }, true);
    }

    sg() {
        const m = document.getElementById('manageEmojiGroupsBtn');
        if (m) m.addEventListener('click', () => { this.c_(); this.og(); });
        const c = document.getElementById('closeEmojiGroups');
        if (c) c.addEventListener('click', () => this.cg_());
        const o = document.getElementById('emojiGroupsOverlay');
        if (o) o.addEventListener('click', () => this.cg_());
        const s = document.getElementById('saveEmojiGroupBtn');
        if (s) s.addEventListener('click', () => this.sng());
        const r = document.getElementById('resetEmojiGroupsBtn');
        if (r) r.addEventListener('click', () => this.ra());
        const x = document.getElementById('exportEmojiGroupsBtn');
        if (x) x.addEventListener('click', () => this.eg());
        const i = document.getElementById('importEmojiGroupsBtn');
        const f = document.getElementById('importEmojiGroupsFile');
        if (i && f) {
            i.addEventListener('click', () => f.click());
            f.addEventListener('change', e => this.ig(e));
        }
    }

    og() {
        const m = document.getElementById('emojiGroupsModal');
        if (m) {
            m.style.display = 'flex';
            this.rgl();
            this.sd();
        }
    }

    cg_() {
        const m = document.getElementById('emojiGroupsModal');
        if (m) m.style.display = 'none';
    }

    sd() {
        const c = document.getElementById('emojiGroupsList');
        if (!c) return;
        c.querySelectorAll('.emoji-group-item:not(.hidden-group)').forEach(i => {
            i.draggable = true;
            i.addEventListener('dragstart', e => {
                this.d = i;
                i.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
            });
            i.addEventListener('dragend', () => {
                i.classList.remove('dragging');
                this.d = null;
                this.sno();
            });
            i.addEventListener('dragover', e => {
                e.preventDefault();
                if (i === this.d) return;
                const r = i.getBoundingClientRect();
                i.classList.toggle('drag-over-top', e.clientY < r.top + r.height / 2);
                i.classList.toggle('drag-over-bottom', e.clientY >= r.top + r.height / 2);
            });
            i.addEventListener('dragleave', () => i.classList.remove('drag-over-top', 'drag-over-bottom'));
            i.addEventListener('drop', e => {
                e.preventDefault();
                i.classList.remove('drag-over-top', 'drag-over-bottom');
                if (!this.d || i === this.d) return;
                const r = i.getBoundingClientRect();
                if (e.clientY < r.top + r.height / 2) c.insertBefore(this.d, i);
                else c.insertBefore(this.d, i.nextSibling);
                this.sno();
            });
        });
    }

    sno() {
        const c = document.getElementById('emojiGroupsList');
        if (!c) return;
        this.co = Array.from(c.querySelectorAll('.emoji-group-item'))
            .filter(i => !i.classList.contains('hidden-group'))
            .map(i => i.dataset.key)
            .filter(Boolean);
        this.sc();
        this.rcb();
    }

    rgl() {
        const c = document.getElementById('emojiGroupsList');
        if (!c) return;
        c.innerHTML = '';
        const k = this.go();
        if (!k.length && !this.hc.length) {
            c.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-muted)">Nenhum grupo.</div>';
            return;
        }
        k.forEach((x, i) => {
            const d = !!EMOJI_DATA[x];
            const n = this.gn(x);
            const ic = this.gi(x);
            const e = this.ge(x);
            c.appendChild(this.cgi(x, n, ic, e, d, i, k.length));
        });
        if (this.hc.length) {
            const h = document.createElement('div');
            h.className = 'hidden-groups-header';
            h.innerHTML = '<span>🗑️ Ocultos</span>';
            c.appendChild(h);
            this.hc.forEach(x => {
                const d = !!EMOJI_DATA[x];
                const g = d ? EMOJI_DATA[x] : this.cg[x];
                if (!g) return;
                c.appendChild(this.cgi(x, this.rc[x] || g.n || x, d ? g.i : (g.i || '📁'), d ? g.e : (g.e || []), d, -1, 0, true));
            });
        }
    }

    cgi(k, n, i, e, d, ix, t, h = false) {
        const x = document.createElement('div');
        x.className = 'emoji-group-item' + (h ? ' hidden-group' : '');
        x.dataset.key = k;
        x.draggable = !h;
        const ep = Array.isArray(e) ? e.slice(0, 10).join('') : e?.substring(0, 20) || '';
        const tl = d ? '<span class="group-type">Padrão</span>' : '<span class="group-type custom">Custom</span>';
        const oc = !h && t > 1 ? '<div class="order-controls"><button class="btn-move" data-dir="up" ' + (ix === 0 ? 'disabled' : '') + '>⬆️</button><button class="btn-move" data-dir="down" ' + (ix === t - 1 ? 'disabled' : '') + '>⬇️</button></div>' : '';
        x.innerHTML = '<div class="drag-handle" title="Arrastar">⋮⋮</div><div class="emoji-group-icon">' + i + '</div><div class="emoji-group-info"><div class="emoji-group-name">' + n + ' ' + tl + '</div><div class="emoji-group-preview">' + ep + (e.length > 10 ? '...' : '') + '</div></div>' + oc + '<div class="emoji-group-actions"><button class="btn-edit" title="Renomear">✏️</button><button class="btn-' + (h ? 'restore' : 'hide') + '" title="' + (h ? 'Restaurar' : 'Ocultar') + '">' + (h ? '👁️' : '🙈') + '</button><button class="btn-delete" title="' + (d ? 'Resetar' : 'Excluir') + '">' + (d ? '↩️' : '🗑️') + '</button></div>';
        x.querySelector('.btn-edit').addEventListener('click', () => {
            const nn = prompt('Novo nome:', n);
            if (nn?.trim()) {
                this.rc[k] = nn.trim();
                this.sc();
                this.rgl();
                this.sd();
                this.rcb();
            }
        });
        const hb = x.querySelector(h ? '.btn-restore' : '.btn-hide');
        if (hb) hb.addEventListener('click', async () => {
            if (h) this.hc = this.hc.filter(y => y !== k);
            else this.hc.push(k);
            await this.sc();
            this.rgl();
            this.sd();
            this.rcb();
        });
        x.querySelector('.btn-delete').addEventListener('click', async () => {
            if (d) {
                if (confirm('Resetar "' + n + '"?')) {
                    delete this.rc[k];
                    this.hc = this.hc.filter(y => y !== k);
                    await this.sc();
                    this.rgl();
                    this.sd();
                    this.rcb();
                }
            } else {
                if (confirm('Excluir "' + n + '"?')) {
                    delete this.cg[k];
                    this.co = this.co.filter(y => y !== k);
                    this.hc = this.hc.filter(y => y !== k);
                    delete this.rc[k];
                    await this.sc();
                    this.rgl();
                    this.sd();
                    this.rcb();
                }
            }
        });
        if (!h) x.querySelectorAll('.btn-move').forEach(b => b.addEventListener('click', () => {
            const dr = b.dataset.dir;
            const ct = document.getElementById('emojiGroupsList');
            if (dr === 'up' && x.previousElementSibling && !x.previousElementSibling.classList.contains('hidden-groups-header')) ct.insertBefore(x, x.previousElementSibling);
            else if (dr === 'down' && x.nextElementSibling) ct.insertBefore(x.nextElementSibling, x);
            this.sno();
            this.rgl();
            this.sd();
        }));
        return x;
    }

    sng() {
        const n = document.getElementById('newEmojiGroupName').value.trim();
        const i = document.getElementById('newEmojiGroupIcon').value.trim() || '💼';
        const e = document.getElementById('newEmojiGroupEmojis').value.trim();
        if (!n) { alert('Digite um nome'); return; }
        if (!e) { alert('Adicione emojis'); return; }
        const k = 'custom_' + Date.now();
        this.cg[k] = { n, i, e };
        this.co.push(k);
        this.sc();
        this.rgl();
        this.sd();
        this.rcb();
        document.getElementById('newEmojiGroupName').value = '';
        document.getElementById('newEmojiGroupIcon').value = '💼';
        document.getElementById('newEmojiGroupEmojis').value = '';
    }

    async ra() {
        if (!confirm('Resetar TUDO?')) return;
        this.cg = {};
        this.co = [];
        this.hc = [];
        this.rc = {};
        this.recent = [];
        EMOJI_DATA.recent.e = [];
        await this.sc();
        this.rgl();
        this.sd();
        this.rcb();
        alert('Resetado!');
    }

    eg() {
        const d = { cg: this.cg, co: this.co, hc: this.hc, rc: this.rc, recent: this.recent, at: new Date().toISOString() };
        const b = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
        const u = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = u;
        a.download = 'emoji-config-' + new Date().toISOString().split('T')[0] + '.json';
        a.click();
        URL.revokeObjectURL(u);
    }

    async ig(ev) {
        const f = ev.target.files[0];
        if (!f) return;
        try {
            const i = JSON.parse(await f.text());
            let c = 0;
            if (i.cg) Object.entries(i.cg).forEach(([_, g]) => {
                if (g.n && g.e) {
                    this.cg['custom_' + Date.now() + '_' + c] = g;
                    c++;
                }
            });
            if (i.rc) this.rc = { ...this.rc, ...i.rc };
            if (i.recent) this.recent = i.recent;
            await this.sc();
            this.rgl();
            this.sd();
            this.rcb();
            alert(c + ' grupo(s) importado(s)!');
        } catch (e) { alert('Erro JSON'); }
        ev.target.value = '';
    }

    async o_() {
        if (this.m) {
            this.ae = document.activeElement;
            await this.lc();
            // Sem recentes ainda: abre na primeira categoria com emojis
            if (!this.ge(this.c).length) this.c = this.go().find(k => this.ge(k).length) || this.c;
            this.s = '';
            const busca = document.getElementById('emojiSearch');
            if (busca) busca.value = '';
            this.rcb();
            this.rg();
            this.m.style.display = 'flex';
            document.getElementById('emojiSearch')?.focus();
        }
    }

    c_() { if (this.m) this.m.style.display = 'none'; }

    i_() { return this.m?.style.display === 'flex'; }

    // Busca nas categorias visíveis, sem acento: cada termo deve iniciar uma palavra
    // do nome do emoji ou da categoria (cobre grupos próprios, que não têm nomes por emoji)
    searchByName(query) {
        const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const termos = norm(query).split(/\s+/).filter(Boolean);
        if (!termos.length) return [];
        const bate = texto => {
            const palavras = norm(texto).split(/[^\p{L}\p{N}]+/u);
            return termos.every(t => palavras.some(p => p.startsWith(t)));
        };
        const porNome = [];
        const porCategoria = [];
        // Na aba Animados busca só os animados; nas demais, só os comuns
        const animados = this.c === 'animados';
        Object.keys(this.gv()).filter(k => (k === 'animados') === animados).forEach(k => {
            const categoriaBate = k !== 'recent' && bate(this.gn(k));
            this.ge(k).forEach(x => {
                if (x === query.trim() || bate(EMOJI_NAMES[x] || '')) porNome.push(x);
                else if (categoriaBate) porCategoria.push(x);
            });
        });
        return [...new Set([...porNome, ...porCategoria])];
    }

    rg() {
        if (!this.g) return;
        this.g.innerHTML = '';
        let e = [];

        if (this.s.trim()) {
            e = this.searchByName(this.s);
        } else {
            e = this.ge(this.c);
        }

        if (!e.length) {
            this.g.innerHTML = '<div class="emoji-picker-empty">Nenhum emoji encontrado</div>';
            return;
        }

        const animados = this.c === 'animados';
        if (animados) {
            const dica = document.createElement('p');
            dica.className = 'emoji-picker-hint';
            dica.textContent = window.promptoManager.t('emoji_anim_hint');
            this.g.appendChild(dica);
        }
        const semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;

        e.forEach(x => {
            const b = document.createElement('button');
            b.className = 'emoji-picker-item';
            if (animados && !semMovimento) {
                const img = document.createElement('img');
                img.src = PromptoShared.caminhoEmojiAnimado(x);
                img.alt = x;
                img.width = img.height = 32;
                b.appendChild(img);
            } else {
                b.textContent = x;
            }
            // Mostra o nome do emoji no tooltip
            const names = EMOJI_NAMES[x];
            b.title = names ? `${x} - ${names}` : 'Inserir ' + x;
            b.addEventListener('click', () => this.ie(x));
            this.g.appendChild(b);
        });
    }

    // Adiciona emoji aos recentes
    async addRecent(emoji) {
        // Remove se já existe
        this.recent = this.recent.filter(e => e !== emoji);
        // Adiciona no início
        this.recent.unshift(emoji);
        // Limita quantidade
        if (this.recent.length > this.maxRecent) {
            this.recent = this.recent.slice(0, this.maxRecent);
        }
        // Atualiza categoria
        EMOJI_DATA.recent.e = this.recent;
        await this.sc();
    }

    ie(e) {
        // Adiciona aos recentes
        if (this.c === 'animados') e = `{{emoji:${e}}}`; // content.js resolve ao expandir
        else this.addRecent(e);

        let q = this.q || window.promptoManager?.quillEditor;
        if (!q && typeof Quill !== 'undefined') {
            const ed = document.querySelector('.ql-editor');
            if (ed) {
                const el = ed.closest('[id]');
                if (el) try { q = Quill.find(el); } catch (z) { }
            }
        }
        if (q) {
            try {
                // true: devolve o foco ao editor e recupera a posição do cursor
                const r = q.getSelection(true) || { index: q.getLength() || 0 };
                q.insertText(r.index, e);
                q.setSelection(r.index + e.length);
            } catch (x) { console.error('Erro ao inserir emoji:', x); }
        } else {
            const a = this.ae;
            if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) {
                const s = a.selectionStart || 0;
                const en = a.selectionEnd || 0;
                const v = a.value || '';
                a.value = v.substring(0, s) + e + v.substring(en);
                a.setSelectionRange(s + e.length, s + e.length);
                a.focus();
            } else if (a?.isContentEditable) {
                document.execCommand('insertText', false, e);
            } else if (document.queryCommandSupported && document.queryCommandSupported('insertText')) {
                document.execCommand('insertText', false, e);
            } else {
                navigator.clipboard?.writeText(e);
            }
        }
        this.ae = null;
        this.c_();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    // Quill is lazy-loaded via loadQuillOnce() — no longer present at DOMContentLoaded.
    window.promptoManager = new PopupManager();
    window.emojiPicker = new EmojiPicker();
    window.emojiPicker.i();
});
