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
        this._quillLoading = false;
        this.currentLang = 'pt-BR';
        this.translations = typeof translations !== 'undefined' ? translations : {};
        this.currentTheme = 'dark'; // Default: Midnight
        this.geminiApiKey = '';
        this.geminiApiKey = '';
        this.geminiModel = PromptoShared.DEFAULT_GEMINI_MODEL;
        this.streakNeedsUpdate = false;
        this.streakCount = 0;

        // Dados para sugestões
        this.suggestionData = []; // Will be populated by updateSuggestionData

        requestAnimationFrame(() => requestAnimationFrame(() => this.init()));
    }

    async init() {
        console.log('PopupManager: Iniciando...');
        try {
            // Parallelize independent storage reads so they don't serialize.
            await Promise.all([
                this.migrateFromSync(),
                this.loadData(),
                this.checkAutoSwitch()
            ]);
            console.log('PopupManager: Dados carregados.');

            // Bind statically-present listeners immediately (cheap, no data needed).
            this.setupEventListeners();
            console.log('PopupManager: Event Listeners configurados.');
            this.setupLanguageAndTheme();
            console.log('PopupManager: Idioma e Tema configurados.');

            // Defer the heavy Quill construction + full UI render onto the next
            // paint frame so the dashboard shell is shown first (startup speed).
            requestAnimationFrame(() => {
                this.updateUI();
                console.log('PopupManager: UI atualizada.');
                this.setupSuggestionEvents();
                console.log('PopupManager: Sugestões configuradas.');
                // Lazy-load Quill: after first paint, during idle time.
                this._scheduleQuillLoad();
                // Pré-carrega módulos sob demanda em background (idle), para o
                // próximo clique já estar pronto — sem bloquear o render inicial.
                if (window.PromptoShared && typeof window.PromptoShared.preloadModules === 'function') {
                    window.PromptoShared.preloadModules();
                }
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

    async setupLanguageAndTheme() {
        // Load settings
        const data = await chrome.storage.local.get(['language', 'theme', 'geminiApiKey', 'geminiModel']);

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

        // Reinjetar efeitos Matrix se o tema já estiver ativo
        if (this.currentTheme === 'matrix_hacker') {
            setTimeout(() => this._injectMatrixEffects(), 300);
        }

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
                    // Skip
                } else {
                    // Se o elemento tem data-i18n, aplicamos a tradução.
                    // Se for um botão ou span que contenha outros elementos (como ícones),
                    // tentamos preservar a estrutura se possível ou apenas substituir o texto.
                    if (el.children.length === 0) {
                        el.innerHTML = dict[key];
                    } else {
                        // Se tiver filhos, procuramos um nó de texto para substituir ou adicionamos ao final
                        // Mas para simplificar e garantir o design atual:
                        el.innerHTML = dict[key];
                    }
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

        // Reset classes
        body.classList.remove('dark-theme', 'light-theme', 'lavender-theme', 'sunset-theme', 'emerald-theme', 'cyber-theme', 'rose-theme', 'synthwave-theme', 'coffee-theme', 'terminal-theme', 'platinum-theme', 'dracula-theme', 'oceanic-theme', 'vintage-theme', 'noite_iluminada-theme', 'carnaval-theme', 'bouquet-theme', 'rose_garden-theme', 'creme-theme', 'papel_algodao-theme', 'seda_perolada-theme', 'argila_branca-theme', 'linho_fino-theme', 'nevoeiro-theme', 'glass-theme');
        body.classList.add(`${this.currentTheme}-theme`);

        if (this.currentTheme === 'dark') {
            // --- MIDNIGHT DARK (Default Lua) ---
            root.style.setProperty('--bg', 'oklch(12% 0.04 260)');
            root.style.setProperty('--bg-gradient', 'radial-gradient(circle at 30% 20%, oklch(25% 0.15 260 / 0.15) 0%, transparent 50%), radial-gradient(circle at 70% 80%, oklch(20% 0.12 280 / 0.1) 0%, transparent 50%)');
            root.style.setProperty('--surface', 'oklch(20% 0.04 260 / 0.65)');
            root.style.setProperty('--surface-solid', 'oklch(18% 0.04 260)');
            root.style.setProperty('--text', 'oklch(99% 0.01 260)');
            root.style.setProperty('--text-muted', 'oklch(75% 0.02 260)');
            root.style.setProperty('--border', 'oklch(35% 0.05 260 / 0.5)');
            root.style.setProperty('--primary', 'oklch(70% 0.20 250)');
            root.style.setProperty('--primary-glow', 'oklch(70% 0.20 250 / 0.35)');
            root.style.setProperty('--accent', 'oklch(82% 0.12 200)');
            root.style.setProperty('--input-bg', 'oklch(15% 0.04 260 / 0.8)');
            root.style.setProperty('--snippet-bg', 'oklch(22% 0.05 260 / 0.4)');
            root.style.setProperty('--tag-bg', 'oklch(85% 0.15 90 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(85% 0.15 90)');
            root.style.setProperty('--glass', 'blur(20px) saturate(180%)');

        } else if (this.currentTheme === 'light') {
            // --- SNOW LIGHT ---
            root.style.setProperty('--bg', 'oklch(98% 0.01 260)');
            root.style.setProperty('--bg-gradient', 'radial-gradient(circle at top right, oklch(90% 0.05 200 / 0.3), transparent 50%), radial-gradient(circle at bottom left, oklch(95% 0.05 150 / 0.2), transparent 50%)');
            root.style.setProperty('--surface', 'oklch(100% 0 0 / 0.8)');
            root.style.setProperty('--surface-solid', 'oklch(100% 0 0)');
            root.style.setProperty('--text', 'oklch(15% 0.03 260)');
            root.style.setProperty('--text-muted', 'oklch(45% 0.02 260)');
            root.style.setProperty('--border', 'oklch(90% 0.02 260)');
            root.style.setProperty('--primary', 'oklch(60% 0.18 250)');
            root.style.setProperty('--primary-glow', 'oklch(60% 0.18 250 / 0.15)');
            root.style.setProperty('--accent', 'oklch(55% 0.20 260)');
            root.style.setProperty('--input-bg', 'oklch(99% 0 0)');
            root.style.setProperty('--snippet-bg', 'oklch(96% 0.01 260 / 0.8)');
            root.style.setProperty('--tag-bg', 'oklch(75% 0.15 90 / 0.1)');
            root.style.setProperty('--tag-text', 'oklch(65% 0.15 90)');
            root.style.setProperty('--glass', 'blur(10px) saturate(100%)');

        } else if (this.currentTheme === 'lavender') {
            // --- LAVENDER PREMIUM (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(97% 0.01 290)');
            root.style.setProperty('--sidebar-bg', 'oklch(95% 0.02 290)');
            root.style.setProperty('--surface', 'rgba(255, 255, 255, 0.7)');
            root.style.setProperty('--surface-solid', 'oklch(100% 0 0)');
            root.style.setProperty('--text', 'oklch(25% 0.06 290)');
            root.style.setProperty('--text-muted', 'oklch(50% 0.05 290)');
            root.style.setProperty('--border', 'oklch(90% 0.03 290 / 0.6)');
            root.style.setProperty('--primary', 'oklch(60% 0.15 300)'); // Stronger Lavender
            root.style.setProperty('--primary-glow', 'oklch(60% 0.15 300 / 0.25)');
            root.style.setProperty('--accent', 'oklch(70% 0.12 250)');
            root.style.setProperty('--input-bg', 'rgba(255, 255, 255, 0.9)');
            root.style.setProperty('--snippet-bg', 'oklch(96% 0.02 290 / 0.5)');
            root.style.setProperty('--tag-bg', 'oklch(60% 0.15 300 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(50% 0.12 300)');
            root.style.setProperty('--glass', 'blur(12px) saturate(180%)');

        } else if (this.currentTheme === 'sunset') {
            // --- LUXURY SUNSET (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(18% 0.04 300)');
            root.style.setProperty('--sidebar-bg', 'oklch(15% 0.04 300)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(25% 0.08 320) 0%, oklch(15% 0.04 300) 100%)');
            root.style.setProperty('--surface', 'rgba(40, 20, 50, 0.6)');
            root.style.setProperty('--surface-solid', 'oklch(22% 0.06 300)');
            root.style.setProperty('--text', 'oklch(98% 0.01 300)');
            root.style.setProperty('--text-muted', 'oklch(80% 0.05 320)');
            root.style.setProperty('--border', 'oklch(45% 0.12 330 / 0.4)');
            root.style.setProperty('--primary', 'oklch(75% 0.18 45)'); // Vibrant Sunset Orange
            root.style.setProperty('--primary-glow', 'oklch(75% 0.18 45 / 0.3)');
            root.style.setProperty('--accent', 'oklch(70% 0.25 330)'); // Magenta Spark
            root.style.setProperty('--input-bg', 'rgba(0, 0, 0, 0.3)');
            root.style.setProperty('--snippet-bg', 'oklch(28% 0.1 320 / 0.4)');
            root.style.setProperty('--tag-bg', 'oklch(75% 0.18 45 / 0.2)');
            root.style.setProperty('--tag-text', 'oklch(80% 0.15 50)');
            root.style.setProperty('--glass', 'blur(15px) saturate(160%)');

        } else if (this.currentTheme === 'emerald') {
            // --- ROYAL EMERALD (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(15% 0.05 160)');
            root.style.setProperty('--sidebar-bg', 'oklch(12% 0.05 160)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(20% 0.08 160) 0%, oklch(12% 0.04 150) 100%)');
            root.style.setProperty('--surface', 'rgba(15, 30, 20, 0.6)');
            root.style.setProperty('--surface-solid', 'oklch(18% 0.06 160)');
            root.style.setProperty('--text', 'oklch(98% 0.01 160)');
            root.style.setProperty('--text-muted', 'oklch(80% 0.05 150)');
            root.style.setProperty('--border', 'oklch(40% 0.12 150 / 0.4)');
            root.style.setProperty('--primary', 'oklch(75% 0.18 155)'); // Emerald Neon
            root.style.setProperty('--primary-glow', 'oklch(75% 0.18 155 / 0.3)');
            root.style.setProperty('--accent', 'oklch(85% 0.12 180)'); // Mint Spark
            root.style.setProperty('--input-bg', 'rgba(0, 20, 10, 0.3)');
            root.style.setProperty('--snippet-bg', 'oklch(22% 0.08 160 / 0.4)');
            root.style.setProperty('--tag-bg', 'oklch(75% 0.18 155 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(75% 0.18 155)');
            root.style.setProperty('--glass', 'blur(12px) saturate(150%)');

        } else if (this.currentTheme === 'cyber') {
            // --- NEON CYBER (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(12% 0.03 240)');
            root.style.setProperty('--sidebar-bg', 'oklch(10% 0.03 240)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(180deg, oklch(15% 0.05 240) 0%, oklch(10% 0.02 240) 100%)');
            root.style.setProperty('--surface', 'rgba(20, 25, 40, 0.7)');
            root.style.setProperty('--surface-solid', 'oklch(18% 0.06 240)');
            root.style.setProperty('--text', 'oklch(95% 0.02 200)');
            root.style.setProperty('--text-muted', 'oklch(65% 0.08 220)');
            root.style.setProperty('--border', 'oklch(40% 0.15 190 / 0.4)');
            root.style.setProperty('--primary', 'oklch(80% 0.18 190)'); // Electric Cyan
            root.style.setProperty('--primary-glow', 'oklch(80% 0.18 190 / 0.4)');
            root.style.setProperty('--accent', 'oklch(85% 0.22 150)'); // Phosphor Green
            root.style.setProperty('--input-bg', 'rgba(0, 5, 20, 0.5)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 255, 255, 0.03)');
            root.style.setProperty('--tag-bg', 'oklch(80% 0.18 190 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(80% 0.18 190)');
            root.style.setProperty('--glass', 'blur(12px) saturate(200%)');

        } else if (this.currentTheme === 'rose') {
            // --- ELEGANT ROSE (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(15% 0.04 15)');
            root.style.setProperty('--sidebar-bg', 'oklch(12% 0.04 15)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(22% 0.08 15) 0%, oklch(12% 0.04 20) 100%)');
            root.style.setProperty('--surface', 'rgba(40, 15, 20, 0.6)');
            root.style.setProperty('--surface-solid', 'oklch(20% 0.06 15)');
            root.style.setProperty('--text', 'oklch(98% 0.01 15)');
            root.style.setProperty('--text-muted', 'oklch(80% 0.05 20)');
            root.style.setProperty('--border', 'oklch(45% 0.15 15 / 0.4)');
            root.style.setProperty('--primary', 'oklch(70% 0.22 15)'); // Rose Pink
            root.style.setProperty('--primary-glow', 'oklch(70% 0.22 15 / 0.3)');
            root.style.setProperty('--accent', 'oklch(80% 0.12 350)'); // Soft Gold/Magenta
            root.style.setProperty('--input-bg', 'rgba(20, 0, 0, 0.3)');
            root.style.setProperty('--snippet-bg', 'oklch(25% 0.08 15 / 0.4)');
            root.style.setProperty('--tag-bg', 'oklch(70% 0.22 15 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(70% 0.22 15)');
            root.style.setProperty('--glass', 'blur(15px) saturate(140%)');

        } else if (this.currentTheme === 'synthwave') {
            // --- SYNTHWAVE RETRO (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(15% 0.12 290)');
            root.style.setProperty('--sidebar-bg', 'oklch(12% 0.12 290)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(180deg, oklch(12% 0.1 290) 0%, oklch(22% 0.18 320) 100%)');
            root.style.setProperty('--surface', 'rgba(30, 10, 50, 0.6)');
            root.style.setProperty('--surface-solid', 'oklch(18% 0.15 290)');
            root.style.setProperty('--text', 'oklch(95% 0.05 320)');
            root.style.setProperty('--text-muted', 'oklch(75% 0.1 300)');
            root.style.setProperty('--border', 'oklch(50% 0.25 320 / 0.4)');
            root.style.setProperty('--primary', 'oklch(65% 0.3 320)'); // Neon Pink
            root.style.setProperty('--primary-glow', 'oklch(65% 0.3 320 / 0.5)');
            root.style.setProperty('--accent', 'oklch(75% 0.25 190)'); // Neon Cyan
            root.style.setProperty('--input-bg', 'rgba(10, 0, 30, 0.4)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 0, 255, 0.03)');
            root.style.setProperty('--tag-bg', 'oklch(65% 0.3 320 / 0.2)');
            root.style.setProperty('--tag-text', 'oklch(75% 0.2 320)');
            root.style.setProperty('--glass', 'blur(10px) saturate(220%)');

        } else if (this.currentTheme === 'coffee') {
            // --- COFFEE LOUNGE (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(18% 0.04 45)');
            root.style.setProperty('--sidebar-bg', 'oklch(15% 0.04 45)');
            root.style.setProperty('--bg-gradient', 'radial-gradient(circle at top right, oklch(25% 0.06 60 / 0.3), transparent), radial-gradient(circle at bottom left, oklch(22% 0.05 30 / 0.2), transparent)');
            root.style.setProperty('--surface', 'rgba(45, 30, 25, 0.7)');
            root.style.setProperty('--surface-solid', 'oklch(22% 0.05 45)');
            root.style.setProperty('--text', 'oklch(94% 0.03 70)'); // Latte Foam
            root.style.setProperty('--text-muted', 'oklch(80% 0.04 65)');
            root.style.setProperty('--border', 'oklch(40% 0.08 50 / 0.5)');
            root.style.setProperty('--primary', 'oklch(65% 0.15 65)'); // Caramel
            root.style.setProperty('--primary-glow', 'oklch(65% 0.15 65 / 0.4)');
            root.style.setProperty('--accent', 'oklch(75% 0.1 80)'); // Cream
            root.style.setProperty('--input-bg', 'rgba(30, 15, 10, 0.4)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 255, 255, 0.02)');
            root.style.setProperty('--tag-bg', 'oklch(65% 0.15 65 / 0.2)');
            root.style.setProperty('--tag-text', 'oklch(75% 0.1 70)');
            root.style.setProperty('--glass', 'blur(12px) saturate(120%)');

        } else if (this.currentTheme === 'time_lord') {
            // --- 👑 TIME LORD — Tema exclusivo Nível 8 ---
            root.style.setProperty('--bg', 'oklch(8% 0.04 280)');
            root.style.setProperty('--sidebar-bg', 'oklch(6% 0.04 280)');
            root.style.setProperty('--bg-gradient', `
                radial-gradient(ellipse at 30% 20%, rgba(255,215,0,0.06) 0%, transparent 50%),
                radial-gradient(ellipse at 70% 80%, rgba(120,60,255,0.08) 0%, transparent 50%),
                radial-gradient(ellipse at 50% 50%, rgba(255,215,0,0.03) 0%, transparent 70%)
            `);
            root.style.setProperty('--surface', 'rgba(10,5,30,0.85)');
            root.style.setProperty('--surface-solid', 'oklch(12% 0.06 280)');
            root.style.setProperty('--text', '#FFF8DC');
            root.style.setProperty('--text-muted', 'rgba(255,215,0,0.55)');
            root.style.setProperty('--border', 'rgba(255,215,0,0.18)');
            root.style.setProperty('--primary', '#FFD700');
            root.style.setProperty('--primary-glow', 'rgba(255,215,0,0.35)');
            root.style.setProperty('--accent', '#9B59B6');
            root.style.setProperty('--input-bg', 'rgba(5,2,20,0.7)');
            root.style.setProperty('--snippet-bg', 'rgba(255,215,0,0.02)');
            root.style.setProperty('--tag-bg', 'rgba(255,215,0,0.1)');
            root.style.setProperty('--tag-text', '#FFD700');
            root.style.setProperty('--glass', 'blur(12px) saturate(160%)');
            this._injectTimeLordEffects();

        } else if (this.currentTheme === 'matrix_hacker') {
            // --- 💻 MATRIX HACKER — Tema exclusivo Nível 7 ---
            root.style.setProperty('--bg', 'oklch(2% 0.01 140)');
            root.style.setProperty('--sidebar-bg', 'oklch(4% 0.02 140)');
            root.style.setProperty('--bg-gradient', `
                repeating-linear-gradient(0deg, rgba(0,255,65,0.03) 0px, transparent 2px, transparent 4px),
                repeating-linear-gradient(90deg, rgba(0,255,65,0.01) 0px, transparent 1px, transparent 20px),
                radial-gradient(ellipse at 50% 0%, rgba(0,255,65,0.08) 0%, transparent 60%)
            `);
            root.style.setProperty('--surface', 'rgba(0, 12, 0, 0.88)');
            root.style.setProperty('--surface-solid', 'oklch(6% 0.04 140)');
            root.style.setProperty('--text', '#00ff41');
            root.style.setProperty('--text-muted', 'oklch(55% 0.2 140)');
            root.style.setProperty('--border', 'rgba(0,255,65,0.25)');
            root.style.setProperty('--primary', '#00ff41');
            root.style.setProperty('--primary-glow', 'rgba(0,255,65,0.4)');
            root.style.setProperty('--accent', 'oklch(85% 0.25 140)');
            root.style.setProperty('--input-bg', 'rgba(0,8,0,0.7)');
            root.style.setProperty('--snippet-bg', 'rgba(0,255,65,0.02)');
            root.style.setProperty('--tag-bg', 'rgba(0,255,65,0.12)');
            root.style.setProperty('--tag-text', '#00ff41');
            root.style.setProperty('--glass', 'blur(8px) saturate(180%)');
            // Injetar efeitos especiais Matrix no body
            this._injectMatrixEffects();

        } else if (this.currentTheme === 'terminal') {
            // --- HACKER TERMINAL (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(0% 0 0)');
            root.style.setProperty('--sidebar-bg', 'oklch(3% 0 0)');
            root.style.setProperty('--bg-gradient', 'repeating-linear-gradient(0deg, oklch(5% 0.05 140 / 0.1) 0px, transparent 2px, transparent 4px), radial-gradient(circle at 50% 50%, oklch(15% 0.1 140 / 0.15), transparent)');
            root.style.setProperty('--surface', 'rgba(0, 15, 0, 0.8)');
            root.style.setProperty('--surface-solid', 'oklch(8% 0.05 140)');
            root.style.setProperty('--text', 'oklch(85% 0.22 140)'); // Matrix Green
            root.style.setProperty('--text-muted', 'oklch(60% 0.18 140)');
            root.style.setProperty('--border', 'oklch(45% 0.25 140 / 0.5)');
            root.style.setProperty('--primary', 'oklch(75% 0.3 140)'); // Phosphor
            root.style.setProperty('--primary-glow', 'oklch(75% 0.3 140 / 0.5)');
            root.style.setProperty('--accent', 'oklch(80% 0.2 140)');
            root.style.setProperty('--input-bg', 'rgba(0, 5, 0, 0.6)');
            root.style.setProperty('--snippet-bg', 'rgba(0, 255, 0, 0.03)');
            root.style.setProperty('--tag-bg', 'oklch(75% 0.3 140 / 0.2)');
            root.style.setProperty('--tag-text', 'oklch(75% 0.3 140)');
            root.style.setProperty('--glass', 'blur(5px) saturate(150%)');

        } else if (this.currentTheme === 'platinum') {
            // --- BRUSHED PLATINUM (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(90% 0 0)');
            root.style.setProperty('--sidebar-bg', 'oklch(88% 0 0)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(95% 0.01 250) 0%, oklch(85% 0.02 250) 100%)');
            root.style.setProperty('--surface', 'rgba(255, 255, 255, 0.5)');
            root.style.setProperty('--surface-solid', 'oklch(95% 0 0)');
            root.style.setProperty('--text', 'oklch(25% 0.02 250)');
            root.style.setProperty('--text-muted', 'oklch(50% 0.02 250)');
            root.style.setProperty('--border', 'oklch(80% 0.02 250 / 0.5)');
            root.style.setProperty('--primary', 'oklch(45% 0.05 250)'); // Gunmetal Steel
            root.style.setProperty('--primary-glow', 'oklch(45% 0.05 250 / 0.2)');
            root.style.setProperty('--accent', 'oklch(60% 0.05 250)');
            root.style.setProperty('--input-bg', 'rgba(255, 255, 255, 0.8)');
            root.style.setProperty('--snippet-bg', 'rgba(0, 0, 0, 0.03)');
            root.style.setProperty('--tag-bg', 'oklch(45% 0.05 250 / 0.1)');
            root.style.setProperty('--tag-text', 'oklch(45% 0.05 250)');
            root.style.setProperty('--glass', 'blur(10px) saturate(140%)');

        } else if (this.currentTheme === 'dracula') {
            // --- DRACULA VAMPIRE (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(20% 0.06 270)'); // Background base (Dark Purple/Grey)
            root.style.setProperty('--sidebar-bg', 'oklch(18% 0.06 270)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(20% 0.06 270) 0%, oklch(15% 0.05 260) 100%)');
            root.style.setProperty('--surface', 'rgba(40, 42, 54, 0.8)'); // Dracula Background
            root.style.setProperty('--surface-solid', 'oklch(25% 0.05 270)');
            root.style.setProperty('--text', 'oklch(95% 0.02 270)'); // Foreground
            root.style.setProperty('--text-muted', 'oklch(70% 0.1 260)'); // Comment
            root.style.setProperty('--border', 'oklch(40% 0.1 265 / 0.5)'); // Selection
            root.style.setProperty('--primary', 'oklch(70% 0.25 330)'); // Pink
            root.style.setProperty('--primary-glow', 'oklch(70% 0.25 330 / 0.3)');
            root.style.setProperty('--accent', 'oklch(75% 0.2 140)'); // Green
            root.style.setProperty('--input-bg', 'rgba(0, 0, 0, 0.2)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 121, 198, 0.05)');
            root.style.setProperty('--tag-bg', 'oklch(70% 0.25 330 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(70% 0.25 330)');
            root.style.setProperty('--glass', 'blur(12px) saturate(110%)');

        } else if (this.currentTheme === 'oceanic') {
            // --- DEEP OCEANIC (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(15% 0.05 240)'); // Deep Sea Blue
            root.style.setProperty('--sidebar-bg', 'oklch(12% 0.05 240)');
            root.style.setProperty('--bg-gradient', 'radial-gradient(circle at top left, oklch(25% 0.1 220 / 0.3), transparent 60%), linear-gradient(180deg, oklch(15% 0.05 240) 0%, oklch(10% 0.03 240) 100%)');
            root.style.setProperty('--surface', 'rgba(10, 25, 47, 0.7)');
            root.style.setProperty('--surface-solid', 'oklch(18% 0.06 240)');
            root.style.setProperty('--text', 'oklch(90% 0.05 200)'); // Lightest Slate
            root.style.setProperty('--text-muted', 'oklch(60% 0.05 220)'); // Slate
            root.style.setProperty('--border', 'oklch(35% 0.1 220 / 0.4)');
            root.style.setProperty('--primary', 'oklch(75% 0.15 190)'); // Teal/Cyan
            root.style.setProperty('--primary-glow', 'oklch(75% 0.15 190 / 0.3)');
            root.style.setProperty('--accent', 'oklch(80% 0.1 230)'); // Light Blue
            root.style.setProperty('--input-bg', 'rgba(10, 25, 47, 0.4)');
            root.style.setProperty('--snippet-bg', 'rgba(100, 255, 218, 0.03)');
            root.style.setProperty('--tag-bg', 'oklch(75% 0.15 190 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(75% 0.15 190)');
            root.style.setProperty('--glass', 'blur(8px) saturate(130%)');

        } else if (this.currentTheme === 'vintage') {
            // --- VINTAGE PAPER (Palette Master Refined) ---
            root.style.setProperty('--bg', 'oklch(94% 0.03 85)'); // Old Paper
            root.style.setProperty('--sidebar-bg', 'oklch(92% 0.03 85)');
            root.style.setProperty('--bg-gradient', 'url("data:image/svg+xml,%3Csvg width=\'100\' height=\'100\' viewBox=\'0 0 100 100\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.8\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100\' height=\'100\' filter=\'url(%23noise)\' opacity=\'0.05\'/%3E%3C/svg%3E"), linear-gradient(135deg, oklch(96% 0.02 85) 0%, oklch(92% 0.04 80) 100%)');
            root.style.setProperty('--surface', 'rgba(250, 245, 235, 0.9)'); // Parchment
            root.style.setProperty('--surface-solid', 'oklch(95% 0.02 85)');
            root.style.setProperty('--text', 'oklch(30% 0.05 60)'); // Ink Brown
            root.style.setProperty('--text-muted', 'oklch(55% 0.06 60)'); // Faded Ink
            root.style.setProperty('--border', 'oklch(80% 0.05 70 / 0.5)');
            root.style.setProperty('--primary', 'oklch(50% 0.15 30)'); // Rust/Red Ink
            root.style.setProperty('--primary-glow', 'oklch(50% 0.15 30 / 0.15)');
            root.style.setProperty('--accent', 'oklch(55% 0.12 250)'); // Faded Blue Ink
            root.style.setProperty('--input-bg', 'rgba(255, 255, 255, 0.6)');
            root.style.setProperty('--snippet-bg', 'rgba(0, 0, 0, 0.03)');
            root.style.setProperty('--tag-bg', 'oklch(50% 0.15 30 / 0.1)');
            root.style.setProperty('--tag-text', 'oklch(50% 0.15 30)');
            root.style.setProperty('--glass', 'blur(4px) saturate(80%) sepia(20%)');

        } else if (this.currentTheme === 'noite_iluminada') {
            // --- NOITE ILUMINADA (Requested by User) ---
            root.style.setProperty('--bg', 'oklch(10% 0.01 260)');
            root.style.setProperty('--sidebar-bg', 'oklch(8% 0.01 260)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(12% 0.01 260) 0%, oklch(8% 0.01 260) 100%)');
            root.style.setProperty('--surface', 'rgba(25, 30, 35, 0.6)');
            root.style.setProperty('--surface-solid', 'oklch(16% 0.02 260)');
            root.style.setProperty('--text', 'oklch(98% 0 0)');
            root.style.setProperty('--text-muted', 'oklch(70% 0.05 260)');
            root.style.setProperty('--border', 'oklch(25% 0.02 260 / 0.5)');
            root.style.setProperty('--primary', 'oklch(72% 0.18 45)');
            root.style.setProperty('--primary-glow', 'oklch(72% 0.18 45 / 0.3)');
            root.style.setProperty('--accent', 'oklch(75% 0.15 190)');
            root.style.setProperty('--input-bg', 'rgba(255, 255, 255, 0.05)');
            root.style.setProperty('--btn-secondary-bg', 'rgba(255, 255, 255, 0.1)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 255, 255, 0.03)');
            root.style.setProperty('--tag-bg', 'oklch(72% 0.18 45 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(72% 0.18 45)');
            root.style.setProperty('--glass', 'blur(15px) saturate(140%)');

        } else if (this.currentTheme === 'carnaval') {
            // --- CARNAVAL (Vibrant Flat Style) ---
            root.style.setProperty('--bg', 'oklch(99% 0 0)');
            root.style.setProperty('--sidebar-bg', 'oklch(96% 0.01 250)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(98% 0.01 250) 0%, oklch(99% 0 0) 100%)');
            root.style.setProperty('--surface', 'rgba(255, 255, 255, 0.9)');
            root.style.setProperty('--surface-solid', 'oklch(100% 0 0)');
            root.style.setProperty('--text', 'oklch(20% 0.05 260)');
            root.style.setProperty('--text-muted', 'oklch(60% 0.05 260)');
            root.style.setProperty('--border', 'oklch(90% 0.02 260)');
            root.style.setProperty('--primary', 'oklch(55% 0.22 260)');
            root.style.setProperty('--primary-glow', 'oklch(55% 0.22 260 / 0.2)');
            root.style.setProperty('--accent', 'oklch(80% 0.18 85)');
            root.style.setProperty('--input-bg', 'oklch(96% 0.01 260)');
            root.style.setProperty('--btn-secondary-bg', 'oklch(92% 0.01 260)');
            root.style.setProperty('--snippet-bg', 'oklch(98% 0.01 260)');
            root.style.setProperty('--tag-bg', 'oklch(55% 0.22 260 / 0.1)');
            root.style.setProperty('--tag-text', 'oklch(50% 0.20 260)');
            root.style.setProperty('--glass', 'none');

        } else if (this.currentTheme === 'bouquet') {
            // --- BOUQUET (Feminine & Elegant) ---
            root.style.setProperty('--bg', 'oklch(96% 0.02 350)');
            root.style.setProperty('--sidebar-bg', 'oklch(92% 0.03 350)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(98% 0.02 340) 0%, oklch(94% 0.04 355) 50%, oklch(96% 0.02 350) 100%)');
            root.style.setProperty('--surface', 'rgba(255, 250, 252, 0.85)');
            root.style.setProperty('--surface-solid', 'oklch(98% 0.02 350)');
            root.style.setProperty('--text', 'oklch(35% 0.06 345)');
            root.style.setProperty('--text-muted', 'oklch(60% 0.05 350)');
            root.style.setProperty('--border', 'oklch(85% 0.04 350 / 0.6)');
            root.style.setProperty('--primary', 'oklch(70% 0.18 355)'); // Soft Rose Pink
            root.style.setProperty('--primary-glow', 'oklch(70% 0.18 355 / 0.25)');
            root.style.setProperty('--accent', 'oklch(78% 0.12 45)'); // Soft Gold
            root.style.setProperty('--input-bg', 'oklch(96% 0.02 350)');
            root.style.setProperty('--btn-secondary-bg', 'oklch(92% 0.03 350)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 245, 248, 0.7)');
            root.style.setProperty('--tag-bg', 'oklch(70% 0.18 355 / 0.12)');
            root.style.setProperty('--tag-text', 'oklch(65% 0.15 355)');
            root.style.setProperty('--glass', 'blur(12px) saturate(150%)');

        } else if (this.currentTheme === 'rose_garden') {
            // --- ROSE GARDEN (Ultra Feminine & Elegant) ---
            root.style.setProperty('--bg', 'oklch(96% 0.02 355)');
            root.style.setProperty('--sidebar-bg', 'oklch(92% 0.03 355)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(180deg, oklch(98% 0.02 350) 0%, oklch(94% 0.04 355) 50%, oklch(96% 0.02 355) 100%)');
            root.style.setProperty('--surface', 'rgba(255, 250, 252, 0.9)');
            root.style.setProperty('--surface-solid', 'oklch(97% 0.02 355)');
            root.style.setProperty('--text', 'oklch(30% 0.08 345)');
            root.style.setProperty('--text-muted', 'oklch(55% 0.06 350)');
            root.style.setProperty('--border', 'oklch(88% 0.05 355 / 0.7)');
            root.style.setProperty('--primary', 'oklch(72% 0.22 10)'); // Deep Rose/Burgundy
            root.style.setProperty('--primary-glow', 'oklch(72% 0.22 10 / 0.35)');
            root.style.setProperty('--accent', 'oklch(75% 0.15 40)'); // Soft Peach/Coral
            root.style.setProperty('--secondary', 'oklch(68% 0.12 330)'); // Mauve
            root.style.setProperty('--input-bg', 'oklch(95% 0.02 355)');
            root.style.setProperty('--btn-secondary-bg', 'oklch(90% 0.03 355)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 245, 248, 0.8)');
            root.style.setProperty('--tag-bg', 'oklch(72% 0.22 10 / 0.1)');
            root.style.setProperty('--tag-text', 'oklch(68% 0.18 10)');
            root.style.setProperty('--glass', 'blur(15px) saturate(180%)');

        } else if (this.currentTheme === 'creme') {
            // --- CREME (Warm & Comfortable) ---
            root.style.setProperty('--bg', '#F5E4D4');
            root.style.setProperty('--sidebar-bg', 'oklch(92% 0.03 75)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(95% 0.04 70) 0%, oklch(92% 0.05 75) 100%)');
            root.style.setProperty('--surface', 'rgba(255, 252, 245, 0.9)');
            root.style.setProperty('--surface-solid', 'oklch(95% 0.03 75)');
            root.style.setProperty('--text', '#3F362E');
            root.style.setProperty('--text-muted', 'oklch(45% 0.04 50)');
            root.style.setProperty('--border', 'oklch(70% 0.06 70 / 0.6)');
            root.style.setProperty('--primary', '#3F362E');
            root.style.setProperty('--primary-glow', 'oklch(25% 0.04 45 / 0.3)');
            root.style.setProperty('--accent', 'oklch(55% 0.12 35)');
            root.style.setProperty('--input-bg', 'oklch(98% 0.02 75)');
            root.style.setProperty('--btn-secondary-bg', 'oklch(90% 0.04 75)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 255, 255, 0.6)');
            root.style.setProperty('--tag-bg', 'oklch(25% 0.04 45 / 0.1)');
            root.style.setProperty('--tag-text', '#3F362E');
            root.style.setProperty('--glass', 'blur(8px) saturate(100%)');

        } else if (this.currentTheme === 'papel_algodao') {
            // --- PAPEL ALGODÃO (Clean White Paper) ---
            root.style.setProperty('--bg', '#FAFBFC');
            root.style.setProperty('--sidebar-bg', '#F5F7FA');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, #FFFFFF 0%, #F5F7FA 50%, #FAFBFC 100%)');
            root.style.setProperty('--surface', 'rgba(255, 255, 255, 0.98)');
            root.style.setProperty('--surface-solid', '#FFFFFF');
            root.style.setProperty('--text', '#1A1A2E');
            root.style.setProperty('--text-muted', '#5A6A7A');
            root.style.setProperty('--border', '#E1E8ED');
            root.style.setProperty('--primary', '#2D9CDB');
            root.style.setProperty('--primary-glow', 'rgba(45, 156, 219, 0.25)');
            root.style.setProperty('--accent', '#1ABC9C');
            root.style.setProperty('--input-bg', '#FFFFFF');
            root.style.setProperty('--snippet-bg', 'rgba(245, 247, 250, 0.9)');
            root.style.setProperty('--tag-bg', 'rgba(45, 156, 219, 0.12)');
            root.style.setProperty('--tag-text', '#1A7BB0');
            root.style.setProperty('--glass', 'blur(8px) saturate(100%)');

        } else if (this.currentTheme === 'seda_perolada') {
            // --- SEDA PEROLADA (Pearl with Pink/Gold Iridescence) ---
            root.style.setProperty('--bg', 'oklch(95% 0.015 330)');
            root.style.setProperty('--sidebar-bg', 'oklch(93% 0.015 330)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(97% 0.02 330) 0%, oklch(93% 0.025 30) 50%, oklch(95% 0.02 280) 100%)');
            root.style.setProperty('--surface', 'rgba(255, 252, 254, 0.9)');
            root.style.setProperty('--surface-solid', 'oklch(97% 0.015 330)');
            root.style.setProperty('--text', 'oklch(30% 0.05 330)');
            root.style.setProperty('--text-muted', 'oklch(55% 0.04 330)');
            root.style.setProperty('--border', 'oklch(88% 0.03 330 / 0.6)');
            root.style.setProperty('--primary', 'oklch(60% 0.12 340)');
            root.style.setProperty('--primary-glow', 'oklch(60% 0.12 340 / 0.35)');
            root.style.setProperty('--accent', 'oklch(75% 0.1 55)');
            root.style.setProperty('--input-bg', 'oklch(98% 0.01 330)');
            root.style.setProperty('--snippet-bg', 'rgba(255, 250, 252, 0.85)');
            root.style.setProperty('--tag-bg', 'oklch(60% 0.12 340 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(55% 0.1 340)');
            root.style.setProperty('--glass', 'blur(12px) saturate(140%)');

        } else if (this.currentTheme === 'argila_branca') {
            // --- ARGILA BRANCA (Warm Terracotta/Clay) ---
            root.style.setProperty('--bg', 'oklch(88% 0.02 60)');
            root.style.setProperty('--sidebar-bg', 'oklch(86% 0.02 60)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(90% 0.025 55) 0%, oklch(85% 0.02 65) 100%)');
            root.style.setProperty('--surface', 'rgba(250, 247, 244, 0.9)');
            root.style.setProperty('--surface-solid', 'oklch(92% 0.02 60)');
            root.style.setProperty('--text', 'oklch(28% 0.04 50)');
            root.style.setProperty('--text-muted', 'oklch(50% 0.04 55)');
            root.style.setProperty('--border', 'oklch(80% 0.04 60 / 0.5)');
            root.style.setProperty('--primary', 'oklch(55% 0.12 45)');
            root.style.setProperty('--primary-glow', 'oklch(55% 0.12 45 / 0.3)');
            root.style.setProperty('--accent', 'oklch(70% 0.1 85)');
            root.style.setProperty('--input-bg', 'oklch(95% 0.015 60)');
            root.style.setProperty('--snippet-bg', 'rgba(250, 245, 240, 0.8)');
            root.style.setProperty('--tag-bg', 'oklch(55% 0.12 45 / 0.12)');
            root.style.setProperty('--tag-text', 'oklch(50% 0.1 45)');
            root.style.setProperty('--glass', 'blur(10px) saturate(110%)');

        } else if (this.currentTheme === 'linho_fino') {
            // --- LINHO FINO (Natural Beige with Green undertone) ---
            root.style.setProperty('--bg', 'oklch(94% 0.015 100)');
            root.style.setProperty('--sidebar-bg', 'oklch(92% 0.015 100)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(135deg, oklch(96% 0.02 95) 0%, oklch(92% 0.015 105) 100%)');
            root.style.setProperty('--surface', 'rgba(252, 252, 248, 0.95)');
            root.style.setProperty('--surface-solid', 'oklch(96% 0.015 100)');
            root.style.setProperty('--text', 'oklch(25% 0.03 95)');
            root.style.setProperty('--text-muted', 'oklch(50% 0.03 100)');
            root.style.setProperty('--border', 'oklch(85% 0.025 100 / 0.5)');
            root.style.setProperty('--primary', 'oklch(55% 0.1 140)');
            root.style.setProperty('--primary-glow', 'oklch(55% 0.1 140 / 0.28)');
            root.style.setProperty('--accent', 'oklch(70% 0.08 160)');
            root.style.setProperty('--input-bg', 'oklch(98% 0.01 100)');
            root.style.setProperty('--snippet-bg', 'rgba(250, 252, 245, 0.85)');
            root.style.setProperty('--tag-bg', 'oklch(55% 0.1 140 / 0.1)');
            root.style.setProperty('--tag-text', 'oklch(50% 0.08 140)');
            root.style.setProperty('--glass', 'blur(9px) saturate(115%)');

        } else if (this.currentTheme === 'nevoeiro') {
            // --- NEVOEIRO (Misty/Foggy Gray) ---
            root.style.setProperty('--bg', 'oklch(85% 0.02 250)');
            root.style.setProperty('--sidebar-bg', 'oklch(87% 0.02 250)');
            root.style.setProperty('--bg-gradient', 'linear-gradient(180deg, oklch(88% 0.015 250) 0%, oklch(82% 0.025 260) 100%)');
            root.style.setProperty('--surface', 'rgba(245, 247, 250, 0.85)');
            root.style.setProperty('--surface-solid', 'oklch(90% 0.02 250)');
            root.style.setProperty('--text', 'oklch(25% 0.03 250)');
            root.style.setProperty('--text-muted', 'oklch(50% 0.03 250)');
            root.style.setProperty('--border', 'oklch(78% 0.03 250 / 0.5)');
            root.style.setProperty('--primary', 'oklch(55% 0.1 250)');
            root.style.setProperty('--primary-glow', 'oklch(55% 0.1 250 / 0.25)');
            root.style.setProperty('--accent', 'oklch(65% 0.08 240)');
            root.style.setProperty('--input-bg', 'oklch(92% 0.015 250)');
            root.style.setProperty('--snippet-bg', 'rgba(245, 247, 250, 0.7)');
            root.style.setProperty('--tag-bg', 'oklch(55% 0.1 250 / 0.12)');
            root.style.setProperty('--tag-text', 'oklch(50% 0.08 250)');
            root.style.setProperty('--glass', 'blur(12px) saturate(130%)');

        } else if (this.currentTheme === 'glass') {
            // --- GLASS (Vidro Jateado / Sandblasted Glass) ---
            root.style.setProperty('--bg', 'oklch(16% 0.06 260)');
            root.style.setProperty('--sidebar-bg', 'oklch(18% 0.06 260)');
            root.style.setProperty('--bg-gradient', 'radial-gradient(circle at 25% 15%, oklch(42% 0.18 250 / 0.15) 0%, transparent 40%), radial-gradient(circle at 75% 85%, oklch(30% 0.12 280 / 0.1) 0%, transparent 40%), linear-gradient(135deg, oklch(22% 0.10 260 / 0.3) 0%, transparent 30%, oklch(28% 0.12 240 / 0.15) 60%, transparent 100%), linear-gradient(180deg, oklch(18% 0.06 260) 0%, oklch(14% 0.05 260) 100%)');
            root.style.setProperty('--surface', 'oklch(28% 0.10 260 / 0.35)');
            root.style.setProperty('--surface-solid', 'oklch(20% 0.06 260)');
            root.style.setProperty('--text', 'oklch(99% 0.01 260)');
            root.style.setProperty('--text-muted', 'oklch(70% 0.04 260)');
            root.style.setProperty('--border', 'oklch(55% 0.10 260 / 0.12)');
            root.style.setProperty('--primary', 'oklch(72% 0.22 250)');
            root.style.setProperty('--primary-glow', 'oklch(72% 0.22 250 / 0.2)');
            root.style.setProperty('--accent', 'oklch(82% 0.15 200)');
            root.style.setProperty('--input-bg', 'oklch(30% 0.10 260 / 0.2)');
            root.style.setProperty('--snippet-bg', 'oklch(28% 0.10 260 / 0.18)');
            root.style.setProperty('--tag-bg', 'oklch(72% 0.22 250 / 0.15)');
            root.style.setProperty('--tag-text', 'oklch(68% 0.18 250)');
            root.style.setProperty('--glass', 'blur(50px) saturate(250%)');
        }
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
            const textLength = this.quillEditor.getText().trim().length;
            if (textLength > 50000) { // Limite do Fiscal de Letrinhas
                this.showAlert(this.t('msg_long_content'), 'warning');
            }

            // Atualiza contador de caracteres
            this.updateCharCounter();
        });

        this.quillReady = true;

        // Inicializa contador
        this.updateCharCounter();
    }

    // ── Lazy Quill loading ────────────────────────────────────────────
    // Schedules Quill asset loading after first paint (idle) and also
    // eagerly triggers on user interaction inside the editor area.
    _scheduleQuillLoad() {
        if (this._quillLoading || this.quillReady) return;

        const _doLoad = () => {
            if (this._quillLoading || this.quillReady) return;
            this._quillLoading = true;
            this._loadQuillAssets().then(() => {
                this.setupQuillEditor();
                this._quillLoading = false;
            }).catch((err) => {
                console.error('Quill lazy-load failed:', err);
                this._quillLoading = false;
                // Retry later if user interacts with editor
            });
        };

        // 1) Idle / setTimeout fallback ~200ms after first paint
        const _idleLoad = () => {
            if (typeof requestIdleCallback === 'function') {
                requestIdleCallback(_doLoad, { timeout: 2000 });
            } else {
                setTimeout(_doLoad, 200);
            }
        };
        _idleLoad();

        // 2) Eager trigger: focusin or pointerdown inside #editor-container
        const container = document.getElementById('editor-container');
        if (container) {
            const _eagerLoad = () => {
                if (this._quillLoading || this.quillReady) return;
                this._quillLoading = true;
                // Also eagerly inject CSS so the editor looks right immediately
                this._injectQuillCSS();
                this._loadQuillScripts().then(() => {
                    this.setupQuillEditor();
                    this._quillLoading = false;
                }).catch((err) => {
                    console.error('Quill eager-load failed:', err);
                    this._quillLoading = false;
                });
                container.removeEventListener('focusin', _eagerLoad);
                container.removeEventListener('pointerdown', _eagerLoad);
            };
            container.addEventListener('focusin', _eagerLoad, { once: false });
            container.addEventListener('pointerdown', _eagerLoad, { once: false });
        }
    }

    _injectQuillCSS() {
        if (document.querySelector('link[href*="quill.snow.css"]')) return;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = chrome.runtime.getURL('quill/quill.snow.css');
        document.head.appendChild(link);
    }

    _loadQuillScripts() {
        const shared = (window.PromptoShared && typeof window.PromptoShared.loadScriptOnce === 'function')
            ? window.PromptoShared.loadScriptOnce.bind(window.PromptoShared)
            : null;
        const _load = (src) => {
            if (shared) return shared(src);
            return new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = chrome.runtime.getURL(src);
                s.onload = resolve;
                s.onerror = () => reject(new Error('Failed to load ' + src));
                document.head.appendChild(s);
            });
        };
        return _load('quill/quill.min.js').then(() => {
            return _load('quill/quill-format-painter.min.js').catch(() => {});
        });
    }

    _loadQuillAssets() {
        this._injectQuillCSS();
        return this._loadQuillScripts();
    }

    async loadData() {
        try {
            const data = await chrome.storage.local.get(['snippets', 'isEnabled', 'expansionCount', 'charsSaved', 'formattingEnabled', 'dailyStats', 'isTourDone', 'streakCount']);
            this.snippets = this.decompressAndAdaptSnippets(data.snippets || this.getDefaultSnippets());
            this.isTourDone = data.isTourDone || false;
            this.isEnabled = data.isEnabled !== false;
            this.expansionCount = data.expansionCount || 0;
            this.charsSaved = data.charsSaved || 0;
            this.formattingEnabled = data.formattingEnabled !== false;
            this.dailyStats = data.dailyStats || {};
            this.streakCount = data.streakCount || 0;
            console.log('loadData: Snippets carregados:', Object.keys(this.snippets).length, 'Expansões:', this.expansionCount, 'Economia:', this.charsSaved, 'Streak:', this.streakCount);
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
        // Backup Drawer Toggle
        const toggleBackupDrawer = document.getElementById('toggleBackupDrawer');
        const backupDrawerContent = document.getElementById('backupDrawerContent');
        if (toggleBackupDrawer && backupDrawerContent) {
            toggleBackupDrawer.addEventListener('click', () => {
                const isOpen = backupDrawerContent.classList.toggle('open');
                toggleBackupDrawer.setAttribute('aria-expanded', String(isOpen));
            });
        }

        const expandBtn = document.getElementById('expandBtn');
        if (expandBtn) {
            expandBtn.addEventListener('click', () => {
                chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
            });
        }

        // Editor Expansion Toggle
        const editorExpandBtn = document.querySelector('.btn-expandir');
        const dashboardGrid = document.querySelector('.dashboard-grid');
        if (editorExpandBtn && dashboardGrid) {
            editorExpandBtn.addEventListener('click', function() {
                dashboardGrid.classList.toggle('expandido');
                var isExpanded = dashboardGrid.classList.contains('expandido');
                editorExpandBtn.setAttribute('aria-expanded', String(isExpanded));
                editorExpandBtn.setAttribute('aria-label', isExpanded ? 'Colapsar editor' : 'Expandir editor');
                editorExpandBtn.setAttribute('title', isExpanded ? 'Colapsar editor' : 'Expandir editor');
                editorExpandBtn.textContent = isExpanded ? '⤡' : '⤢';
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

        // Smart Templates Modal
        const navSmartTemplates = document.getElementById('navSmartTemplates');
        const smartTemplatesModal = document.getElementById('smartTemplatesModal');
        const closeSmartTemplates = document.getElementById('closeSmartTemplates');

        if (navSmartTemplates && smartTemplatesModal) {
            navSmartTemplates.addEventListener('click', (e) => {
                e.preventDefault();
                smartTemplatesModal.style.display = 'flex';
            });
        }

        if (closeSmartTemplates && smartTemplatesModal) {
            closeSmartTemplates.addEventListener('click', () => {
                smartTemplatesModal.style.display = 'none';
            });

            smartTemplatesModal.querySelector('.smart-templates-overlay')?.addEventListener('click', () => {
                smartTemplatesModal.style.display = 'none';
            });
        }

        // Smart Templates Import Buttons
        document.querySelectorAll('.template-import-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const templateCard = btn.closest('.template-card');
                const templateId = templateCard?.dataset.template;
                if (templateId) {
                    this.importSmartTemplate(templateId);
                }
            });
        });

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
                    window.openFormulaWizard('dashboard');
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

        // AI Prompto Creator
        const aiCreatorBtn = document.getElementById('aiPromptoCreator');
        if (aiCreatorBtn) {
            aiCreatorBtn.addEventListener('click', () => this.openAIPromptoCreator());
        }

        // 🎨 DASHBOARD: Advanced Vars Accordion
        const toggleDashBtn = document.getElementById('toggleAdvancedVarsDash');
        const advancedDashPanel = document.getElementById('advancedVarsPanelDash');
        if (toggleDashBtn && advancedDashPanel) {
            // Inicialmente escondido
            advancedDashPanel.classList.add('hidden');

            toggleDashBtn.addEventListener('click', () => {
                const isHidden = advancedDashPanel.classList.contains('hidden');

                if (isHidden) {
                    advancedDashPanel.classList.remove('hidden');
                    toggleDashBtn.classList.add('active');
                } else {
                    advancedDashPanel.classList.add('hidden');
                    toggleDashBtn.classList.remove('active');
                }
            });
        }

        // 🎨 DASHBOARD: Toolbar Variable Chips
        const dashToolbarBtns = document.querySelectorAll('.toolbar-btn-dash[data-var], .var-chip-dash');
        dashToolbarBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const varText = btn.getAttribute('data-var');
                if (varText && this.quillEditor) {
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

        document.body.appendChild(modal);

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
            newTriggerInput.addEventListener('keydown', (e) => this.handleSuggestionKeyDown(e));
            newTriggerInput.addEventListener('blur', () => {
                setTimeout(() => this.hideSuggestions(), 150);
            });
        }
        // Mesma lista de grupos do popup (o <datalist> nativo não abre lá).
        const newGroupInput = document.getElementById('newGroup');
        if (newGroupInput) PromptoShared.sugestoesDeGrupo(newGroupInput, () => this.getUniqueGroups());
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
        this.renderActivityChart();
        this.updateAnalytics(); // 📊 Analytics Pessoal

        const snippetCount = document.getElementById('snippetCount');
        if (snippetCount) {
            snippetCount.textContent = Object.keys(this.snippets).length;
        }

        const expansionCount = document.getElementById('expansionCount');
        if (expansionCount) {
            expansionCount.textContent = (this.charsSaved || 0).toLocaleString();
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

    async togglePin(trigger) {
        if (!this.snippets[trigger]) return;
        this.snippets[trigger].pinned = !this.snippets[trigger].pinned;
        await this.saveData();
        this.updateUI();

        const msg = this.snippets[trigger].pinned ? this.t('btn_pin') : this.t('btn_unpin');
        this.showAlert(msg, 'info');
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

            // 2. Uso (Usage)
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

        filteredDQEs.forEach(([trigger, dqeData], index) => {
            const item = document.createElement('div');
            item.className = 'snippet-item';
            if (dqeData.pinned) item.classList.add('pinned');

            // Animation stagger
            item.style.animationDelay = `${index * 30}ms`;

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
            pinBtn.onclick = (e) => {
                e.stopPropagation();
                this.togglePin(trigger);
            };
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

            previewCol.textContent = previewText.substring(0, 30) + (previewText.length > 30 ? '...' : '');

            // Coluna 3: Actions
            const actionsCol = document.createElement('div');
            actionsCol.style.display = 'flex';
            actionsCol.style.gap = '8px';

            const createBtn = (icon, title, cls, onClick) => {
                const btn = document.createElement('button');
                btn.className = 'action-btn ' + cls;
                btn.innerHTML = icon;
                btn.title = title;
                btn.onclick = (e) => { e.stopPropagation(); onClick(); };
                btn.style.border = 'none';
                btn.style.background = 'transparent';
                btn.style.cursor = 'pointer';
                btn.style.fontSize = '14px';
                btn.style.padding = '4px';
                btn.style.color = 'var(--text-muted)';
                btn.onmouseenter = () => btn.style.color = 'var(--primary)';
                btn.onmouseleave = () => btn.style.color = 'var(--text-muted)';
                return btn;
            };

            actionsCol.appendChild(createBtn('✨', this.t('btn_ai'), '', () => this.improveWithAI(trigger)));
            actionsCol.appendChild(createBtn('✏️', this.t('btn_edit'), '', () => this.editDQE(trigger)));
            actionsCol.appendChild(createBtn('🗑️', this.t('btn_remove'), '', () => this.deleteDQE(trigger)));

            item.appendChild(triggerCol);
            item.appendChild(previewCol);
            item.appendChild(actionsCol);

            item.onclick = () => this.editDQE(trigger);

            listContainer.appendChild(item);
        });
    }

    editDQE(trigger) {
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
    }

    stripHtmlAndNormalizeNewlinesForPreview(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        let text = doc.body.textContent || "";
        return text.replace(/\s+/g, ' ').trim();
    }

    async saveDQE() {
        try {
            const triggerInput = document.getElementById('newTrigger');
            const newGroupInput = document.getElementById('newGroup');

            if (!triggerInput || !newGroupInput || !this.quillEditor) {
                this.showAlert(this.t('msg_error'), 'error');
                return;
            }

            // Obtém e limpa o conteúdo HTML
            const rawContent = this.quillEditor.root.innerHTML.trim();
            const expansionContent = this.cleanQuillHTML(rawContent);

            // 📊 Validação de Limite de Caracteres (Fiscal de Letrinhas)
            const textLength = this.quillEditor.getText().trim().length;
            if (textLength > 50000) {
                this.showAlert(this.t('msg_long_content') || 'Conteúdo muito longo! Reduza para menos de 50.000 caracteres.', 'error');
                return;
            }

            const trigger = triggerInput.value.trim();
            const group = newGroupInput.value.trim();

            if (!trigger || !expansionContent) {
                this.showAlert(this.t('msg_fill_fields'), 'warning');
                return;
            }

            if (!trigger.startsWith('/')) {
                this.showAlert(this.t('msg_slash_start'), 'warning');
                return;
            }

            if (trigger.length > 20) {
                this.showAlert(this.t('msg_trigger_too_long') || 'Atalho muito longo. Máximo de 20 caracteres.', 'warning');
                return;
            }

            // Verifica o tamanho do conteúdo
            if (expansionContent.length > 50000) {
                this.showAlert(this.t('msg_long_content'), 'warning');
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

            // Limpa os campos
            triggerInput.value = '';
            newGroupInput.value = '';
            if (this.quillEditor) {
                this.quillEditor.setContents([]);
            }

            // Atualizar streak ao criar novo prompto
            this.streakNeedsUpdate = true;

            await this.saveData();
            this.updateUI();
            await this.notifyContentScripts({ action: 'reloadSnippets' });

            this.showAlert(message, 'success');

        } catch (error) {
            console.error('saveDQE: Erro ao salvar dados do Prompto:', error);
            this.showAlert(this.t('msg_error'), 'error');
        }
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

            // Atualizar streak e lastActiveDate ao salvar
            const today = new Date().toDateString();

            await chrome.storage.local.set({
                snippets: compressed,
                isEnabled: this.isEnabled,
                expansionCount: this.expansionCount,
                formattingEnabled: this.formattingEnabled,
                geminiApiKey: this.geminiApiKey,
                geminiModel: this.geminiModel,
                lastActiveDate: today,
                streakCount: (this.streakCount || 0) + (this.streakNeedsUpdate ? 1 : 0)
            });
            this.streakNeedsUpdate = false; // Reset

            if (chrome.runtime.lastError) {
                throw new Error(chrome.runtime.lastError.message);
            }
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

        // Update Progress Bar
        const expFill = document.getElementById('expFill');
        if (expFill) {
            expFill.style.width = `${progressPercent}%`;
        }

        // Update Details (New Dashboard IDs)
        const charsDetail = document.getElementById('charsDetail');
        if (charsDetail) {
            charsDetail.textContent = `${totalPoints.toLocaleString()} / ${nextThreshold.toLocaleString()} ${this.t('chars_label') || 'CHARS'}`;
        }

        const percentDetail = document.getElementById('percentDetail');
        if (percentDetail) {
            percentDetail.textContent = `${Math.round(progressPercent)}%`;
        }

        const timeSavedMsg = document.getElementById('timeSavedMsg');
        if (timeSavedMsg) {
            const hours = (totalPoints / 12000).toFixed(1); // Aprox 12k chars = 1 hora de digitação
            timeSavedMsg.innerHTML = `${this.t('you_saved') || 'Você já economizou'} <strong>${hours} ${this.t('time_saved_hours') || 'horas de vida'}</strong>!`;
        }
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
        // 🎯 NÍVEL 7 — Celebração especial "HACKER MODE"
        if (level === 7) {
            this._showHackerModeCelebration(name, message);
            return;
        }

        // 🎯 NÍVEL 8 — Celebração especial "SENHOR DO TEMPO"
        if (level === 8) {
            this._showTimeLordCelebration(name, message);
            return;
        }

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

        document.body.appendChild(modal);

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

    _injectTimeLordEffects() {
        const existing = document.getElementById('time-lord-effects');
        if (existing) existing.remove();

        const style = document.createElement('style');
        style.id = 'time-lord-effects';
        style.textContent = `
            * { caret-color: #FFD700 !important; }

            ::-webkit-scrollbar { width: 6px; }
            ::-webkit-scrollbar-track { background: rgba(5,2,20,0.8); }
            ::-webkit-scrollbar-thumb { background: linear-gradient(180deg,#FFD700,#9B59B6); border-radius: 3px; }

            ::selection { background: rgba(255,215,0,0.25); color: #FFF8DC; }

            input:focus, textarea:focus, select:focus {
                box-shadow: 0 0 0 1px rgba(255,215,0,0.5), 0 0 16px rgba(255,215,0,0.2) !important;
            }

            .time-lord-badge {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                background: linear-gradient(135deg,rgba(255,215,0,0.12),rgba(155,89,182,0.08));
                border: 1px solid rgba(255,215,0,0.35);
                border-radius: 20px;
                padding: 3px 10px;
                font-size: 11px;
                color: #FFD700;
                letter-spacing: 1px;
                animation: badge-glow 3s ease-in-out infinite;
            }

            @keyframes badge-glow {
                0%,100% { box-shadow: 0 0 6px rgba(255,215,0,0.2); }
                50% { box-shadow: 0 0 18px rgba(255,215,0,0.5), 0 0 30px rgba(155,89,182,0.2); }
            }

            @keyframes star-twinkle {
                0%,100% { opacity:0.3; transform:scale(1); }
                50% { opacity:1; transform:scale(1.3); }
            }

            body::before {
                content: '✦';
                position: fixed;
                top: 15%;
                left: 8%;
                color: rgba(255,215,0,0.15);
                font-size: 24px;
                pointer-events: none;
                z-index: 9997;
                animation: star-twinkle 4s ease-in-out infinite;
            }

            body::after {
                content: '✦';
                position: fixed;
                bottom: 20%;
                right: 6%;
                color: rgba(155,89,182,0.2);
                font-size: 18px;
                pointer-events: none;
                z-index: 9997;
                animation: star-twinkle 5s ease-in-out infinite 1s;
            }
        `;
        document.head.appendChild(style);

        setTimeout(() => {
            const header = document.querySelector('.dashboard-header, .top-bar, header, .navbar');
            if (header && !header.querySelector('.time-lord-badge')) {
                const badge = document.createElement('span');
                badge.className = 'time-lord-badge';
                badge.innerHTML = '⏳ SENHOR DO TEMPO';
                badge.title = 'Tema exclusivo Nível 8 desbloqueado';
                header.appendChild(badge);
            }
        }, 500);
    }

    _injectMatrixEffects() {
        // Remove efeitos anteriores se existirem
        const existing = document.getElementById('matrix-hacker-effects');
        if (existing) existing.remove();

        // Remove badges de outros temas
        document.querySelectorAll('.hacker-badge, .time-lord-badge').forEach(b => b.remove());

        const style = document.createElement('style');
        style.id = 'matrix-hacker-effects';
        style.textContent = `
            /* Cursor piscante verde */
            * { caret-color: #00ff41 !important; }

            /* Scrollbar Matrix */
            ::-webkit-scrollbar { width: 6px; }
            ::-webkit-scrollbar-track { background: #000; }
            ::-webkit-scrollbar-thumb { background: #00ff41; border-radius: 0; }

            /* Seleção de texto */
            ::selection { background: rgba(0,255,65,0.3); color: #00ff41; }

            /* Glow nos inputs */
            input:focus, textarea:focus, select:focus {
                box-shadow: 0 0 0 1px #00ff41, 0 0 12px rgba(0,255,65,0.3) !important;
            }

            /* Badge Hacker no header */
            .hacker-badge {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                background: rgba(0,255,65,0.1);
                border: 1px solid rgba(0,255,65,0.4);
                border-radius: 4px;
                padding: 2px 8px;
                font-family: 'Courier New', monospace;
                font-size: 10px;
                color: #00ff41;
                letter-spacing: 2px;
                text-transform: uppercase;
                animation: hacker-pulse 2s ease-in-out infinite;
            }

            @keyframes hacker-pulse {
                0%, 100% { box-shadow: 0 0 4px rgba(0,255,65,0.3); }
                50% { box-shadow: 0 0 12px rgba(0,255,65,0.6); }
            }

            /* Glitch no título */
            @keyframes matrix-glitch {
                0%,89%,100% { text-shadow: 0 0 8px rgba(0,255,65,0.5); }
                90% { text-shadow: -1px 0 #ff0040, 1px 0 #00ff41; transform: translateX(-1px); }
                92% { text-shadow: 1px 0 #ff0040, -1px 0 #00ff41; transform: translateX(1px); }
                94% { text-shadow: 0 0 8px rgba(0,255,65,0.5); transform: none; }
            }

            /* Scan line sutil no fundo */
            body::after {
                content: '';
                position: fixed;
                inset: 0;
                background: repeating-linear-gradient(
                    0deg,
                    transparent,
                    transparent 2px,
                    rgba(0,255,65,0.015) 2px,
                    rgba(0,255,65,0.015) 4px
                );
                pointer-events: none;
                z-index: 9998;
            }
        `;
        document.head.appendChild(style);

        // Adiciona badge "HACKER" no header se existir
        setTimeout(() => {
            const existing = document.querySelector('.hacker-badge');
            if (existing) existing.remove();
        }, 500);
    }

    _showHackerModeCelebration(name, message) {
        // Desbloqueia o tema matrix_hacker automaticamente
        chrome.storage.local.set({ theme: 'matrix_hacker', hackerModeUnlocked: true });
        this.currentTheme = 'matrix_hacker';
        this.applyTheme();

        const overlay = document.createElement('div');
        overlay.id = 'hacker-celebration';
        overlay.style.cssText = `
            position:fixed;inset:0;z-index:99999;
            background:#000;
            display:flex;align-items:center;justify-content:center;
            font-family:'Courier New',monospace;
            overflow:hidden;
        `;

        // Canvas para o efeito Matrix
        overlay.innerHTML = `
            <canvas id="matrix-canvas" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.35;"></canvas>
            <div id="hacker-card" style="
                position:relative;z-index:2;
                border:1px solid #00ff41;
                border-radius:4px;
                padding:48px 40px;
                max-width:480px;width:90%;
                text-align:center;
                background:rgba(0,8,0,0.92);
                box-shadow:0 0 60px rgba(0,255,65,0.3), inset 0 0 60px rgba(0,255,65,0.03);
                opacity:0;
                transform:scale(0.9);
                transition: 0.8s cubic-bezier(0.34,1.56,0.64,1);
                transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
            ">
                <!-- Scan line effect -->
                <div style="position:absolute;inset:0;border-radius:4px;overflow:hidden;pointer-events:none;">
                    <div id="scan-line" style="
                        position:absolute;left:0;right:0;height:2px;
                        background:linear-gradient(90deg,transparent,rgba(0,255,65,0.6),transparent);
                        animation:scan 3s linear infinite;
                        top:0;
                    "></div>
                </div>

                <div style="color:#00ff41;font-size:11px;letter-spacing:6px;margin-bottom:24px;opacity:0.7;">
                    ██ ACESSO CONCEDIDO ██
                </div>

                <div style="font-size:72px;margin-bottom:16px;filter:drop-shadow(0 0 20px #00ff41);">💻</div>

                <div style="
                    font-size:36px;font-weight:900;
                    color:#00ff41;
                    text-shadow:0 0 20px #00ff41, 0 0 40px #00ff41;
                    letter-spacing:4px;
                    margin-bottom:8px;
                    animation:glitch 2s infinite;
                ">HACKER</div>

                <div style="color:#00ff41;font-size:11px;letter-spacing:3px;opacity:0.6;margin-bottom:28px;">
                    NÍVEL 7 DESBLOQUEADO
                </div>

                <div id="typewriter-msg" style="
                    color:#00cc33;font-size:14px;line-height:1.8;
                    margin-bottom:32px;min-height:60px;
                    border-left:2px solid #00ff41;
                    padding-left:12px;text-align:left;
                "></div>

                <div style="
                    background:rgba(0,255,65,0.08);
                    border:1px solid rgba(0,255,65,0.3);
                    border-radius:4px;
                    padding:12px 16px;
                    margin-bottom:28px;
                    font-size:12px;
                    color:#00ff41;
                    text-align:left;
                    letter-spacing:1px;
                ">
                    <div style="opacity:0.6;margin-bottom:6px;">// TEMA EXCLUSIVO DESBLOQUEADO</div>
                    <div>✓ Matrix Hacker Mode <span style="color:#00ff41;font-weight:bold;">ATIVO</span></div>
                    <div style="opacity:0.7;font-size:11px;margin-top:4px;">Disponível em Configurações → Temas</div>
                </div>

                <button id="hacker-close-btn" style="
                    width:100%;padding:16px;
                    background:transparent;
                    border:1px solid #00ff41;
                    border-radius:4px;
                    color:#00ff41;
                    font-family:'Courier New',monospace;
                    font-size:14px;font-weight:700;
                    letter-spacing:3px;
                    cursor:pointer;
                    transition: 0.3s ease;
                    transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                    text-transform:uppercase;
                " onmouseover="this.style.background='rgba(0,255,65,0.15)';this.style.boxShadow='0 0 20px rgba(0,255,65,0.4)'"
                   onmouseout="this.style.background='transparent';this.style.boxShadow='none'">
                    [ INICIAR SESSÃO ]
                </button>
            </div>

            <style>
                @keyframes scan {
                    0% { top: -2px; }
                    100% { top: 100%; }
                }
                @keyframes glitch {
                    0%,90%,100% { text-shadow: 0 0 20px #00ff41, 0 0 40px #00ff41; transform: none; }
                    92% { text-shadow: -2px 0 #ff0040, 2px 0 #00ff41; transform: translateX(-2px); }
                    94% { text-shadow: 2px 0 #ff0040, -2px 0 #00ff41; transform: translateX(2px); }
                    96% { text-shadow: 0 0 20px #00ff41; transform: none; }
                }
            </style>
        `;

        document.body.appendChild(overlay);

        // Matrix rain canvas
        const canvas = overlay.querySelector('#matrix-canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ<>{}[]|/\\';
        const fontSize = 14;
        const cols = Math.floor(canvas.width / fontSize);
        const drops = Array(cols).fill(1);

        const matrixInterval = setInterval(() => {
            ctx.fillStyle = 'rgba(0,0,0,0.05)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#00ff41';
            ctx.font = fontSize + 'px Courier New';
            drops.forEach((y, i) => {
                const char = chars[Math.floor(Math.random() * chars.length)];
                ctx.fillStyle = Math.random() > 0.95 ? '#fff' : '#00ff41';
                ctx.fillText(char, i * fontSize, y * fontSize);
                if (y * fontSize > canvas.height && Math.random() > 0.975) drops[i] = 0;
                drops[i]++;
            });
        }, 40);

        // Mostra o card após 600ms
        setTimeout(() => {
            const card = overlay.querySelector('#hacker-card');
            card.style.opacity = '1';
            card.style.transform = 'scale(1)';

            // Efeito typewriter na mensagem
            const msgEl = overlay.querySelector('#typewriter-msg');
            const fullMsg = `> ${message}\n\n> Tema "Matrix Hacker" desbloqueado e ativado.`;
            let i = 0;
            const typeInterval = setInterval(() => {
                msgEl.textContent = fullMsg.substring(0, i) + (i < fullMsg.length ? '█' : '');
                i++;
                if (i > fullMsg.length) clearInterval(typeInterval);
            }, 30);
        }, 600);

        overlay.querySelector('#hacker-close-btn').addEventListener('click', () => {
            clearInterval(matrixInterval);
            overlay.style.opacity = '0';
            overlay.style.transition = 'opacity 0.8s ease';
            setTimeout(() => overlay.remove(), 800);
        });
    }

    _showTimeLordCelebration(name, message) {
        chrome.storage.local.set({ theme: 'time_lord', timeLordUnlocked: true });
        this.currentTheme = 'time_lord';
        this.applyTheme();

        const overlay = document.createElement('div');
        overlay.id = 'timelord-celebration';
        overlay.style.cssText = `
            position:fixed;inset:0;z-index:99999;
            background:radial-gradient(ellipse at center, #0a0520 0%, #000 70%);
            display:flex;align-items:center;justify-content:center;
            font-family:'Georgia',serif;overflow:hidden;
        `;

        overlay.innerHTML = `
            <canvas id="portal-canvas" style="position:absolute;inset:0;width:100%;height:100%;"></canvas>

            <div id="timelord-card" style="
                position:relative;z-index:2;
                border:1px solid rgba(255,215,0,0.4);
                border-radius:20px;
                padding:48px 40px;
                max-width:480px;width:90%;
                text-align:center;
                background:rgba(5,2,20,0.88);
                box-shadow:0 0 80px rgba(255,215,0,0.2), 0 0 160px rgba(120,60,255,0.15), inset 0 0 80px rgba(255,215,0,0.03);
                opacity:0;
                transform:scale(0.85) translateY(30px);
                transition: 1s cubic-bezier(0.34,1.56,0.64,1);
                transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
            ">
                <!-- Portal ring -->
                <div style="position:absolute;inset:0;border-radius:20px;overflow:hidden;pointer-events:none;">
                    <div style="
                        position:absolute;top:-50%;left:-50%;width:200%;height:200%;
                        background:conic-gradient(from 0deg, transparent 0deg, rgba(255,215,0,0.06) 60deg, transparent 120deg);
                        animation:portal-spin 8s linear infinite;
                    "></div>
                </div>

                <div style="color:rgba(255,215,0,0.6);font-size:10px;letter-spacing:6px;margin-bottom:20px;font-family:'Courier New',monospace;">
                    ✦ CONQUISTA DESBLOQUEADA ✦
                </div>

                <div id="clock-emoji" style="font-size:80px;margin-bottom:12px;display:inline-block;animation:clock-pulse 2s ease-in-out infinite;">⏳</div>

                <div style="
                    font-size:38px;font-weight:900;
                    background:linear-gradient(135deg,#FFD700,#FFF8DC,#FFD700,#DAA520);
                    -webkit-background-clip:text;-webkit-text-fill-color:transparent;
                    background-clip:text;
                    letter-spacing:3px;margin-bottom:6px;
                    animation:gold-shimmer 3s ease-in-out infinite;
                    background-size:200% 200%;
                ">SENHOR DO TEMPO</div>

                <div style="color:rgba(255,215,0,0.5);font-size:10px;letter-spacing:4px;margin-bottom:28px;font-family:'Courier New',monospace;">
                    NÍVEL 8 — MESTRE DO TEMPO
                </div>

                <div id="timelord-msg" style="
                    color:rgba(255,240,180,0.85);font-size:14px;line-height:1.9;
                    margin-bottom:28px;min-height:60px;font-style:italic;
                    border-left:2px solid rgba(255,215,0,0.4);
                    padding-left:14px;text-align:left;
                "></div>

                <div style="
                    background:rgba(255,215,0,0.06);
                    border:1px solid rgba(255,215,0,0.2);
                    border-radius:10px;
                    padding:14px 16px;
                    margin-bottom:28px;
                    font-size:12px;
                    color:rgba(255,215,0,0.8);
                    text-align:left;
                    font-family:'Courier New',monospace;
                ">
                    <div style="opacity:0.5;margin-bottom:6px;">// TEMA EXCLUSIVO DESBLOQUEADO</div>
                    <div>✦ Portal Dourado <span style="color:#FFD700;font-weight:bold;">ATIVO</span></div>
                    <div style="opacity:0.6;font-size:11px;margin-top:4px;">Disponível em Configurações → Temas</div>
                </div>

                <button id="timelord-close-btn" style="
                    width:100%;padding:16px;
                    background:linear-gradient(135deg,rgba(255,215,0,0.15),rgba(180,120,255,0.1));
                    border:1px solid rgba(255,215,0,0.4);
                    border-radius:12px;
                    color:#FFD700;
                    font-family:'Georgia',serif;
                    font-size:15px;font-weight:700;
                    letter-spacing:2px;cursor:pointer;
                    transition: 0.3s ease;
                    transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                " onmouseover="this.style.background='rgba(255,215,0,0.2)';this.style.boxShadow='0 0 30px rgba(255,215,0,0.3)'"
                   onmouseout="this.style.background='linear-gradient(135deg,rgba(255,215,0,0.15),rgba(180,120,255,0.1))';this.style.boxShadow='none'">
                    ✦ Dominar o Tempo ✦
                </button>
            </div>

            <style>
                @keyframes portal-spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                @keyframes clock-pulse {
                    0%,100% { transform: scale(1) rotate(-5deg); filter: drop-shadow(0 0 10px rgba(255,215,0,0.4)); }
                    50% { transform: scale(1.15) rotate(5deg); filter: drop-shadow(0 0 25px rgba(255,215,0,0.8)); }
                }
                @keyframes gold-shimmer {
                    0%,100% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                }
                @keyframes particle-float {
                    0% { transform: translateY(100vh) rotate(0deg); opacity:0; }
                    10% { opacity:1; }
                    90% { opacity:0.8; }
                    100% { transform: translateY(-20px) rotate(720deg); opacity:0; }
                }
            </style>
        `;

        document.body.appendChild(overlay);

        // Canvas — Portal de partículas douradas
        const canvas = overlay.querySelector('#portal-canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const cx = canvas.width / 2;
        const cy = canvas.height / 2;

        // Partículas douradas
        const particles = Array.from({ length: 120 }, () => ({
            angle: Math.random() * Math.PI * 2,
            radius: Math.random() * 300 + 80,
            speed: (Math.random() * 0.008 + 0.003) * (Math.random() > 0.5 ? 1 : -1),
            size: Math.random() * 3 + 1,
            opacity: Math.random() * 0.8 + 0.2,
            color: Math.random() > 0.6 ? '#FFD700' : Math.random() > 0.5 ? '#FFF8DC' : '#9B59B6',
            trail: [],
        }));

        // Estrelas de fundo
        const stars = Array.from({ length: 200 }, () => ({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 1.5,
            twinkle: Math.random() * Math.PI * 2,
        }));

        let frame = 0;
        const portalInterval = setInterval(() => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            frame++;

            // Estrelas
            stars.forEach(s => {
                s.twinkle += 0.03;
                const alpha = 0.3 + Math.sin(s.twinkle) * 0.3;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255,255,255,${alpha})`;
                ctx.fill();
            });

            // Portal rings
            for (let r = 0; r < 4; r++) {
                const radius = 60 + r * 55 + Math.sin(frame * 0.02 + r) * 8;
                const alpha = 0.08 - r * 0.015;
                ctx.beginPath();
                ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(255,215,0,${alpha})`;
                ctx.lineWidth = 1;
                ctx.stroke();
            }

            // Partículas orbitais
            particles.forEach(p => {
                p.angle += p.speed;
                const x = cx + Math.cos(p.angle) * p.radius;
                const y = cy + Math.sin(p.angle) * p.radius * 0.45;

                p.trail.push({ x, y });
                if (p.trail.length > 8) p.trail.shift();

                // Trail
                p.trail.forEach((pt, i) => {
                    const a = (i / p.trail.length) * p.opacity * 0.4;
                    ctx.beginPath();
                    ctx.arc(pt.x, pt.y, p.size * 0.5, 0, Math.PI * 2);
                    ctx.fillStyle = p.color.replace(')', `,${a})`).replace('rgb', 'rgba').replace('#FFD700', `rgba(255,215,0,${a})`).replace('#FFF8DC', `rgba(255,248,220,${a})`).replace('#9B59B6', `rgba(155,89,182,${a})`);
                    ctx.fill();
                });

                // Partícula principal
                ctx.beginPath();
                ctx.arc(x, y, p.size, 0, Math.PI * 2);
                ctx.fillStyle = p.color;
                ctx.globalAlpha = p.opacity;
                ctx.fill();
                ctx.globalAlpha = 1;

                // Glow nas douradas
                if (p.color === '#FFD700') {
                    ctx.beginPath();
                    ctx.arc(x, y, p.size * 2.5, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255,215,0,0.08)';
                    ctx.fill();
                }
            });

            // Centro brilhante
            const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, 80);
            grd.addColorStop(0, `rgba(255,215,0,${0.06 + Math.sin(frame * 0.05) * 0.03})`);
            grd.addColorStop(0.5, `rgba(120,60,255,${0.03 + Math.sin(frame * 0.03) * 0.02})`);
            grd.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.beginPath();
            ctx.arc(cx, cy, 80, 0, Math.PI * 2);
            ctx.fillStyle = grd;
            ctx.fill();
        }, 16);

        // Mostra o card após 500ms
        setTimeout(() => {
            const card = overlay.querySelector('#timelord-card');
            card.style.opacity = '1';
            card.style.transform = 'scale(1) translateY(0)';

            // Typewriter dourado
            const msgEl = overlay.querySelector('#timelord-msg');
            const fullMsg = `"${message}"\n\nTema "Portal Dourado" desbloqueado e ativado.`;
            let i = 0;
            const typeInterval = setInterval(() => {
                msgEl.textContent = fullMsg.substring(0, i);
                i++;
                if (i > fullMsg.length) clearInterval(typeInterval);
            }, 25);
        }, 500);

        overlay.querySelector('#timelord-close-btn').addEventListener('click', () => {
            clearInterval(portalInterval);
            overlay.style.opacity = '0';
            overlay.style.transition = 'opacity 1s ease';
            setTimeout(() => overlay.remove(), 1000);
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

        document.body.appendChild(tourOverlay);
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
        const chartContainer = document.querySelector('.activity-chart');
        if (!chartContainer) return;

        chartContainer.innerHTML = '';
        const today = new Date();
        const last7Days = [];

        // Atualizar nomes dos dias (I18N)
        const weekdaysContainer = document.getElementById('weekdaysContainer');
        if (weekdaysContainer) {
            const weekdays = this.t('weekdays') || ["S", "T", "Q", "Q", "S", "S", "D"];
            weekdaysContainer.innerHTML = weekdays.map(day => `<span>${day}</span>`).join('');
        }

        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(today.getDate() - i);
            last7Days.push(d.toISOString().split('T')[0]);
        }

        const counts = last7Days.map(date => this.dailyStats[date] || 0);
        const maxCount = Math.max(...counts, 1);

        counts.forEach((count, index) => {
            const bar = document.createElement('div');
            bar.className = 'chart-bar';
            if (index === 6) bar.classList.add('active'); // Hoje é sempre o último

            const height = Math.max(5, (count / maxCount) * 100);
            bar.style.height = `${height}%`;
            bar.title = `${count} expansões em ${last7Days[index]}`;

            chartContainer.appendChild(bar);
        });
    }

    async openAgilson() {
        if (!this.quillEditor) {
            this.showAlert('Editor ainda não carregado. Clique no editor primeiro.', 'warning');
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
        document.body.appendChild(modal);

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
                    if (!self.quillEditor) return;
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
            if (!self.quillEditor) return;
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
            <div class="smart-vars-panel" style="max-width: 500px; max-height: 85vh; display: flex; flex-direction: column;">
                <div class="smart-vars-header" style="flex-shrink: 0;">
                    <h3 style="display: flex; align-items: center; gap: 10px;">📦 ${this.t('export_wizard_title') || 'Exportar Pack Personalizado'}</h3>
                    <button class="smart-vars-close">×</button>
                </div>

                <div class="smart-vars-content" style="padding: 24px; overflow-y: auto; flex: 1;">
                    <!-- Step 1: Naming -->
                    <div style="margin-bottom: 24px;">
                        <label style="display: block; font-size: 12px; font-weight: 700; color: var(--primary); margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">
                            ${this.t('export_step1_label') || '1. Nome do Pack'}
                        </label>
                        <input type="text" id="packNameInput"
                            placeholder="${this.t('export_name_placeholder') || 'Ex: RH_Docs, Resposta_Comercial'}"
                            style="width: 100%; font-family: 'Outfit'; font-weight: 500;">
                        <p style="font-size: 11px; color: var(--text-muted); margin-top: 6px;">
                            ${this.t('export_name_help') || 'Este será o nome do arquivo .json gerado.'}
                        </p>
                    </div>

                    <!-- Step 2: Selection -->
                    <div style="margin-bottom: 10px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                            <label style="display: block; font-size: 12px; font-weight: 700; color: var(--primary); text-transform: uppercase; letter-spacing: 0.5px; margin: 0;">
                                ${this.t('export_step2_label') || '2. Selecione os Grupos'}
                            </label>
                            <div style="display: flex; gap: 8px;">
                                <button class="smart-btn" id="exportSelectAll" style="padding: 4px 10px;">✅ Todos</button>
                                <button class="smart-btn" id="exportSelectNone" style="padding: 4px 10px;">❌ Nenhum</button>
                            </div>
                        </div>

                        <div id="exportGroupsList" style="
                            display: grid;
                            grid-template-columns: 1fr 1fr;
                            gap: 8px;
                            max-height: 250px;
                            overflow-y: auto;
                            background: rgba(0,0,0,0.2);
                            padding: 12px;
                            border-radius: 8px;
                            border: 1px solid var(--border);">

                            <!-- Checkboxes injected here -->
                        </div>
                    </div>
                </div>

                <div style="padding: 20px; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 12px; background: var(--surface); border-radius: 0 0 12px 12px; flex-shrink: 0;">
                    <button class="btn" id="exportCancelBtn" style="background: transparent; border: 1px solid var(--border); color: var(--text-muted);">
                        ${this.t('btn_cancel') || 'Cancelar'}
                    </button>
                    <button class="btn btn-primary" id="exportConfirmBtn">
                        📥 ${this.t('btn_export_pack') || 'Baixar Pack'}
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Populate Groups
        const listContainer = modal.querySelector('#exportGroupsList');
        groups.forEach(group => {
            const label = document.createElement('label');
            label.style.display = 'flex';
            label.style.alignItems = 'center';
            label.style.gap = '8px';
            label.style.cursor = 'pointer';
            label.style.fontSize = '12px';
            label.style.padding = '6px';
            label.style.borderRadius = '6px';
            label.style.transition = '0.2s';
            label.onmouseover = () => label.style.background = 'rgba(255,255,255,0.05)';
            label.onmouseout = () => label.style.background = 'transparent';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.value = group;
            checkbox.checked = true; // Default to all selected
            checkbox.style.width = '16px';
            checkbox.style.height = '16px';
            checkbox.style.accentColor = 'var(--primary)';

            label.appendChild(checkbox);
            label.appendChild(document.createTextNode(group));
            listContainer.appendChild(label);
        });

        // Focus Name Input
        setTimeout(() => modal.querySelector('#packNameInput').focus(), 100);

        // Handlers
        const close = () => modal.remove();
        modal.querySelector('.smart-vars-close').onclick = close;
        modal.querySelector('#exportCancelBtn').onclick = close;
        modal.onclick = (e) => { if (e.target === modal) close(); };

        // Select All/None
        modal.querySelector('#exportSelectAll').onclick = () => {
            listContainer.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = true);
        };
        modal.querySelector('#exportSelectNone').onclick = () => {
            listContainer.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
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
            chrome.storage.local.get(['hackerModeUnlocked', 'timeLordUnlocked'], (data) => {
                const hackerCard = document.getElementById('matrixHackerThemeCard');
                if (hackerCard) hackerCard.style.display = data.hackerModeUnlocked ? '' : 'none';
                const timeLordCard = document.getElementById('timeLordThemeCard');
                if (timeLordCard) timeLordCard.style.display = data.timeLordUnlocked ? '' : 'none';
            });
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
    async checkAutoSwitch() {
        const data = await chrome.storage.local.get(['autoSwitchTheme']);
        if (data.autoSwitchTheme) {
            await this.applyAutoSwitchTheme();
        }
    }

    // ========================================
    // 📊 ANALYTICS PESSOAL
    // ========================================

    updateAnalytics() {
        // Carregar dados de analytics do storage
        chrome.storage.local.get(['charsSaved', 'expansionCount', 'dailyStats', 'lastActiveDate', 'streakCount'], (data) => {
            const charsSaved = data.charsSaved || 0;
            const expansionCount = data.expansionCount || 0;
            const dailyStats = data.dailyStats || {};
            const lastActiveDate = data.lastActiveDate || null;
            let streakCount = data.streakCount || 0;

            // 1. Tempo Economizado (baseado em ~200 caracteres por minuto)
            // Tempo economizado = caracteres economizados / 200 CPM / 60 = horas
            const timeSavedHours = Math.round((charsSaved / 200 / 60) * 10) / 10;
            const timeSavedHoursElement = document.getElementById('timeSavedHours');
            if (timeSavedHoursElement) {
                if (timeSavedHours < 1) {
                    timeSavedHoursElement.textContent = Math.round(timeSavedHours * 60) + 'min';
                } else {
                    timeSavedHoursElement.textContent = timeSavedHours + 'h';
                }
            }

            // Badge de eficiência
            const efficiencyText = document.getElementById('efficiencyText');
            if (efficiencyText) {
                if (timeSavedHours > 10) {
                    efficiencyText.textContent = '🚀 Produtivo! 🎉';
                } else if (timeSavedHours > 5) {
                    efficiencyText.textContent = '⚡ Muito eficiente!';
                } else if (timeSavedHours > 1) {
                    efficiencyText.textContent = '📈 Bom progresso!';
                } else {
                    efficiencyText.textContent = '🌱 Começando...';
                }
            }

            // 2. Atualizar Streak
            const today = new Date().toDateString();
            const yesterday = new Date(Date.now() - 86400000).toDateString();

            if (lastActiveDate === today) {
                // Já active hoje, mantém o streak
            } else if (lastActiveDate === yesterday) {
                // Não active hoje ainda, mas active ontem - mantém streak (será incrementado quando usar)
            } else if (lastActiveDate !== today && lastActiveDate !== yesterday) {
                // Streak quebrado
                streakCount = 0;
            }

            const streakCountElement = document.getElementById('streakCount');
            if (streakCountElement) {
                streakCountElement.textContent = streakCount;
            }

            const streakIcon = document.getElementById('streakIcon');
            if (streakIcon) {
                if (streakCount >= 7) {
                    streakIcon.textContent = '🔥';
                } else if (streakCount >= 3) {
                    streakIcon.textContent = '⚡';
                } else {
                    streakIcon.textContent = '🌱';
                }
            }

            // 3. Top 5 Promptos mais usados
            const topSnippetsList = document.getElementById('topSnippetsList');
            if (topSnippetsList) {
                // Ordenar snippets por uso
                const sortedSnippets = Object.entries(this.snippets)
                    .map(([trigger, snippet]) => ({
                        trigger,
                        ...snippet
                    }))
                    .sort((a, b) => (b.usage || 0) - (a.usage || 0))
                    .slice(0, 5);

                if (sortedSnippets.length === 0) {
                    topSnippetsList.innerHTML = '<p style="font-size:11px;color:var(--text-muted);text-align:center;padding:20px;">Crie seus primeiros promptos para ver estatísticas!</p>';
                } else {
                    const maxUsage = sortedSnippets[0].usage || 1;
                    topSnippetsList.innerHTML = sortedSnippets.map((snippet, index) => `
                        <div class="top-snippet-item">
                            <div class="top-snippet-rank">${index + 1}</div>
                            <div class="top-snippet-info">
                                <div style="display:flex;align-items:center;gap:8px;">
                                    <span class="top-snippet-trigger">${snippet.trigger}</span>
                                </div>
                                <div class="top-snippet-count">${snippet.usage || 0} usos</div>
                                <div class="top-snippet-bar">
                                    <div class="top-snippet-bar-fill" style="width:${((snippet.usage || 0) / maxUsage * 100)}%"></div>
                                </div>
                            </div>
                        </div>
                    `).join('');
                }
            }

            // 4. Top 5 Variáveis mais usadas
            const topVariablesList = document.getElementById('topVariablesList');
            if (topVariablesList) {
                chrome.storage.local.get(['variableUsage'], (data) => {
                    const variableUsage = data.variableUsage || {};
                    const sortedVariables = Object.entries(variableUsage)
                        .map(([name, count]) => ({ name, count }))
                        .sort((a, b) => b.count - a.count)
                        .slice(0, 5);

                    if (sortedVariables.length === 0) {
                        topVariablesList.innerHTML = '<p style="font-size:11px;color:var(--text-muted);text-align:center;padding:20px;">Use variáveis para ver estatísticas!</p>';
                    } else {
                        const maxCount = sortedVariables[0].count || 1;
                        topVariablesList.innerHTML = sortedVariables.map((variable, index) => `
                            <div class="top-variable-item">
                                <div class="top-variable-rank">${index + 1}</div>
                                <div class="top-variable-info">
                                    <div style="display:flex;align-items:center;gap:8px;">
                                        <span class="top-variable-name">{{${variable.name}}}</span>
                                    </div>
                                    <div class="top-variable-count">${variable.count} usos</div>
                                    <div class="top-variable-bar">
                                        <div class="top-variable-bar-fill" style="width:${(variable.count / maxCount * 100)}%"></div>
                                    </div>
                                </div>
                            </div>
                        `).join('');
                    }
                });
            }

            // 5. Atualizar streak quando usar um prompto
            this.updateStreakOnUse = () => {
                const today = new Date().toDateString();
                chrome.storage.local.get(['lastActiveDate', 'streakCount'], (data) => {
                    let newStreak = data.streakCount || 0;
                    if (data.lastActiveDate !== today) {
                        newStreak++;
                        chrome.storage.local.set({
                            lastActiveDate: today,
                            streakCount: newStreak
                        });
                        document.getElementById('streakCount').textContent = newStreak;
                    }
                });
            };
        });
    }

    // ========================================
    // 📋 SMART TEMPLATES
    // ========================================

    importSmartTemplate(templateId) {
        const templates = {
            // LinkedIn Templates
            'linkedin-post': {
                trigger: '/lipost',
                title: 'LinkedIn Post',
                group: 'LinkedIn',
                content: `<h2>💡 Insights da Semana</h2>

<p>Após analisar diversos cases de sucesso, percebi um padrão comum entre as empresas que mais crescem no mercado atual:</p>

<strong>🎯 Foco em solução, não em produto.</strong>

<p>Quando você entende profundamente o problema do seu cliente, a solução se torna natural.</p>

<p>Algumas perguntas que me fazem frequentemente:</p>

<ul>
<li>Como começar?</li>
<li>Quanto tempo leva?</li>
<li>Qual o investimento?</li>
</ul>

<p>📌 <strong>Resposta:</strong> O mais importante é dar o primeiro passo. Deixa eu te contar uma história...</p>

<p>---</p>

<p>Quer saber mais? Comenta abaixo 👇</p>

<p>#Insights #Empreendedorismo #Crescimento #Business #DesenvolvimentoPessoal</p>`
            },
            'linkedin-connection': {
                trigger: '/liconn',
                title: 'LinkedIn Connection',
                group: 'LinkedIn',
                content: `Olá {{nome}},

Vi seu perfil e achei muito interessante seu trabalho em {{empresa_area}}.

Gostaria de nos conectarmos para trocar experiências sobre {{topico_relevante}}.

Aguardo seu retorno!

Abraço,
{{seu_nome}}`
            },
            // Email Templates
            'email-followup': {
                trigger: '/emailfollow',
                title: 'Email Follow-up',
                group: 'Email',
                content: `Olá {{nome}},

Hope you're doing well! 👋

Following up on our meeting last {{dia_semana}} about {{topico_discutido}}.

As discussed, I'll be sending over {{acao_acordada}} by {{prazo}}.

Please let me know if you have any questions in the meantime.

Best regards,
{{seu_nome}}`
            },
            'email-intro': {
                trigger: '/emailintro',
                title: 'Email Apresentação',
                group: 'Email',
                content: `Assunto: Apresentação - {{empresa/projeto}}

Olá {{nome}},

Meu nome é {{seu_nome}} e sou {{seu_cargo}} na {{sua_empresa}}.

Entrei em contato porque {{motivo_contato}} e acredito que podemos agregar valor um ao outro.

<strong>Quem somos:</strong>
{{breve_descricao_empresa}}

<strong>Como podemos ajudar:</strong>
{{proposta_valor}}

Gostaria de agendar uma call para discutirmos melhor? Disponho {{disponibilidade}}.

Atenciosamente,
{{seu_nome}}
{{seu_cargo}}
{{contato}}`
            },
            'email-thanks': {
                trigger: '/emailthanks',
                title: 'Email Agradecimento',
                group: 'Email',
                content: `Assunto: Obrigado pela oportunidade!

Olá {{nome}},

Gostaria de agradecer pela oportunidade de conversar com você e sua equipe hoje sobre a posição de {{cargo}}.

A experiência foi muito enriquecedora, e estou ainda mais animado com a possibilidade de fazer parte da {{empresa}}.

Conforme combinado, estou à disposição para qualquer dúvida adicional e aguardo ansiosamente o retorno.

Atenciosamente,
{{seu_nome}}
{{telefone}}
{{email}}`
            },
            // Slack Templates
            'slack-update': {
                trigger: '/slackupd',
                title: 'Slack Status Update',
                group: 'Slack',
                content: `📊 <strong>Weekly Team Update</strong>

Hey team! 👋

Here's what we accomplished this week:

✅ <strong>Completed:</strong>
• {{tarefa_1}}
• {{tarefa_2}}
• {{tarefa_3}}

🚧 <strong>In Progress:</strong>
• {{tarefa_andamento_1}}
• {{tarefa_andamento_2}}

⚠️ <strong>Blockers:</strong>
• {{bloqueador_1}}

📅 <strong>Next Week Priorities:</strong>
1. {{prioridade_1}}
2. {{prioridade_2}}

Let me know if you have any questions!`
            },
            'slack-reminder': {
                trigger: '/slackrem',
                title: 'Slack Reminder',
                group: 'Slack',
                content: `⏰ <strong>Reminder</strong>

Hi team! Just a friendly reminder that {{evento_tarefa}} is due by {{prazo}}.

Please make sure to {{acao_necessaria}}.

Thanks! 🙏`
            },
            // Documentation Templates
            'doc-readme': {
                trigger: '/docreadme',
                title: 'README Template',
                group: 'Documentation',
                content: String.raw`# {{nome_projeto}}

{{descricao_curta}}

## 🚀 Features

- ✨ Feature 1
- ✨ Feature 2
- ✨ Feature 3

## 📦 Installation

\`\`\`bash
npm install {{nome_pacote}}
\`\`\`

## 🔧 Usage

\`\`\`javascript
import { something } from '{{nome_pacote}}';

const result = something({
  option1: 'value',
  option2: true
});
console.log(result);
\`\`\`

## 📖 API Reference

### \`functionName(options)\`

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| \`option1\` | \`string\` | \`'default'\` | Description |
| \`option2\` | \`boolean\` | \`false\` | Description |

## 🤝 Contributing

1. Fork this repository
2. Create your feature branch (\`git checkout -b feature/AmazingFeature\`)
3. Commit your changes (\`git commit -m 'Add some AmazingFeature'\`)
4. Push to the branch (\`git push origin feature/AmazingFeature\`)
5. Open a Pull Request

## 📄 License

MIT License - see LICENSE file for detalhes.`
            },
            'doc-api': {
                trigger: '/docapi',
                title: 'API Endpoint Docs',
                group: 'Documentation',
                content: String.raw`## {{method}} {{endpoint}}

{{descricao_endpoint}}

### Authorization

\`\`\`
{{tipo_autorizacao}}: {{token_explicacao}}
\`\`\`

### Request Body

\`\`\`json
{
  "param1": "string",  // Required. Description
  "param2": "boolean", // Optional. Default: \`false\`
  "param3": "number"   // Optional. Range: 1-100
}
\`\`\`

### Response Success (200)

\`\`\`json
{
  "success": true,
  "data": {
    "id": "string",
    "created_at": "datetime"
  }
}
\`\`\`

### Response Error (400)

\`\`\`json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Description"
  }
}
\`\`\`

### Examples

\`\`\`bash
curl -X {{method}} {{url_base}}{{endpoint}} \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"param1": "value"}'
\`\`\``
            },
            'doc-comment': {
                trigger: '/doccmmt',
                title: 'Code Comment',
                group: 'Documentation',
                content: String.raw`/**
 * {{nome_funcao}}
 *
 * {{descricao_curta}}
 *
 * @param {tipo} {{nome_param}} - {{descricao_param}}
 * @returns {tipo} {{descricao_retorno}}
 *
 * @example
 * \`\`\`javascript
 * const result = {{nome_funcao}}({{exemplo_parametros}});
 * console.log(result); // {{exemplo_retorno}}
 * \`\`\`
 *
 * @throws {ErrorType} Description of when this error is thrown
 *
 * @see {@link link_relacionado} for more info
 * @since v1.0.0
 */
function {{nome_funcao}}({{params}}) {
  // TODO: Implementar lógica
  return result;
}`
            },
            // Corporate Templates - HUB Corporate 360
            'corp-menu': {
                trigger: '/menu.corp',
                title: 'HUB Corporate 360',
                group: '📋 Smart Templates',
                content: `<h1>🏢 HUB Corporate 360</h1><p>Seu ecossistema de produtividade está ativo. Use os gatilhos abaixo:</p><ul><li>💰 <b>Vendas:</b> <code>/vd.pitch</code>, <code>/vd.follow</code></li><li>🛒 <b>Compras:</b> <code>/cp.cot</code>, <code>/cp.conf</code></li><li>📜 <b>Contratos:</b> <code>/ct.analise</code>, <code>/ct.venc</code></li><li>👥 <b>RH/DP:</b> <code>/rh.vaga</code>, <code>/dp.ferias</code></li><li>⚖️ <b>Fiscal:</b> <code>/tax.guia</code></li><li>📊 <b>Contábil:</b> <code>/acc.balanco</code></li><li>📢 <b>Marketing:</b> <code>/mk.post</code></li></ul>`
            },
            'corp-pitch': {
                trigger: '/vd.pitch',
                title: 'Vendas - Pitch',
                group: '📋 Smart Templates',
                content: `{{SAUDACAO}}, {{nomeDestinatario}}!<br><br>Notei seu trabalho na <b>{{userCompany}}</b>. Analisando seu contexto:<br>==IA INSIGHT:==<br>{{gemini:Crie uma abordagem de vendas curta para {{nomeDestinatario}}, focada em como nossa solução resolve o problema de eficiência operacional. Contexto: {{selectedText}}}}<br><br>Podemos falar na {{selecionar:Segunda, Terça, Quarta}}?<br><br>Atenciosamente,<br>{{userName}}`
            },
            'corp-cotacao': {
                trigger: '/cp.cot',
                title: 'Compras - Cotação',
                group: '📋 Smart Templates',
                content: `<b>SOLICITAÇÃO DE COTAÇÃO - ID {{UUID}}</b><br><br>Olá,<br>Precisamos de orçamento para:<br>📦 Item: {{input:O que você precisa?}}<br>🔢 Qtd: {{input:Quantidade}}<br>📅 Entrega esperada: {{calendario:Prazo}}<br><br>Responder para: {{userEmail}}`
            },
            'corp-contrato': {
                trigger: '/ct.analise',
                title: 'Contratos - Análise',
                group: '📋 Smart Templates',
                content: `<h3>📜 Análise de Minuta Contratual</h3><p><b>Data:</b> {{DATA}}</p><hr>{{gemini:Atue como um analista jurídico. Revise o texto abaixo e destaque em negrito cláusulas de rescisão, multas e responsabilidades. Liste pontos de atenção: {{clipboard}}}<br><br>#FF0000:Revisão gerada por IA.#`
            },
            'corp-rh-vaga': {
                trigger: '/rh.vaga',
                title: 'RH - Vaga',
                group: '📋 Smart Templates',
                content: `🚀 <b>VAGA ABERTA: {{input:Cargo}}</b><br><hr>Buscamos alguém {{selecionar:Júnior, Pleno, Sênior}} para atuar em modelo {{selecionar:Remoto, Híbrido}}.<br><br><b>Requisitos:</b><br>{{gemini:Liste 4 requisitos técnicos essenciais para {{input:Cargo}}.}}<br><br>Candidate-se em: {{input:Link da Vaga}}`
            },
            'corp-dp-ferias': {
                trigger: '/dp.ferias',
                title: 'DP - Férias',
                group: '📋 Smart Templates',
                content: `📢 <b>COMUNICADO DE FÉRIAS</b><br><br>Olá {{input:Nome}},<br>Suas férias foram aprovadas!<br>📅 Início: {{calendario:Data Início}}<br>📅 Retorno: {{data:+30_dias:DD/MM/YYYY}}<br><br>Desejamos um ótimo descanso!<br>Equipe de DP - {{userCompany}}`
            },
            'corp-tax-guia': {
                trigger: '/tax.guia',
                title: 'Fiscal - Guia',
                group: '📋 Smart Templates',
                content: `📌 <b>AVISO DE VENCIMENTO DE TRIBUTOS</b><br><br>Prezado cliente {{input:Empresa}},<br>A guia de {{selecionar:DAS, ICMS, ISS, IRPJ}} referente ao mês {{DATA:MM/YYYY}} já está disponível.<br>💰 Valor: R$ {{input:Valor}}<br>📅 Vencimento: {{calendario:Vencimento}}<br><br>Evite multas, pague em dia.`
            },
            'corp-acc-balanco': {
                trigger: '/acc.balanco',
                title: 'Contábil - Balanço',
                group: '📋 Smart Templates',
                content: `📊 <b>ANÁLISE PATRIMONIAL RÁPIDA</b><br><br><b>Período:</b> {{input:Trimestre}}<br><b>Status:</b> {{selecionar:Lucro, Prejuízo, Ponto de Equilíbrio}}<br><hr>{{gemini:Resuma os principais indicadores financeiros para um cliente não-contabilista com base nestes dados: {{clipboard}}}}`
            },
            'corp-mk-post': {
                trigger: '/mk.post',
                title: 'Marketing - Post',
                group: '📋 Smart Templates',
                content: `📱 <b>CONTEÚDO PARA REDES SOCIAIS</b><br><br><b>Tema:</b> {{input:Assunto do Post}}<br><b>Tom:</b> {{selecionar:Inspirador, Educativo, Promoção}}<br><hr>{{gemini:Crie um post de Instagram engajador sobre {{input:Assunto do Post}}. Use emojis e CTA forte.}}`
            }
        };

        const template = templates[templateId];
        if (!template) {
            this.showAlert('Template não encontrado!', 'error');
            return;
        }

        // Verificar se já existe
        if (this.snippets[template.trigger]) {
            this.showAlert('⚠️ Ja existe um prompto com o atalho "' + template.trigger + '". Delete-o primeiro ou escolha outro nome.', 'warning');
            return;
        }

        // Adicionar o template
        this.snippets[template.trigger] = {
            expansion: template.content,
            group: template.group,
            type: 'html',
            usage: 0,
            pinned: false
        };

        // Salvar e atualizar
        this.saveData();
        this.updateUI();
        this.notifyContentScripts({ action: 'reloadSnippets' });

        // Mostrar toast de sucesso
        this.showSmartToast('✅ "' + template.title + '" importado com sucesso!');

        // Fechar modal
        document.getElementById('smartTemplatesModal').style.display = 'none';

        // Preencher os campos do editor
        const triggerInput = document.getElementById('newTrigger');
        const newGroupInput = document.getElementById('newGroup');
        if (triggerInput && newGroupInput && this.quillEditor) {
            triggerInput.value = template.trigger;
            newGroupInput.value = template.group;
            this.quillEditor.setContents([]);
            this.quillEditor.clipboard.dangerouslyPasteHTML(0, template.content);
            this.updateCharCounter();
            triggerInput.focus();
        }
    }

    showSmartToast(message) {
        // Remover toast anterior se existir
        const existingToast = document.querySelector('.smart-toast');
        if (existingToast) existingToast.remove();

        // Criar novo toast
        const toast = document.createElement('div');
        toast.className = 'smart-toast';
        toast.textContent = message;
        document.body.appendChild(toast);

        // Mostrar
        setTimeout(() => toast.classList.add('show'), 10);

        // Remover após 3 segundos
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// Helper global para os botões da toolbar
window.insertVar = async function (text) {
    console.log('[insertVar] Chamado com:', text);

    const editorContainer = document.getElementById('editor-container');
    if (!editorContainer) { console.error('[insertVar] Editor container não encontrado!'); return; }
    if (!window.promptoManager) { console.error('[insertVar] window.promptoManager não existe!'); return; }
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

// Funções de Variáveis Sociais (CNPJ e CEP) — compartilhadas entre popup e dashboard
if (!window._processSocialVars) {
    window._processSocialVars = async function (content) {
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
                    return [`Razão Social: ${razao}`, fantasia && fantasia !== razao ? `Nome Fantasia: ${fantasia}` : '',
                    `CNPJ: ${cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')}`,
                    `Endereço: ${enderecoCompleto}`, cnae ? `CNAE: ${cnae}` : '',
                    situacao ? `Situação: ${situacao}` : '', abertura ? `Data de Abertura: ${abertura}` : '', `Regime Tributário: ${regime.regime}`,
                    regime.porte ? `Porte: ${regime.porte}` : '', telefone ? `Telefone: ${telefone}` : '',
                    email ? `Email: ${email}` : ''].filter(Boolean).join('\n');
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
}

// 📊 Extensão da classe: Update character counter (Dashboard)
PopupManager.prototype.updateCharCounter = function () {
    if (!this.quillEditor) return;

    const text = this.quillEditor.getText();
    const charCount = text.trim().length;
    const maxChars = (window.PromptoShared && window.PromptoShared.MAX_CHARS) || 50000;

    if (window.PromptoShared && typeof window.PromptoShared.charLimitLabel === 'function') {
        const charLimit = document.getElementById('charLimitDash');
        if (charLimit) charLimit.textContent = window.PromptoShared.charLimitLabel();
    }

    const charCountElement = document.getElementById('charCountDash');
    const charProgressFill = document.getElementById('charProgressFillDash');

    console.log('[Dashboard] updateCharCounter:', charCount, 'chars | Element found:', !!charCountElement, !!charProgressFill);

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
    symbols: { n: 'Símbolos', i: '⚠️', e: ['⚠️', '🚸', '⛔', '🚫', '🚳', '🚭', '🚯', '🚱', '🚷', '📵', '🔞', '☢️', '☣️', '⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️', '↕️', '↔️', '↩️', '↪️', '⤴️', '⤵️', '🔃', '🔄', '🔙', '🔚', '🔛', '🔜', '🔝', '🛐', '⚛️', '🕉️', '✡️', '☸️', '☯️', '✝️', '☦️', '☪️', '☮️', '🕎', '🔯', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓', '⛎', '🔀', '🔁', '🔂', '▶️', '⏩', '⏭️', '⏯️', '◀️', '⏪', '⏮️', '🔼', '⏫', '🔽', '⏬', '⏸️', '⏹️', '⏺️', '⏏️', '🎦', '🔅', '🔆', '📶', '📳', '📴', '♀️', '♂️', '⚕️', '♾️', '♻️', '⚜️', '🔱', '📛', '🔰', '⭕', '✅', '☑️', '✔️', '✖️', '❌', '❎', '➕', '➖', '➗', '➰', '➿', '〽️', '✳️', '✴️', '❇️', '‼️', '⁉️', '❓', '❔', '❕', '❗', '〰️', '©️', '®️', '™️', '#️⃣', '*️⃣', '0️⃣', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟', '🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '🟤', '⚫', '⚪', '🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '🟫', '⬛', '⬜', '🔶', '🔷', '🔸', '🔹', '🔺', '🔻', '💠', '🔘', '🔳', '🔲'] },
    flags: { n: 'Bandeiras', i: '🏳️', e: ['🏳️', '🏳️‍🌈', '🏳️‍⚧️', '🏴', '🏴‍☠️', '🏁', '🚩', '🎌', '🇧🇷', '🇺🇸', '🇬🇧', '🇦🇷', '🇵🇹', '🇪🇸', '🇫🇷', '🇩🇪', '🇮🇹', '🇯🇵', '🇨🇳', '🇰🇷', '🇲🇽', '🇨🇦', '🇦🇺', '🇮🇳', '🇷🇺', '🇺🇦'] }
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
            const names = EMOJI_NAMES[x];
            b.title = names ? `${x} - ${names}` : 'Inserir ' + x;
            b.addEventListener('click', () => this.ie(x));
            this.g.appendChild(b);
        });
    }

    async addRecent(emoji) {
        this.recent = this.recent.filter(e => e !== emoji);
        this.recent.unshift(emoji);
        if (this.recent.length > this.maxRecent) {
            this.recent = this.recent.slice(0, this.maxRecent);
        }
        EMOJI_DATA.recent.e = this.recent;
        await this.sc();
    }

    ie(e) {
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
    // Quill is lazy-loaded; do not warn here.
    window.promptoManager = new PopupManager();
    window.dashboardInstance = window.promptoManager; // alias para o botão de teste
    window.emojiPicker = new EmojiPicker();
    window.emojiPicker.i();
    if (window.promptoManager.quillEditor) window.emojiPicker.sq(window.promptoManager.quillEditor);
});
