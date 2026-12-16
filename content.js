// Prompto - Content Script OTIMIZADO (Compatível com Storage Comprimido)

(function () {
    if (window.PromptInstanceInitialized) {
        if (window.textExpanderInstance) {
            window.textExpanderInstance.loadSnippets();
        }
        return;
    }
    window.PromptInstanceInitialized = true;

    // ==========================================
    // PROMPTO CONTENT SCRIPT v1.1 (Shadow DOM)
    // ==========================================

    let enabled = true;
    let formattingEnabled = true;
    let snippets = {};

    // Launcher feature removed as per user request

    // ==========================================
    // EXISTING LOGIC (Text Expansion)
    // ==========================================

    class TextExpander {
        constructor() {
            this.snippets = {};
            this.variableUsage = {}; // Rastreia uso de variáveis
            this.lastKeyTime = 0;
            this.typingBuffer = '';
            this.maxBufferLength = 50;
            this.isEnabled = true;
            this.formattingEnabled = true;
            this.debugMode = false;

            // UI Components
            this.shadowRoot = null;
            this.pickerElement = null;
            this.modalElement = null;
            this.filteredItems = []; // Renomeado de filteredSnippets
            this.selectedIndex = 0;
            this.pickerState = 'groups'; // 'groups' ou 'snippets'
            this.selectedGroup = null;
            this.isExpanding = false;
            this.lastActiveElement = null; // Rastreia o campo de texto real
            this.welcomeShown = true; // Valor seguro por padrão
            this.bangList = null; // cache de bangs {bang, nome, url} (null = não carregado)

            this.init();
        }

        async init() {
            await this.loadSnippets();
            await this.loadBangs();
            this.setupEventListeners();

            if (this.debugMode) {
                console.log('🚀 Prompto otimizado iniciado!');
                console.log('📝 Promptos carregados:', Object.keys(this.snippets).length);
                console.log('🎨 Formatação:', this.formattingEnabled ? 'ATIVADA' : 'DESATIVADA');
            }
        }

        async loadSnippets() {
            try {
                const data = await chrome.storage.local.get(['snippets', 'isEnabled', 'formattingEnabled', 'language', 'geminiApiKey', 'geminiModel', 'welcomeShown', 'variableUsage', 'theme', 'charsSaved']);
                this.snippets = this.decompressAndAdaptSnippets(data.snippets || this.getDefaultSnippets());
                this.charsSaved = data.charsSaved || 0;
                this.level = this.calculateLevel(this.charsSaved);
                this.isEnabled = data.isEnabled !== false;
                this.formattingEnabled = data.formattingEnabled !== false;
                this.currentLang = data.language || 'pt-BR';
                this.translations = (typeof translations !== 'undefined') ? translations : {};
                this.geminiApiKey = data.geminiApiKey || '';
                this.geminiModel = (typeof PromptoShared !== 'undefined')
                    ? PromptoShared.sanitizeGeminiModel(data.geminiModel)
                    : (data.geminiModel || 'gemini-3.5-flash');
                this.welcomeShown = data.welcomeShown === true;
                this.variableUsage = data.variableUsage || {};
                this.currentTheme = data.theme || 'dark';

                // Aplicar tema ao shadow DOM se já estiver inicializado
                if (this.shadowRoot) {
                    this.applyThemeToShadow();
                }
            } catch (error) {
                console.error('Erro ao carregar dados do Prompto:', error);
                this.snippets = this.decompressAndAdaptSnippets(this.getDefaultSnippets());
                this.translations = {};
                this.currentTheme = 'dark';
            }
        }

        // Bangs: atalhos !gatilho cadastrados na Central de Links (S360)
        async loadBangs() {
            try {
                const data = await chrome.storage.local.get(['s360_links_v1']);
                const links = (data.s360_links_v1 && data.s360_links_v1.links) || [];
                this.bangList = links
                    .filter(l => l && typeof l.bang === 'string' && l.bang)
                    .map(l => ({ bang: l.bang, nome: l.nome, url: l.url }));
            } catch (e) {
                this.bangList = [];
            }
        }

        t(key) {
            if (this.translations[this.currentLang] && this.translations[this.currentLang][key]) {
                return this.translations[this.currentLang][key];
            }
            return key; // Fallback
        }

        // NOVO: Suporta tanto formato comprimido quanto não comprimido
        decompressAndAdaptSnippets(rawSnippets) {
            const decompressed = {};

            for (const trigger in rawSnippets) {
                if (rawSnippets.hasOwnProperty(trigger)) {
                    const value = rawSnippets[trigger];

                    // Formato comprimido: {e: expansion, g: group, t: type, u: usage}
                    if (value && typeof value === 'object' && value.e !== undefined) {
                        decompressed[trigger] = {
                            expansion: value.e,
                            group: value.g || 'Geral',
                            usage: value.u || 0
                        };
                    }
                    // Formato normal: {expansion: ..., group: ..., type: ..., usage: ...}
                    else if (value && typeof value === 'object' && value.expansion !== undefined) {
                        decompressed[trigger] = {
                            expansion: value.expansion,
                            group: value.group || 'Geral',
                            usage: value.usage || 0
                        };
                    }
                    // Formato legado: string simples
                    else if (typeof value === 'string') {
                        decompressed[trigger] = {
                            expansion: value,
                            group: 'Geral',
                            usage: 0
                        };
                    }
                }
            }

            return decompressed;
        }

        getDefaultSnippets() {
            return {
                '/boasvindas': {
                    expansion: '{{SAUDACAO}}, {{nomeDestinatario}}!\n\nSeja muito bem-vindo à nossa equipe. É um prazer ter você conosco!',
                    group: '🛒 Vendas & Atendimento'
                },
                '/reuniao': {
                    expansion: '{{SAUDACAO}}!\n\nGostaria de agendar uma breve reunião para falarmos sobre {{input:Assunto}}.\n\nQual destes horários fica melhor para você?\n{{selecionar:Segunda-feira às 10h, Terça-feira às 14h, Quarta-feira às 09h}}',
                    group: '📅 Agendas'
                },
                '/atestado': {
                    expansion: 'Recebi o atestado médico do colaborador {{input:Nome do Funcionário}} referente ao dia {{calendario:Data do Atestado}}.\n\nDocumento processado em: {{DATA_EXTENSO}} por {{userName}}.',
                    group: '🏢 RH & Depto Pessoal'
                },
                '/followup': {
                    expansion: 'Oi {{nomeDestinatario}},\n\nEscrevo sobre o e-mail "{{assuntoEmail}}".\n\n{{se_vazio:assuntoEmail|Ainda não tive seu retorno sobre a proposta anterior. Teria alguma novidade?}}',
                    group: '🛒 Vendas & Atendimento'
                },
                '/resumo': {
                    expansion: '{{SAUDACAO}}!\n\nFiz um resumo desta página para você:\n📌 *Título:* {{pageTitle}}\n🔗 *Link:* {{pageURL}}\n\n🤖 *Resumo IA:* {{gemini:Resuma os 3 pontos principais deste site: {{pageURL}}}}',
                    group: '✨ Inteligência Artificial'
                },
                '/formatar': {
                    expansion: 'Ajuste de cadastro realizado:\n\n👤 *NOME:* {{MAIUSCULO:{{input:Nome Completo}}}}\n📂 *SETOR:* {{MAIUSCULO:{{input:Departamento}}}}\n📝 *NOTA:* {{MINUSCULO:{{input:Observação}}}}',
                    group: '⚙️ Utilitários'
                },
                '/copia': {
                    expansion: '{{SAUDACAO}},\n\nConforme conversamos, segue a informação que eu havia copiado:\n\n<blockquote>{{clipboard}}</blockquote>',
                    group: '⚙️ Utilitários'
                },
                '/validador': {
                    expansion: 'Relatório Final - ID: {{UUID}}\nData: {{DATA:DD/MM/YYYY}} às {{HORA}}\n\nVerificado por: {{userEmail}}\nStatus: ✅ VALIDADO',
                    group: '⚙️ Utilitários'
                },
                '/ia-traduzir': {
                    expansion: '{{gemini:Traduza o seguinte texto para Inglês mantendo o tom profissional: {{clipboard}}}}',
                    group: '✨ Inteligência Artificial'
                }
            };
        }

        setupEventListeners() {
            document.addEventListener('keydown', (e) => this.handleKeyDown(e), true);
            document.addEventListener('keyup', (e) => this.handleKeyUp(e), true);
            document.addEventListener('input', (e) => this.handleInput(e), true);
            document.addEventListener('compositionend', (e) => this.handleInput(e), true);
            document.addEventListener('beforeinput', (e) => this.handleBeforeInput(e), true);
            document.addEventListener('focusin', (e) => this.handleFocusIn(e), true);

            // ✅ NOVO: Shift+Ctrl+Space para abrir assistente de busca rápida
            document.addEventListener('keydown', (e) => {
                if (e.shiftKey && e.ctrlKey && e.code === 'Space') {
                    e.preventDefault();
                    this.showQuickAssistant();
                }
            }, true);

            // ✅ Ctrl+Space: barra de bangs (atalho principal).
            //    - em window + captura e registrado no document_start: roda antes de
            //      qualquer listener da página (o app do ADP engolia o atalho
            //      quando ele estava em document);
            //    - Ctrl+Alt+Space e Ctrl+Alt+. continuam aceitos como alternativa,
            //      porque em teclado ABNT2 o Ctrl+Alt é o AltGr e o Chrome pode
            //      marcar o evento como composição;
            //    - em apps que usam Ctrl+Space nativamente (Google Sheets) a tecla
            //      é devolvida à página — ver ctrlSpaceReservadoPelaPagina();
            //    - sem guard de isComposing, pelo mesmo motivo do AltGr.
            if (window.top === window) {
                window.addEventListener('keydown', (e) => {
                    if (e.shiftKey || e.metaKey || e.repeat) return;
                    const comCtrl = e.ctrlKey && !e.altKey;
                    const comCtrlAlt = e.ctrlKey && e.altKey;
                    if (!comCtrl && !comCtrlAlt) return;
                    if (e.code !== 'Space' && e.code !== 'Period' && e.key !== ' ') return;
                    if (comCtrl && this.ctrlSpaceReservadoPelaPagina()) return;
                    e.preventDefault();
                    this.toggleBangBar();
                }, true);
            }

            chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
                if (request.action === 'toggleExpander') {
                    this.isEnabled = request.enabled;
                } else if (request.action === 'toggleFormatting') {
                    this.formattingEnabled = request.enabled;
                } else if (request.action === 'showLevelUp') {
                    const level = request.level;

                    // Correção de Segurança: Garante que é um Array
                    let levelNames = this.t('levels');
                    if (!Array.isArray(levelNames)) {
                        levelNames = ["Start", "Iniciado", "Velocista", "Turbo", "Bot", "Automação", "Hacker", "Senhor do Tempo", "Oráculo", "Singularidade"];
                    }

                    let messages = this.t('level_up_messages');
                    if (!Array.isArray(messages)) {
                        messages = [
                            "Bem-vindo à jornada! 🚀",
                            "Seus primeiros 10 minutos economizados! ✨",
                            "30 minutos salvos! 📺",
                            "1 hora recuperada! ⏳",
                            "3 horas de folga! 🤖",
                            "8 horas! UM DIA INTEGRAL de folga. 🏖️",
                            "24 horas! Um dia de vida devolvido. ⚔️",
                            "3 dias salvos! 🌌",
                            "1 semana! 🔮",
                            "UM MÊS! O tempo é seu escravo. 👑"
                        ];
                    }

                    const name = levelNames[level - 1] || 'PRO';
                    const msg = messages[level - 1] || "Parabéns por subir de nível!";

                    setTimeout(() => {
                        this.playLevelUpSound(); // Toca a fanfarra
                        this.showLevelUpCelebration(level, name, msg);
                    }, 500);
                } else if (request.action === 'openCaptureModal') {
                    this.showQuickCreateModal(request.text);
                } else if (request.action === 'toggleBangBar') {
                    // Vem do comando do manifest (background) — funciona mesmo
                    // quando a página engole o atalho.
                    this.toggleBangBar();
                }
            });

            // Sincronização automática via Storage
            chrome.storage.onChanged.addListener((changes, area) => {
                if (area === 'local' && (changes.snippets || changes.isEnabled || changes.formattingEnabled || changes.language || changes.geminiApiKey || changes.geminiModel)) {
                    if (this.debugMode) console.log('📁 Alteração no Local Storage detectada. Atualizando snippets...');
                    this.loadSnippets();
                }
                if (area === 'local' && changes.theme) {
                    // Tema mudou, atualizar shadow DOM
                    this.currentTheme = changes.theme.newValue || 'dark';
                    this.applyThemeToShadow();
                }
                if (area === 'local' && changes.s360_links_v1) {
                    this.loadBangs();
                }
            });

            // Fechar picker ao clicar fora (com proteção para elementos do Gmail)
            document.addEventListener('mousedown', (e) => {
                // Early exit: if picker is not visible, skip all Gmail checks
                // (the ~10 closest() calls are only needed when the picker is open).
                const isPickerVisible = this.pickerElement &&
                    this.pickerElement.style.display !== 'none';

                if (!isPickerVisible) {
                    // Only clean up typing buffer on idle clicks
                    const timeSinceLastKey = Date.now() - this.lastKeyTime;
                    if (timeSinceLastKey > 1000) {
                        this.typingBuffer = '';
                    }
                    return;
                }

                // --- Picker IS visible below this point ---

                // Lista de seletores do Gmail que NÃO devem interferir com o Prompto
                const gmailIgnoreSelectors = [
                    'div[role="listbox"]',
                    'div[role="option"]',
                    'span[email]',
                    'span[data-hovercard-id]',
                    'div.vR',
                    'span.vN',
                    'div[data-hovercard-id]',
                    'div.adn', // Gmail contact chips
                    'div.aoD', // Gmail recipient area
                    'span.gD'  // Gmail email display
                ];

                // Verifica se o clique foi em um elemento do Gmail que deve ser ignorado
                const isGmailElement = gmailIgnoreSelectors.some(selector => {
                    return e.target.closest(selector) !== null;
                });

                // Se clicou em elemento do Gmail, não fecha o picker
                if (isGmailElement) {
                    return;
                }

                // Só limpa o buffer se não estiver digitando ativamente
                const timeSinceLastKey = Date.now() - this.lastKeyTime;
                if (timeSinceLastKey > 1000) {
                    this.typingBuffer = '';
                }

                // Fecha o picker se o clique foi fora dele
                if (!e.composedPath().includes(this.shadowRoot.host)) {
                    this.hidePicker();
                }
            });
        }

        handleKeyDown(e) {
            if (!this.isEnabled || this.isExpanding) return;

            // Ignora eventos que venham de dentro do nosso próprio Shadow DOM
            // (ex.: digitar na barra de bangs não pode abrir o picker de promptos)
            if (this.shadowRoot && e.composedPath && e.composedPath().includes(this.shadowRoot.host)) {
                return;
            }

            // Atalhos para o Picker aberto
            if (this.pickerElement && this.pickerElement.style.display !== 'none') {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    this.selectedIndex = (this.selectedIndex + 1) % this.filteredItems.length;
                    this.updatePickerSelection();
                    return;
                }
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    this.selectedIndex = (this.selectedIndex - 1 + this.filteredItems.length) % this.filteredItems.length;
                    this.updatePickerSelection();
                    return;
                }
                if (e.key === 'Enter' || e.key === 'Tab') {
                    if (this.filteredItems && this.filteredItems.length > 0 && !this.isExpanding) {
                        e.preventDefault();
                        if (this.pickerState === 'groups') {
                            this.selectedGroup = this.filteredItems[this.selectedIndex];
                            this.pickerState = 'snippets';
                            this.selectedIndex = 0;
                            this.filterPickerItems();
                        } else {
                            this.selectCurrentPickerItem(e.target);
                        }
                    } else if (this.pickerElement && this.pickerElement.style.display !== 'none') {
                        // Se o picker está aberto mas não há itens ou está expandindo, apenas fecha
                        this.hidePicker();
                    }
                    return;
                }
                if (e.key === 'Escape') {
                    this.hidePicker();
                    return;
                }
            }

            const now = Date.now();
            if (now - this.lastKeyTime > 2000) this.typingBuffer = '';
            this.lastKeyTime = now;

            if (e.key.length === 1) {
                this.typingBuffer += e.key;
                if (this.typingBuffer.length > this.maxBufferLength) {
                    this.typingBuffer = this.typingBuffer.slice(-this.maxBufferLength);
                }

                // Mostrar picker se digitar '/'
                if (this.typingBuffer.endsWith('/')) {
                    // Lógica inteligente: Só abre se for início de linha ou precedido por espaço/pontuação
                    // Evita abrir em datas (01/01/2026) ou URLs (http://)
                    const len = this.typingBuffer.length;
                    const charBefore = len >= 2 ? this.typingBuffer[len - 2] : null;
                    const isValidTrigger = !charBefore || /[\s,;]/.test(charBefore);

                    if (isValidTrigger) {
                        setTimeout(() => this.showPicker(e.target), 10);
                    }
                } else if (this.pickerElement && this.pickerElement.style.display !== 'none') {
                    this.filterPickerItems();
                }
            } else if (e.key === 'Backspace') {
                this.typingBuffer = this.typingBuffer.slice(0, -1);
                if (this.pickerElement && this.pickerElement.style.display !== 'none') {
                    const query = this.typingBuffer.split('/').pop();
                    if (this.pickerState === 'snippets' && !query) {
                        this.pickerState = 'groups';
                        this.selectedGroup = null;
                        this.filterPickerItems();
                    } else if (this.typingBuffer.endsWith('') && !this.typingBuffer.includes('/')) {
                        this.hidePicker();
                    } else {
                        this.filterPickerItems();
                    }
                }
            }
        }

        // Aplicar tema ao shadow DOM
        applyThemeToShadow() {
            if (!this.shadowRoot) return;

            // Remover style anterior de tema se existir
            const existingStyle = this.shadowRoot.querySelector('#theme-vars-style');
            if (existingStyle) {
                existingStyle.remove();
            }

            // Definir cores baseadas no tema
            const themeColors = {
                'dark': { primary: 'oklch(75% 0.12 250)', bg: 'oklch(14% 0.02 260)', surface: 'oklch(22% 0.03 260 / 0.7)', text: 'oklch(98% 0.01 260)', textMuted: 'oklch(72% 0.02 260)', border: 'oklch(35% 0.04 260 / 0.5)' },
                'light': { primary: 'oklch(55% 0.14 260)', bg: 'oklch(98% 0.005 260)', surface: 'oklch(100% 0 0 / 0.75)', text: 'oklch(18% 0.03 260)', textMuted: 'oklch(48% 0.02 260)', border: 'oklch(88% 0.02 260)' },
                'lavender': { primary: 'oklch(62% 0.14 300)', bg: 'oklch(96% 0.01 290)', surface: 'rgba(255, 255, 255, 0.65)', text: 'oklch(20% 0.04 290)', textMuted: 'oklch(52% 0.04 290)', border: 'oklch(88% 0.03 290 / 0.5)' },
                'sunset': { primary: 'oklch(78% 0.14 45)', bg: 'oklch(16% 0.02 300)', surface: 'rgba(45, 25, 55, 0.6)', text: 'oklch(97% 0.01 300)', textMuted: 'oklch(78% 0.04 320)', border: 'oklch(42% 0.10 330 / 0.4)' },
                'emerald': { primary: 'oklch(82% 0.10 155)', bg: 'oklch(18% 0.03 160)', surface: 'rgba(18, 35, 22, 0.6)', text: 'oklch(97% 0.01 160)', textMuted: 'oklch(78% 0.04 150)', border: 'oklch(38% 0.10 150 / 0.4)' },
                'cyber': { primary: 'oklch(80% 0.16 190)', bg: 'oklch(12% 0.05 260)', surface: 'rgba(22, 28, 42, 0.7)', text: 'oklch(94% 0.02 200)', textMuted: 'oklch(62% 0.07 220)', border: 'oklch(38% 0.12 190 / 0.4)' },
                'rose': { primary: 'oklch(72% 0.12 15)', bg: 'oklch(16% 0.03 15)', surface: 'rgba(45, 18, 22, 0.6)', text: 'oklch(97% 0.01 15)', textMuted: 'oklch(78% 0.04 20)', border: 'oklch(42% 0.12 15 / 0.4)' },
                'synthwave': { primary: 'oklch(70% 0.25 320)', bg: 'oklch(18% 0.10 280)', surface: 'rgba(35, 12, 55, 0.6)', text: 'oklch(94% 0.04 320)', textMuted: 'oklch(72% 0.08 300)', border: 'oklch(48% 0.22 320 / 0.4)' },
                'coffee': { primary: 'oklch(75% 0.08 65)', bg: 'oklch(22% 0.03 50)', surface: 'rgba(50, 35, 28, 0.7)', text: 'oklch(95% 0.02 60)', textMuted: 'oklch(78% 0.03 65)', border: 'oklch(38% 0.07 50 / 0.5)' },
                'terminal': { primary: 'oklch(85% 0.20 145)', bg: 'oklch(10% 0.02 145)', surface: 'rgba(0, 18, 0, 0.8)', text: 'oklch(88% 0.20 140)', textMuted: 'oklch(62% 0.15 140)', border: 'oklch(42% 0.22 140 / 0.5)' },
                'platinum': { primary: 'oklch(42% 0.04 250)', bg: 'oklch(94% 0.005 250)', surface: 'rgba(255, 255, 255, 0.5)', text: 'oklch(20% 0.01 250)', textMuted: 'oklch(52% 0.02 250)', border: 'oklch(80% 0.02 250 / 0.45)' },
                'dracula': { primary: 'oklch(72% 0.22 330)', bg: 'oklch(20% 0.04 280)', surface: 'rgba(45, 35, 55, 0.7)', text: 'oklch(94% 0.02 300)', textMuted: 'oklch(72% 0.04 300)', border: 'oklch(38% 0.10 310 / 0.5)' },
                'oceanic': { primary: 'oklch(78% 0.12 210)', bg: 'oklch(16% 0.04 230)', surface: 'rgba(18, 32, 48, 0.7)', text: 'oklch(94% 0.02 220)', textMuted: 'oklch(72% 0.04 220)', border: 'oklch(38% 0.12 200 / 0.5)' },
                'vintage': { primary: 'oklch(68% 0.10 70)', bg: 'oklch(88% 0.04 85)', surface: 'rgba(65, 55, 45, 0.7)', text: 'oklch(25% 0.03 70)', textMuted: 'oklch(68% 0.03 65)', border: 'oklch(42% 0.07 60 / 0.5)' },
                'noite_iluminada': { primary: 'oklch(82% 0.16 75)', bg: 'oklch(12% 0.02 270)', surface: 'rgba(28, 32, 38, 0.6)', text: 'oklch(97% 0 0)', textMuted: 'oklch(68% 0.04 260)', border: 'oklch(24% 0.02 260 / 0.5)' },
                'carnaval': { primary: 'oklch(60% 0.20 260)', bg: 'oklch(99% 0 0)', surface: 'rgba(255, 255, 255, 0.88)', text: 'oklch(22% 0.04 260)', textMuted: 'oklch(58% 0.04 260)', border: 'oklch(88% 0.02 260)' },
                'bouquet': { primary: 'oklch(75% 0.08 355)', bg: 'oklch(97% 0.01 350)', surface: 'rgba(255, 250, 252, 0.82)', text: 'oklch(38% 0.05 345)', textMuted: 'oklch(62% 0.04 350)', border: 'oklch(85% 0.035 350 / 0.55)' },
                'rose_garden': { primary: 'oklch(65% 0.15 10)', bg: 'oklch(96% 0.01 120)', surface: 'rgba(255, 250, 252, 0.88)', text: 'oklch(25% 0.04 120)', textMuted: 'oklch(55% 0.05 350)', border: 'oklch(85% 0.04 355 / 0.65)' },
                'creme': { primary: 'oklch(35% 0.03 60)', bg: 'oklch(92% 0.03 75)', surface: 'rgba(255, 252, 245, 0.9)', text: 'oklch(25% 0.02 60)', textMuted: 'oklch(48% 0.03 50)', border: 'oklch(72% 0.05 70 / 0.55)' },
                'papel_algodao': { primary: 'oklch(35% 0.03 70)', bg: 'oklch(97% 0.01 85)', surface: 'rgba(255, 252, 248, 0.85)', text: 'oklch(25% 0.02 70)', textMuted: 'oklch(55% 0.02 75)', border: 'oklch(80% 0.03 80 / 0.5)' },
                'seda_perolada': { primary: 'oklch(60% 0.12 340)', bg: 'oklch(95% 0.02 330)', surface: 'rgba(255, 252, 250, 0.75)', text: 'oklch(30% 0.05 340)', textMuted: 'oklch(55% 0.04 335)', border: 'oklch(82% 0.03 330 / 0.5)' },
                'argila_branca': { primary: 'oklch(40% 0.04 40)', bg: 'oklch(94% 0.01 40)', surface: 'rgba(245, 242, 238, 0.8)', text: 'oklch(20% 0.02 40)', textMuted: 'oklch(48% 0.02 45)', border: 'oklch(78% 0.02 40 / 0.5)' },
                'linho_fino': { primary: 'oklch(45% 0.06 60)', bg: 'oklch(92% 0.02 70)', surface: 'rgba(252, 248, 242, 0.8)', text: 'oklch(25% 0.04 60)', textMuted: 'oklch(52% 0.03 65)', border: 'oklch(75% 0.04 68 / 0.5)' },
                'nevoeiro': { primary: 'oklch(50% 0.10 250)', bg: 'oklch(94% 0.01 250)', surface: 'rgba(248, 248, 252, 0.75)', text: 'oklch(30% 0.04 250)', textMuted: 'oklch(55% 0.03 250)', border: 'oklch(80% 0.02 250 / 0.5)' }
            };

            const colors = themeColors[this.currentTheme] || themeColors['dark'];

            // Modo claro/escuro no host: a marca (logo) da barra de bangs troca o
            // tom do verde a partir disso — #00E6CC não contrasta em fundo claro.
            const bgL = String(colors.bg || '').match(/oklch\(\s*([\d.]+)%/);
            this.shadowRoot.host.setAttribute('data-theme-mode', (bgL && parseFloat(bgL[1]) >= 60) ? 'light' : 'dark');

            // Criar elemento style para sobrescrever variáveis CSS
            const themeStyle = document.createElement('style');
            themeStyle.id = 'theme-vars-style';
            themeStyle.textContent = `
                :host {
                    --primary: ${colors.primary};
                    --bg: ${colors.bg};
                    --surface: ${colors.surface};
                    --text: ${colors.text};
                    --text-muted: ${colors.textMuted};
                    --border: ${colors.border};
                }
            `;

            this.shadowRoot.appendChild(themeStyle);
        }

        handleKeyUp(e) {
            if (!this.isEnabled || this.isExpanding) return;

            // Ignora eventos que venham de dentro do nosso próprio Shadow DOM
            if (this.shadowRoot && e.composedPath().includes(this.shadowRoot.host)) {
                return;
            }

            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab') {
                this.checkForExpansion(e);
            }
        }

        // beforeinput: intercepta o espaco ANTES de ser inserido (expansao instantanea, sem trailing space)
        handleBeforeInput(e) {
            if (!this.isEnabled || this.isExpanding) return;
            if (e.inputType !== 'insertText' || e.data !== ' ') return;
            if (e.composed && this.shadowRoot && e.composedPath().includes(this.shadowRoot.host)) return;

            const target = e.target;
            if (!this.isTextInput(target)) return;

            // Pega o texto antes do cursor
            let textBefore = '';
            let cursorPos = 0;
            let expandElement = target;
            if (target.value !== undefined) {
                cursorPos = target.selectionStart || 0;
                textBefore = target.value.substring(0, cursorPos);
            } else if (this.isContentEditable(target)) {
                const sel = window.getSelection();
                if (sel.rangeCount > 0) {
                    // Extrator CONSISTENTE (texto + cursor na mesma base) —
                    // evita o desalinhamento textContent vs TreeWalker que
                    // quebrava o auto-expand em editor fragmentado (Gmail).
                    const st = this.getContentEditableTextState(target, sel.getRangeAt(0));
                    textBefore = st.text.substring(0, st.caret);
                    cursorPos = st.caret;
                    expandElement = st.root || target;
                }
            }

            if (!textBefore) return;

            // Verifica se o texto antes do cursor termina com algum trigger
            const searchStart = Math.max(0, cursorPos - this.maxBufferLength);
            const searchText = textBefore.substring(searchStart);

            for (const trigger in this.snippets) {
                if (!this.snippets.hasOwnProperty(trigger)) continue;
                const fullTrigger = trigger.startsWith('/') ? trigger : '/' + trigger;
                const snippetData = this.snippets[trigger];
                const expansionContent = snippetData.expansion;

                const triggerPosInSearch = searchText.lastIndexOf(fullTrigger);
                if (triggerPosInSearch !== -1 && (searchStart + triggerPosInSearch + fullTrigger.length) === cursorPos) {
                    // Trigger completo: previne o espaco e expande imediatamente
                    e.preventDefault();
                    const triggerPos = searchStart + triggerPosInSearch;
                    if (this.debugMode) console.log('⚡ beforeinput: trigger detectado:', fullTrigger);
                    this.expandTextWithFormatting(expandElement, fullTrigger, expansionContent, triggerPos);
                    this.typingBuffer = '';
                    return;
                }
            }
        }

        handleInput(e) {
            if (!this.isEnabled || this.isExpanding) return;

            const target = e.target;
            if (this.isTextInput(target)) {
                if (this.debugMode) {
                    console.log('Input detectado:', target.tagName, target.className);
                }

                setTimeout(() => this.checkForExpansionInInput(target), 50);
            }
        }

        handleFocusIn(e) {
            if (!this.isEnabled) return;

            const target = e.target;

            // Ignora se for o próprio Shadow DOM da extensão
            if (this.shadowRoot && (e.composedPath().includes(this.shadowRoot.host) || target.id?.startsWith('prompto-'))) {
                return;
            }

            if (this.isTextInput(target)) {
                this.lastActiveElement = target;
                if (this.debugMode) {
                    console.log('🎯 Foco em campo:', target.tagName, target.className);
                }
            }
        }

        checkForExpansion(e) {
            const activeElement = document.activeElement;
            if (!this.isTextInput(activeElement)) return;

            for (const trigger in this.snippets) {
                if (this.snippets.hasOwnProperty(trigger)) {
                    const snippetData = this.snippets[trigger];
                    const expansionContent = snippetData.expansion;

                    // Gatilho real sempre começa com / nesta aplicação
                    const fullTrigger = trigger.startsWith('/') ? trigger : '/' + trigger;

                    if (this.typingBuffer.endsWith(fullTrigger)) {
                        if (this.debugMode) console.log('🎉 Trigger encontrado:', fullTrigger);
                        e.preventDefault();

                        let triggerPos = null;
                        if (this.isContentEditable(activeElement)) {
                            try {
                                const sel = window.getSelection();
                                if (sel.rangeCount > 0) {
                                    const currentPos = this.getCursorPositionInContentEditable(activeElement, sel.getRangeAt(0));
                                    triggerPos = Math.max(0, currentPos - fullTrigger.length);
                                }
                            } catch (err) { }
                        }

                        this.expandTextWithFormatting(activeElement, fullTrigger, expansionContent, triggerPos);
                        this.typingBuffer = '';
                        return;
                    }
                }
            }
        }

        checkForExpansionInInput(element) {
            if (!element) return;

            let value = '';
            let cursorPos = 0;
            let expandElement = element;

            if (element.value !== undefined) {
                value = element.value;
                cursorPos = element.selectionStart || value.length;
            } else if (this.isContentEditable(element)) {
                const selection = window.getSelection();
                if (selection.rangeCount > 0) {
                    // Usa o extrator CONSISTENTE (texto + cursor na mesma base).
                    // Antes aqui havia desalinhamento (textContent vs TreeWalker/<br>)
                    // que impedia o auto-expand no Gmail.
                    const st = this.getContentEditableTextState(element, selection.getRangeAt(0));
                    value = st.text;
                    cursorPos = st.caret;
                    expandElement = st.root || element;
                } else {
                    value = element.textContent || '';
                    cursorPos = value.length;
                }
            } else {
                value = element.textContent || element.innerText || '';
                cursorPos = value.length;
            }

            if (value.length === 0) return;

            const searchStart = Math.max(0, cursorPos - this.maxBufferLength);
            const searchText = value.substring(searchStart, cursorPos);

            if (this.debugMode) console.log('[Prompto] checkForExpansionInInput | searchText:', JSON.stringify(searchText), '| cursorPos:', cursorPos);

            for (const trigger in this.snippets) {
                if (this.snippets.hasOwnProperty(trigger)) {
                    const fullTrigger = trigger.startsWith('/') ? trigger : '/' + trigger;
                    const snippetData = this.snippets[trigger];
                    const expansionContent = snippetData.expansion;

                    const triggerPosInSearch = searchText.lastIndexOf(fullTrigger);
                    if (triggerPosInSearch !== -1 && (searchStart + triggerPosInSearch + fullTrigger.length) === cursorPos) {
                        const triggerPos = searchStart + triggerPosInSearch;
                        if (this.debugMode) console.log('🎉 Trigger encontrado em input:', fullTrigger);
                        this.expandTextWithFormatting(expandElement, fullTrigger, expansionContent, triggerPos);
                        this.typingBuffer = '';
                        return;
                    }
                }
            }
        }


        async expandTextWithFormatting(element, trigger, expansionContent, triggerPos = null) {
            if (this.isExpanding) return;
            this.isExpanding = true;

            // Garante que temos um elemento alvo, preferindo o último focado se o atual for genérico
            const targetElement = (this.isTextInput(element) ? element : this.lastActiveElement) || element;

            try {
                let currentContent = typeof expansionContent === 'function' ? expansionContent() : expansionContent;
                let finalContent = currentContent;

                // Processar constantes legadas
                finalContent = finalContent.replace(/FUNÇÃO_DATA/g, this._formatDate(new Date(), 'DD/MM/YYYY'));
                finalContent = finalContent.replace(/FUNÇÃO_HORA/g, this._formatDate(new Date(), 'HH:mm'));

                // Emoji animado {{emoji:🚀}}: vira marcador (senão as repetíveis abririam um
                // formulário) e só é resolvido em GIF ou texto na hora de inserir.
                finalContent = finalContent.replace(/{{emoji:\s*([^{}|]+?)\s*}}/g, (m, e) =>
                    /\p{Extended_Pictographic}/u.test(e) ? '\uE000' + e + '\uE001' : m);

                let currentValues = {};
                // Processar variáveis dinâmicas pré-definidas com limites de segurança
                if (finalContent.includes('{{assuntoEmail}}') || finalContent.includes('{{subject}}')) {
                    const subject = this.getGmailSubject(targetElement);
                    const value = subject || 'Assunto não disponível';
                    const safeValue = this.escapeHtml(value);
                    finalContent = finalContent.replace(/{{assuntoEmail}}/g, () => safeValue);
                    finalContent = finalContent.replace(/{{subject}}/g, () => safeValue);
                    currentValues.assuntoEmail = value;
                }

                if (finalContent.includes('{{nomeDestinatario}}')) {
                    const recipientName = await this.getGmailRecipientName(targetElement);
                    const value = recipientName || 'Colega';
                    const safeValue = this.escapeHtml(value);
                    finalContent = finalContent.replace(/{{nomeDestinatario}}/g, () => safeValue);
                    currentValues.nomeDestinatario = value;
                }

                // --- NOVAS VARIÁVEIS DE SISTEMA (Início) ---

                // 1. Clipboard (Assíncrono)
                if (finalContent.includes('{{clipboard}}')) {
                    try {
                        const clipboardText = this.escapeHtml(await navigator.clipboard.readText());
                        finalContent = finalContent.replace(/{{clipboard}}/g, () => clipboardText);
                    } catch (err) {
                        console.warn('Prompto: Falha ao ler clipboard', err);
                        finalContent = finalContent.replace(/{{clipboard}}/g, ''); // Falha silenciosa
                    }
                }

                // 2. Contexto da Página
                if (finalContent.includes('{{url}}') || finalContent.includes('{{pageURL}}')) {
                    const url = this.escapeHtml(window.location.href);
                    finalContent = finalContent.replace(/{{url}}/g, () => url).replace(/{{pageURL}}/g, () => url);
                }

                if (finalContent.includes('{{titulo}}') || finalContent.includes('{{pageTitle}}')) {
                    const title = this.escapeHtml(document.title);
                    finalContent = finalContent.replace(/{{titulo}}/g, () => title).replace(/{{pageTitle}}/g, () => title);
                }

                if (finalContent.includes('{{domain}}') || finalContent.includes('{{pageDomain}}')) {
                    const domain = this.escapeHtml(window.location.hostname);
                    finalContent = finalContent.replace(/{{domain}}/g, () => domain).replace(/{{pageDomain}}/g, () => domain);
                }

                // 2.1 Texto Selecionado
                if (finalContent.includes('{{selectedText}}')) {
                    const selected = this.escapeHtml(window.getSelection().toString());
                    finalContent = finalContent.replace(/{{selectedText}}/g, () => selected);
                }

                // --- NOVAS VARIÁVEIS DE SISTEMA (Fim) ---

                // 2.2 INTEGRAÇÃO GEMINI (Processamento Assíncrono)
                if (finalContent.includes('{{gemini:')) {
                    const geminiMatches = finalContent.match(/{{gemini:([\s\S]+?)}}/g);
                    if (geminiMatches) {
                        for (const match of geminiMatches) {
                            const promptText = match.replace('{{gemini:', '').replace('}}', '');
                            try {
                                // Substitui variáveis dentro do prompt da IA antes de enviar
                                let processedPrompt = promptText
                                    .replace(/{{pageURL}}/g, window.location.href)
                                    .replace(/{{pageTitle}}/g, document.title)
                                    .replace(/{{selectedText}}/g, window.getSelection().toString());

                                const aiResult = await this.callGeminiAPI(processedPrompt);
                                const safeAi = aiResult ? this.escapeHtml(aiResult) : '(IA sem resposta)';
                                finalContent = finalContent.replace(match, () => safeAi);
                            } catch (err) {
                                console.error('Prompto Gemini Error:', err);
                                const safeErr = `[Erro IA: ${this.escapeHtml(err.message)}]`;
                                finalContent = finalContent.replace(match, () => safeErr);
                            }
                        }
                    }
                }

                // 3. Novas Variáveis Inteligentes do Sistema
                if (finalContent.includes('{{SAUDACAO}}')) {
                    const hour = new Date().getHours();
                    let greeting = 'Bom dia';
                    if (hour >= 12 && hour < 18) greeting = 'Boa tarde';
                    else if (hour >= 18 || hour < 5) greeting = 'Boa noite';
                    finalContent = finalContent.replace(/{{SAUDACAO}}/g, (match, offset) => {
                        // Se houver algo escrito antes (além de espaços), usa tudo em minúsculas.
                        // Se a saudação vier no início do texto, mantém a primeira letra maiúscula.
                        const before = finalContent.slice(0, offset);
                        return before.trim().length === 0 ? greeting : greeting.toLowerCase();
                    });
                }

                // 3.1 VARIÁVEL DE TRATAMENTO AUTOMÁTICO DE DESTINATÁRIOS {{tratamento}}
                if (finalContent.includes('{{tratamento}}') || finalContent.includes('{{tratamento:')) {
                    // Pegar o nome do destinatário
                    let recipientName = await this.getGmailRecipientName(targetElement);
                    if (!recipientName || recipientName.trim() === '') {
                        recipientName = 'Colega';
                    }

                    // Detectar múltiplos destinatários
                    const separatorPattern = /(\s+e\s+|\s+&\s+|,\s*|;\s*)/;
                    const nomes = recipientName.split(separatorPattern).map(n => n.trim()).filter(n => n && n.length > 0);

                    // Lista de nomes femininos para detecção de gênero
                    const femininos = ['maria', 'ana', 'julia', 'fernanda', 'carla', 'patricia', 'lucia', 'beatriz', 'amanda', 'rafaela', 'bruna', 'luisa', 'marina', 'isabela', 'carolina', 'larissa', 'daniela', 'renata', 'vanessa', 'aline', 'sandra', 'leticia', 'viviane', 'elaine', 'rosangela', 'fatima', 'silvia', 'neide', 'marta', 'tereza', 'helena', 'beatriz', 'gabriela', 'karina', 'sabrina', 'mayra', 'bianca', 'nathalia', 'luana', 'giovana', 'gabrielle', 'raquel', 'andrea', 'jessica', 'monica', 'fernanda', 'cristiane', 'andreia', 'simone', 'tania', 'diana', 'priscila', 'catia', 'angelica', 'daiane', 'silmara', 'eliana', 'janaina', 'tatiane', 'valeria', 'fernanda', 'camila', 'marcele'];

                    let tratamento = '';

                    if (nomes.length === 1) {
                        // Singular - detectar gênero
                        const primeiroNome = nomes[0].split(' ')[0].toLowerCase();

                        if (femininos.includes(primeiroNome)) {
                            tratamento = `Cara ${nomes[0]}`;
                        } else {
                            tratamento = `Caro ${nomes[0]}`;
                        }
                    } else if (nomes.length === 2) {
                        // Casal
                        tratamento = `Caros ${recipientName}`;
                    } else {
                        // Múltiplos
                        tratamento = 'Prezados';
                    }

                    console.log('[Prompto] Variável {{tratamento}} detectada');

                    // Substituir {{tratamento}} e {{tratamento:...}}
                    // Capitalização por contexto: se houver texto antes, só a 1ª palavra fica minúscula (nome mantém maiúscula)
                    const applyTratamentoCase = (value, offset) => {
                        const before = finalContent.slice(0, offset);
                        const cased = before.trim().length === 0 ? value : value.replace(/^\w/, c => c.toLowerCase());
                        return this.escapeHtml(cased);
                    };
                    finalContent = finalContent.replace(/{{tratamento}}/g, (match, offset) => applyTratamentoCase(tratamento, offset));
                    console.log('[Prompto] Substituindo {{tratamento:formal}}...');
                    finalContent = finalContent.replace(/{{tratamento:([^}]+)}}/g, (match, param, offset) => {
                        // Permite personalização: {{tratamento:formal}}, {{tratamento:amigavel}}
                        const params = param.toLowerCase().split('|');
                        if (params.includes('formal')) {
                            // Formato formal (Sr./Sra.)
                            if (nomes.length === 1) {
                                const primeiro = nomes[0].split(' ')[0].toLowerCase();
                                if (femininos.includes(primeiro)) {
                                    return applyTratamentoCase(`Sra. ${nomes[0]}`, offset);
                                }
                                return applyTratamentoCase(`Sr. ${nomes[0]}`, offset);
                            }
                            return applyTratamentoCase('Prezados', offset);
                        }
                        if (params.includes('amigavel')) {
                            if (nomes.length === 1) {
                                return applyTratamentoCase(`Oi ${nomes[0]}`, offset);
                            }
                            return applyTratamentoCase('Oi pessoal', offset);
                        }
                        // Padrão
                        return applyTratamentoCase(tratamento, offset);
                    });
                    console.log('[Prompto] Resultado tratamento:', finalContent.substring(0, 100) + '...');
                }

                if (finalContent.includes('{{DATA_EXTENSO}}')) {
                    const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
                    const now = new Date();
                    const longDate = `${now.getDate()} de ${months[now.getMonth()]} de ${now.getFullYear()}`;
                    finalContent = finalContent.replace(/{{DATA_EXTENSO}}/g, longDate);
                }

                // 3.1 Mês/Ano (Competências)
                if (finalContent.includes('{{MES_ANO_ATUAL}}')) {
                    const now = new Date();
                    const formatted = this._formatDate(now, 'MM/YYYY');
                    finalContent = finalContent.replace(/{{MES_ANO_ATUAL}}/g, formatted);
                }

                if (finalContent.includes('{{MES_ANO_POSTERIOR}}')) {
                    const nextMonth = new Date();
                    nextMonth.setMonth(nextMonth.getMonth() + 1);
                    const formatted = this._formatDate(nextMonth, 'MM/YYYY');
                    finalContent = finalContent.replace(/{{MES_ANO_POSTERIOR}}/g, formatted);
                }

                // 4. Transformadores de Texto (Última hora)
                if (finalContent.includes('{{MAIUSCULO:')) {
                    finalContent = finalContent.replace(/{{MAIUSCULO:([^}]+)}}/g, (match, text) => text.toUpperCase());
                }
                if (finalContent.includes('{{MINUSCULO:')) {
                    finalContent = finalContent.replace(/{{MINUSCULO:([^}]+)}}/g, (match, text) => text.toLowerCase());
                }

                // 5. Variáveis de Link formatado {{link:URL|TEXTO}}
                if (finalContent.includes('{{link:')) {
                    finalContent = finalContent.replace(/{{link:([^|]+)\|([^}]+)}}/g, (match, url, text) => {
                        const emoji = '🔗';
                        const trimmedUrl = url.trim();
                        // Segurança: apenas protocolos permitidos em href
                        const safeUrl = /^(https?|mailto|tel):/i.test(trimmedUrl) ? trimmedUrl : '#';
                        return `${emoji} [${text}](${safeUrl})`;
                    });
                }

                // 🆕 5.0 Variáveis de Imagem do Google Drive {{imagem:ID_DO_ARQUIVO}}
                if (finalContent.includes('{{imagem:')) {
                    finalContent = finalContent.replace(/{{imagem:([^}]+)}}/g, (match, fileId) => {
                        const id = fileId.trim();
                        // Suporta tanto ID simples quanto URL completa do Drive
                        let driveId = id;
                        if (id.includes('/d/')) {
                            const match = id.match(/\/d\/([^\/]+)/);
                            if (match) driveId = match[1];
                        }
                        // Segurança: IDs do Drive contêm apenas [A-Za-z0-9_-]; remove qualquer coisa injetável
                        driveId = driveId.replace(/[^A-Za-z0-9_-]/g, '');

                        // O Google Drive bloqueia hotlinks diretos
                        const driveLink = `https://drive.google.com/file/d/${driveId}/view`;
                        const thumbnailUrl = `https://drive.google.com/thumbnail?id=${driveId}&sz=w800`;

                        // Layout simples sem JS para evitar problemas com regex posteriores
                        return `<div style="border: 1px dashed #ccc; border-radius: 8px; padding: 12px; margin: 8px 0; background: #f9f9f9; text-align: center;">
                            <img src="${thumbnailUrl}" alt="Imagem" style="max-width: 100%; max-height: 400px; border-radius: 4px; margin: 0 auto;" />
                            <div style="font-size: 11px; color: #999; margin-top: 8px;">
                                <a href="${driveLink}" target="_blank">Abrir imagem original →</a>
                            </div>
                        </div>`;
                    });
                }

                // 5. Processar variáveis extras e sanitizar
                finalContent = this._processDateCalculationVariables(finalContent);
                finalContent = this._processConditionalVariables(finalContent, currentValues);
                // 4.8 Despertador {{lembrete:2h|texto}}: sai do texto já (senão as
                // repetíveis o capturariam), mas só é criado depois que a expansão
                // passa por todos os modais — cancelar não deixa lembrete órfão.
                let lembretesPedidos = [];
                if (finalContent.includes('{{lembrete:')) {
                    finalContent = finalContent.replace(/{{lembrete:([^}]+)}}/g, (m, arg) => {
                        const r = PromptoShared.lerLembrete(String(arg).replace(/\s*\|\s*/, ' '));
                        if (r && !r.incompleto) lembretesPedidos.push(r);
                        return '';
                    });
                }
                // 4.9 Ficha de cliente {{ficha_cliente}}: o usuário escolhe os campos;
                // cancelar (Esc) aborta a expansão inteira, como nos formulários.
                if (finalContent.includes('{{ficha_cliente')) {
                    const fichaResult = await this._processFichaCliente(finalContent);
                    if (fichaResult === null) {
                        this.isExpanding = false;
                        return;
                    }
                    finalContent = fichaResult;
                }
                // 5.0 Processar Variáveis Sociais ANTES das repetíveis
                finalContent = await this._processSocialVariables(finalContent);
                finalContent = await this._processAdvancedVariables(finalContent);

                // 🆕 5.1 Processar Forms Interativos
                if (finalContent.includes('{{form:')) {
                    const formResult = await this._processFormVariables(finalContent);
                    if (formResult === null) {
                        this.isExpanding = false;
                        return; // Usuário cancelou o formulário
                    }
                    finalContent = formResult;
                }

                // 🆕 5.2 Processar Calendário Interativo {{calendario:Label}}
                if (finalContent.includes('{{calendario:')) {
                    const calendarResult = await this._processCalendarVariables(finalContent);
                    if (calendarResult === null) {
                        this.isExpanding = false;
                        return; // Usuário cancelou
                    }
                    finalContent = calendarResult;
                }

                // 🆕 5.3 Datas Personalizadas {{primeira_data}}, {{segunda_data}}, {{terceira_data}}
                // Abre o calendário visual para cada variável individualmente
                // ATENÇÃO: Salva e restaura a seleção a cada modal (o calendário rouba o foco)
                const dateSlotLabels = {
                    'primeira_data': 'Primeira Data',
                    'segunda_data': 'Segunda Data',
                    'terceira_data': 'Terceira Data'
                };
                for (const [varName, label] of Object.entries(dateSlotLabels)) {
                    const pattern = '{{' + varName + '}}';
                    if (finalContent.includes(pattern)) {
                        // Salvar seleção antes do modal
                        const dsSel = window.getSelection();
                        let dsRange = null;
                        if (dsSel && dsSel.rangeCount > 0) { dsRange = dsSel.getRangeAt(0).cloneRange(); }

                        const dateValue = await this.showCalendarModal(label);

                        // Restaurar seleção após o modal
                        if (this.lastActiveElement) {
                            this.lastActiveElement.focus();
                            await new Promise(r => setTimeout(r, 10));
                        }
                        if (dsRange && dsSel) {
                            try { dsSel.removeAllRanges(); dsSel.addRange(dsRange); } catch (e) { }
                        }

                        if (dateValue) {
                            finalContent = finalContent.split(pattern).join(dateValue);
                        } else {
                            finalContent = finalContent.split(pattern).join('');
                        }
                    }
                }

                let hasCustomVars = false;
                const customVariables = finalContent.match(/{{([^{}]+)}}/g);
                if (customVariables && customVariables.length > 0) {
                    hasCustomVars = true;
                    // Filtrar variáveis: remover repeat vars (que contêm :) e a sintaxe de reuse (=)
                    const uniqueVariables = [...new Set(customVariables)]
                        .map(v => v.replace(/{{|}}/g, ''))
                        .filter(v => !v.includes(':') && !v.startsWith('='));

                    // Se não houver variáveis customizadas após filtragem, pular
                    if (uniqueVariables.length === 0) {
                        hasCustomVars = false;
                    } else {
                        const variableValues = await this.promptForVariables(uniqueVariables);

                        if (!variableValues) return; // Cancelado

                        for (const key in variableValues) {
                            const target = `{{${key}}}`;
                            // Valor digitado é texto: escapa para não virar HTML na inserção rica
                            const value = this.escapeHtml(variableValues[key]);
                            // Uso de split/join para substituição global segura de strings literais
                            finalContent = finalContent.split(target).join(value);
                        }
                    }
                }

                // Limite de segurança para expansão final (evita freezes se o DOM retornar lixo gigante).
                // Alinhado ao limite de salvamento (50.000 chars) aplicado no popup/dashboard.
                if (finalContent.length > 50000) finalContent = finalContent.substring(0, 50000);

                let processedContent;
                // PATCH CORRETIVO: WhatsApp Web não suporta HTML injetado e requer eventos nativos
                const isWhatsApp = window.location.hostname.includes('whatsapp.com');

                if (this.formattingEnabled && !isWhatsApp) {
                    // 🆕 IMPORTANTE: Processar imagens DEPOIS do convertSimpleSyntaxToHtml
                    // para evitar que as regex de formatação quebrem o HTML gerado
                    const hasImagemVar = finalContent.includes('<div style="border: 1px dashed');
                    if (!hasImagemVar) {
                        processedContent = this.convertSimpleSyntaxToHtml(finalContent);
                    } else {
                        // Se tem imagem, o HTML já está pronto, só converter quebras de linha
                        processedContent = finalContent.replace(/\n/g, '<br>');
                    }
                } else {
                    processedContent = this.stripHtmlAndNormalizeNewlines(finalContent);
                }
                // Versão em texto: conta nos caracteres economizados (o GIF embutido não pode)
                // e é a que entra fora dos webmails.
                const comMarcadores = processedContent;
                processedContent = comMarcadores.replace(/[\uE000\uE001]/g, '');
                const podeAnimar = comMarcadores !== processedContent && this.formattingEnabled &&
                    this.isContentEditable(targetElement) &&
                    PromptoShared.siteAceitaEmojiAnimado(window.location.hostname);
                const conteudoParaInserir = podeAnimar
                    ? await this._resolverEmojisAnimados(comMarcadores) : processedContent;
                if (this.debugMode) {
                    console.log('🔄 Expandindo Prompto:', trigger, '→', processedContent.substring(0, 50) + '...');
                }

                // Incrementa usage e salva
                const realTrigger = trigger.startsWith('/') ? trigger : '/' + trigger;
                // Tenta achar com ou sem a barra no objeto interno
                const snippetKey = this.snippets[realTrigger] ? realTrigger : (this.snippets[trigger] ? trigger : null);

                if (snippetKey) {
                    this.snippets[snippetKey].usage = (this.snippets[snippetKey].usage || 0) + 1;
                    this.scheduleSnippetsSave();
                }


                // Cálculo de economia para gamificação
                const charsSaved = processedContent.length - trigger.length;
                chrome.runtime.sendMessage({
                    action: 'incrementExpansion',
                    charsSaved: Math.max(0, charsSaved)
                }).catch(() => { });
                for (const r of lembretesPedidos) {
                    chrome.runtime.sendMessage({
                        action: 'lembreteCriar', quando: r.quando, texto: r.texto || trigger,
                        url: location.href, titulo: document.title, origem: 'variavel'
                    }).catch(() => { });
                }

                // Garante foco antes de inserir (Gmail perde foco com picker/modais)
                if (this.isContentEditable(targetElement)) {
                    targetElement.focus();
                    await new Promise(r => setTimeout(r, 20));
                }

                if (targetElement.tagName === 'INPUT' || targetElement.tagName === 'TEXTAREA') {
                    this.expandInFormField(targetElement, trigger, conteudoParaInserir, triggerPos);
                } else if (this.isContentEditable(targetElement)) {
                    this.expandInContentEditableWithOptions(targetElement, trigger, conteudoParaInserir, triggerPos);
                } else {
                    this.expandInGenericField(targetElement, trigger, conteudoParaInserir);
                }

                this.showExpansionFeedback(trigger, processedContent);
                this.playSuccessSound(); // Feedback Sonoro
                this.hidePicker(); // Fecha o menu ao expandir

            } catch (error) {
                console.error('❌ Erro na expansão do Prompto:', error);
            } finally {
                this.isExpanding = false;
            }
        }

        // Troca cada marcador de {{emoji:X}} pelo GIF embutido (data:, para quem recebe o
        // e-mail também ver). Sem GIF disponível, fica o emoji em texto.
        async _resolverEmojisAnimados(html) {
            const marcador = /\uE000([^\uE001]+)\uE001/g;
            const imagens = {};
            await Promise.all([...new Set([...html.matchAll(marcador)].map(m => m[1]))].map(async (emoji) => {
                const caminho = PromptoShared.caminhoEmojiAnimado(emoji);
                if (!caminho) return;
                try {
                    const blob = await (await fetch(chrome.runtime.getURL(caminho))).blob();
                    imagens[emoji] = await new Promise((ok, erro) => {
                        const leitor = new FileReader();
                        leitor.onload = () => ok(leitor.result);
                        leitor.onerror = () => erro(leitor.error);
                        leitor.readAsDataURL(blob);
                    });
                } catch (e) {
                    console.warn('Prompto: GIF do emoji indisponível', emoji, e);
                }
            }));
            return html.replace(marcador, (m, emoji) => imagens[emoji]
                ? `<img src="${imagens[emoji]}" alt="${emoji}" width="28" height="28" style="width:28px;height:28px;vertical-align:middle;">`
                : emoji);
        }

        // --- AUDIO ENGINE (Sintetizador Nativo) ---
        playSuccessSound() {
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext) return;

                const ctx = new AudioContext();
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = 'sine';
                // Efeito "Pop" suave: Pitch drop rápido
                osc.frequency.setValueAtTime(800, ctx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.1);

                gain.gain.setValueAtTime(0.1, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

                osc.connect(gain);
                gain.connect(ctx.destination);

                osc.start();
                osc.stop(ctx.currentTime + 0.15);
            } catch (e) { /* Ignora erros de áudio (autoplay policy) */ }
        }

        playLevelUpSound() {
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext) return;

                const ctx = new AudioContext();

                const playNote = (freq, time, duration) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'triangle'; // Som de "game" 8-bit
                    osc.frequency.value = freq;

                    gain.gain.setValueAtTime(0.1, time);
                    gain.gain.linearRampToValueAtTime(0, time + duration);

                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(time);
                    osc.stop(time + duration);
                };

                const now = ctx.currentTime;
                // Acorde de Vitória (C Major Arpeggio)
                playNote(523.25, now, 0.2);       // C5
                playNote(659.25, now + 0.1, 0.2); // E5
                playNote(783.99, now + 0.2, 0.2); // G5
                playNote(1046.50, now + 0.3, 0.6);// C6 (Longa)
            } catch (e) { }
        }
        // --- FIM AUDIO ENGINE ---

        // Processa variáveis condicionais {{se_vazio:variavel|fallback_text}}
        _processConditionalVariables(content, currentValues) {
            return content.replace(/{{se_vazio:([a-zA-Z0-9_À-ÿ\s]+)\|(.+?)}}/g, (match, varName, fallbackText) => {
                const currentVarValue = currentValues[varName] || '';

                const naSubj = this.t('fb_subject_na') || 'Assunto não disponível';
                const colleague = this.t('fb_recipient_fallback') || 'Colega';

                if (currentVarValue.trim() === '' || currentVarValue === naSubj || currentVarValue === colleague) {
                    return fallbackText;
                }
                return `{{${varName}}}`;
            });
        }

        // Processa variáveis de cálculo de data/hora
        _processDateCalculationVariables(content) {
            // Suporta: {{DATA:+14_dias}}, {{DATA:-1_meses}}, {{DATA:+2_anos}}, {{DATA:+3_semanas}},
            // {{data:+3_dias:DD/MM}}, {{DATA:DD/MM/YYYY}}, {{DATA:DD/MM}}, {{HORA:HH:mm}}
            return content.replace(/{{(data|hora|DATA|HORA)(?::([^}]+))?}}/gi, (match, type, inner) => {
                let date = new Date();
                const typeLower = type.toLowerCase();
                let numOffset = 0;
                let unitLower = '';
                let format = '';

                if (inner) {
                    const parts = inner.split(':');
                    const offsetMatch = parts[0].match(/^([+-]?\d+)_?(dias?|meses?|anos?|semanas?|horas?|minutos?)?$/i);
                    if (offsetMatch) {
                        numOffset = parseInt(offsetMatch[1], 10) || 0;
                        unitLower = (offsetMatch[2] || '').toLowerCase();
                        format = parts[1] || '';
                    } else {
                        // Formato puro (ex: DD/MM/YYYY, DD/MM, HH:mm) ou valor fixo (ex: 01/01/2026)
                        format = parts[0];
                    }
                }

                switch (unitLower) {
                    case 'dia':
                    case 'dias': date.setDate(date.getDate() + numOffset); break;
                    case 'semana':
                    case 'semanas': date.setDate(date.getDate() + numOffset * 7); break;
                    case 'mes':
                    case 'mês':
                    case 'meses': date.setMonth(date.getMonth() + numOffset); break;
                    case 'ano':
                    case 'anos': date.setFullYear(date.getFullYear() + numOffset); break;
                    case 'hora':
                    case 'horas': date.setHours(date.getHours() + numOffset); break;
                    case 'minuto':
                    case 'minutos': date.setMinutes(date.getMinutes() + numOffset); break;
                }

                let output;
                if (typeLower === 'data') {
                    output = this._formatDate(date, format || 'DD/MM/YYYY');
                } else if (typeLower === 'hora') {
                    output = this._formatDate(date, format || 'HH:mm');
                } else {
                    return match;
                }

                // Armazena o valor para reuso via {{=data}} / {{=hora}}
                if (inner) {
                    this._reuseValues = this._reuseValues || {};
                    this._reuseValues[typeLower] = output;
                }

                return output;
            });
        }

        // Converte DD/MM/YYYY para Date
        _parseDateBR(str) {
            if (!str) return null;
            // Aceita DD/MM/YYYY, DD-MM-YYYY ou YYYY-MM-DD (formato do input[type=date])
            if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
                const [y, m, d] = str.split('-').map(Number);
                return new Date(y, m - 1, d);
            }
            const clean = str.replace(/-/g, '/').trim();
            const parts = clean.split('/');
            if (parts.length !== 3) return null;
            const [day, month, year] = parts.map(Number);
            if (!day || !month || !year) return null;
            return new Date(year, month - 1, day);
        }

        // Mostra um calendário nativo para o usuário escolher a data base
        _showDatePickerDialog(label) {
            return new Promise((resolve) => {
                const overlay = document.createElement('div');
                overlay.style.cssText = `
                    position:fixed;inset:0;z-index:2147483647;
                    display:flex;align-items:center;justify-content:center;
                    background:rgba(0,0,0,0.55);backdrop-filter:blur(4px);
                    font-family:'Segoe UI',sans-serif;
                `;

                const today = new Date();
                const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

                overlay.innerHTML = `
                <div style="background:oklch(22% 0.02 260/0.95);border:1px solid rgba(255,255,255,0.15);
                            border-radius:16px;padding:24px;min-width:280px;box-shadow:0 24px 64px rgba(0,0,0,0.5);
                            color:#f0f0f0;display:flex;flex-direction:column;gap:14px;">
                    <p style="margin:0;font-size:0.95rem;font-weight:600;color:#a78bfa;">📅 ${label}</p>
                    <input type="date" id="prompto-date-input" value="${todayISO}"
                        style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.2);
                               border-radius:8px;padding:10px 12px;color:#f0f0f0;font-size:1rem;
                               outline:none;width:100%;box-sizing:border-box;cursor:pointer;
                               color-scheme:dark;">
                    <div style="display:flex;gap:8px;justify-content:flex-end;">
                        <button id="prompto-date-cancel"
                            style="background:none;border:1px solid rgba(255,255,255,0.2);border-radius:8px;
                                   color:#aaa;padding:8px 16px;cursor:pointer;font-size:0.85rem;">
                            Cancelar
                        </button>
                        <button id="prompto-date-confirm"
                            style="background:#a78bfa;border:none;border-radius:8px;
                                   color:#fff;padding:8px 18px;cursor:pointer;font-size:0.85rem;font-weight:600;">
                            Confirmar
                        </button>
                    </div>
                </div>`;

                document.body.appendChild(overlay);

                const input = overlay.querySelector('#prompto-date-input');
                input.focus();

                overlay.querySelector('#prompto-date-confirm').addEventListener('click', () => {
                    const val = input.value; // YYYY-MM-DD
                    document.body.removeChild(overlay);
                    resolve(val || null);
                });

                overlay.querySelector('#prompto-date-cancel').addEventListener('click', () => {
                    document.body.removeChild(overlay);
                    resolve(null);
                });

                overlay.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { overlay.querySelector('#prompto-date-confirm').click(); }
                    if (e.key === 'Escape') { overlay.querySelector('#prompto-date-cancel').click(); }
                });
            });
        }

        // ========================================
        // 🏢 VARIÁVEIS SOCIAIS
        // ========================================

        async _processSocialVariables(content) {
            // ── CNPJ ──────────────────────────────────────────────────────
            if (content.includes('{{cnpj')) {
                const matches = [...content.matchAll(/{{cnpj(?:\.(\w+))?:((?:[^{}]|{{[^{}]*}})*)}}/g)];
                if (matches.length > 0) {
                    // Coletar todos os CNPJs únicos necessários
                    const cnpjInputsNeeded = new Set();
                    const cnpjCache = {}; // cnpj_limpo → dados completos da API

                    for (const match of matches) {
                        let raw = match[2].trim();
                        if (raw.startsWith('{{input:')) {
                            cnpjInputsNeeded.add('__input__');
                        } else {
                            cnpjInputsNeeded.add(raw.replace(/\D/g, ''));
                        }
                    }

                    // Se há variáveis com {{input:}}, pedir o CNPJ UMA única vez
                    let inputCNPJ = null;
                    if (cnpjInputsNeeded.has('__input__')) {
                        inputCNPJ = await this._showTextInputDialog('Informe o CNPJ', '00.000.000/0000-00');
                        if (inputCNPJ) {
                            cnpjInputsNeeded.delete('__input__');
                            cnpjInputsNeeded.add(inputCNPJ.replace(/\D/g, ''));
                        }
                    }

                    // Buscar dados de cada CNPJ único (com loading)
                    for (const cnpjClean of cnpjInputsNeeded) {
                        if (cnpjClean && !cnpjCache[cnpjClean]) {
                            const toast = this._showLoadingToast('🏢 Consultando CNPJ...');
                            try {
                                cnpjCache[cnpjClean] = await PromptoShared.lookupCNPJ(cnpjClean);
                                // Guarda o cliente para a ficha achá-lo depois pelo nome.
                                if (cnpjCache[cnpjClean]) PromptoShared.salvarCliente(cnpjClean, cnpjCache[cnpjClean]);
                            } catch (e) { cnpjCache[cnpjClean] = null; }
                            toast.remove();
                        }
                    }

                    // Substituir todas as ocorrências usando o cache
                    for (const match of matches) {
                        const field = match[1] || 'completo';
                        let raw = match[2].trim();
                        let cnpjClean;
                        if (raw.startsWith('{{input:')) {
                            cnpjClean = inputCNPJ ? inputCNPJ.replace(/\D/g, '') : null;
                        } else {
                            cnpjClean = raw.replace(/\D/g, '');
                        }
                        if (!cnpjClean) { content = content.replace(match[0], '[CNPJ cancelado]'); continue; }
                        const d = cnpjCache[cnpjClean];
                        const result = d ? this.escapeHtml(this._extractCNPJField(d, field, cnpjClean)) : '[CNPJ não encontrado]';
                        content = content.replace(match[0], () => result);
                    }
                }
            }

            // ── CEP ───────────────────────────────────────────────────────
            if (content.includes('{{cep')) {
                const matches = [...content.matchAll(/{{cep(?:\.(\w+))?:((?:[^{}]|{{[^{}]*}})*)}}/g)];
                if (matches.length > 0) {
                    const cepInputsNeeded = new Set();
                    const cepCache = {};

                    for (const match of matches) {
                        let raw = match[2].trim();
                        if (raw.startsWith('{{input:')) {
                            cepInputsNeeded.add('__input__');
                        } else {
                            cepInputsNeeded.add(raw.replace(/\D/g, ''));
                        }
                    }

                    let inputCEP = null;
                    if (cepInputsNeeded.has('__input__')) {
                        inputCEP = await this._showTextInputDialog('Informe o CEP', '00000-000');
                        if (inputCEP) {
                            cepInputsNeeded.delete('__input__');
                            cepInputsNeeded.add(inputCEP.replace(/\D/g, ''));
                        }
                    }

                    for (const cepClean of cepInputsNeeded) {
                        if (cepClean && !cepCache[cepClean]) {
                            const toast = this._showLoadingToast('📮 Consultando CEP...');
                            try {
                                cepCache[cepClean] = await PromptoShared.lookupCEP(cepClean);
                            } catch (e) { cepCache[cepClean] = null; }
                            toast.remove();
                        }
                    }

                    for (const match of matches) {
                        const field = match[1] || 'completo';
                        let raw = match[2].trim();
                        let cepClean;
                        if (raw.startsWith('{{input:')) {
                            cepClean = inputCEP ? inputCEP.replace(/\D/g, '') : null;
                        } else {
                            cepClean = raw.replace(/\D/g, '');
                        }
                        if (!cepClean) { content = content.replace(match[0], '[CEP cancelado]'); continue; }
                        const d = cepCache[cepClean];
                        const result = d ? this.escapeHtml(this._extractCEPField(d, field, cepClean)) : '[CEP não encontrado]';
                        content = content.replace(match[0], () => result);
                    }
                }
            }

            return content;
        }

        _extractCNPJField(d, field, cnpjClean) {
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
            // Sócios, capital, natureza jurídica (shared.js)
            const societario = PromptoShared.cnpjCampoSocietario(d, field);
            if (societario !== null) return societario;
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
                        `CNPJ: ${cnpjClean.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')}`,
                        `Endereço: ${enderecoCompleto}`,
                        cnae ? `CNAE: ${cnae}` : '',
                        situacao ? `Situação: ${situacao}` : '',
                        abertura ? `Data de Abertura: ${abertura}` : '',
                        ...PromptoShared.cnpjLinhasSocietarias(d),
                        `Regime Tributário: ${regime.regime}`,
                        regime.porte ? `Porte: ${regime.porte}` : '',
                        telefone ? `Telefone: ${telefone}` : '',
                        email ? `Email: ${email}` : '',
                    ].filter(Boolean).join('\n');
            }
        }

        _extractCEPField(d, field, cepClean) {
            const logradouro = d.logradouro || '';
            const bairro = d.bairro || '';
            const cidade = d.localidade || '';
            const uf = d.uf || '';
            const cepFmt = d.cep || cepClean.replace(/(\d{5})(\d{3})/, '$1-$2');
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
        }

        _showLoadingToast(msg) {
            const el = document.createElement('div');
            el.style.cssText = `
                position:fixed;bottom:24px;left:50%;transform:translateX(-50%);
                z-index:2147483647;background:oklch(22% 0.02 260/0.95);
                border:1px solid rgba(167,139,250,0.4);border-radius:12px;
                padding:10px 20px;color:#a78bfa;font-size:0.88rem;font-weight:600;
                font-family:'Segoe UI',sans-serif;box-shadow:0 8px 32px rgba(0,0,0,0.4);
                display:flex;align-items:center;gap:8px;
                animation:fadeIn 0.2s ease;
            `;
            el.innerHTML = `<span style="animation:spin 1s linear infinite;display:inline-block;">⏳</span> ${msg}`;
            document.body.appendChild(el);
            return el;
        }

        async _fetchCNPJ(cnpj, field = 'completo') {
            if (!cnpj || cnpj.length !== 14) return '[CNPJ inválido]';
            try {
                const d = await PromptoShared.lookupCNPJ(cnpj);
                if (!d) return '[CNPJ não encontrado]';
                PromptoShared.salvarCliente(cnpj, d);

                const razao = d.razao_social || '';
                const fantasia = d.nome_fantasia || razao;
                const logradouro = d.logradouro || '';
                const numero = d.numero || 'S/N';
                const complemento = d.complemento ? `, ${d.complemento}` : '';
                const bairro = d.bairro || '';
                const municipio = d.municipio || '';
                const uf = d.uf || '';
                const cep = d.cep ? d.cep.replace(/(\d{5})(\d{3})/, '$1-$2') : '';
                const cnae = d.cnae_fiscal_descricao || d.cnaes_secundarios?.[0]?.descricao || '';
                const situacao = d.descricao_situacao_cadastral || '';
                const telefone = d.ddd_telefone_1 ? `(${d.ddd_telefone_1.substring(0, 2)}) ${d.ddd_telefone_1.substring(2)}` : '';
                const email = d.email || '';
                const regime = PromptoShared.cnpjRegime(d);
                const abertura = PromptoShared.cnpjAbertura(d);
                const enderecoCompleto = `${logradouro}, ${numero}${complemento} — ${bairro}, ${municipio}/${uf} — CEP: ${cep}`;
                const societario = PromptoShared.cnpjCampoSocietario(d, field);
                if (societario !== null) return societario;

                switch (field) {
                    case 'razao': return razao;
                    case 'fantasia': return fantasia;
                    case 'logradouro': return logradouro;
                    case 'numero': return numero;
                    case 'bairro': return bairro;
                    case 'cidade': return municipio;
                    case 'municipio': return municipio;
                    case 'uf': return uf;
                    case 'estado': return uf;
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
                    case 'completo':
                    default:
                        return [
                            `Razão Social: ${razao}`,
                            fantasia && fantasia !== razao ? `Nome Fantasia: ${fantasia}` : '',
                            `CNPJ: ${cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')}`,
                            `Endereço: ${enderecoCompleto}`,
                            cnae ? `CNAE: ${cnae}` : '',
                            situacao ? `Situação: ${situacao}` : '',
                            abertura ? `Data de Abertura: ${abertura}` : '',
                            ...PromptoShared.cnpjLinhasSocietarias(d),
                            `Regime Tributário: ${regime.regime}`,
                            regime.porte ? `Porte: ${regime.porte}` : '',
                            telefone ? `Telefone: ${telefone}` : '',
                            email ? `Email: ${email}` : '',
                        ].filter(Boolean).join('\n');
                }
            } catch (e) {
                return '[Erro ao consultar CNPJ]';
            }
        }

        async _fetchCEP(cep, field = 'completo') {
            if (!cep || cep.length !== 8) return '[CEP inválido]';
            try {
                const d = await PromptoShared.lookupCEP(cep);
                if (!d) return '[CEP não encontrado]';

                const logradouro = d.logradouro || '';
                const complemento = d.complemento || '';
                const bairro = d.bairro || '';
                const cidade = d.localidade || '';
                const uf = d.uf || '';
                const cepFmt = d.cep || cep.replace(/(\d{5})(\d{3})/, '$1-$2');
                const ibge = d.ibge || '';

                switch (field) {
                    case 'logradouro': return logradouro;
                    case 'complemento': return complemento;
                    case 'bairro': return bairro;
                    case 'cidade': return cidade;
                    case 'municipio': return cidade;
                    case 'uf': return uf;
                    case 'estado': return uf;
                    case 'ibge': return ibge;
                    case 'completo':
                    default:
                        return [
                            logradouro ? `${logradouro}${complemento ? ', ' + complemento : ''}` : '',
                            bairro ? `Bairro: ${bairro}` : '',
                            `${cidade}/${uf}`,
                            `CEP: ${cepFmt}`,
                        ].filter(Boolean).join(' — ');
                }
            } catch (e) {
                return '[Erro ao consultar CEP]';
            }
        }

        // ========================================
        // 🗂️ FICHA DE CLIENTE — {{ficha_cliente}} / {{ficha_cliente:CNPJ}}
        // ========================================
        // Abre uma ficha com os dados do CNPJ; o usuário marca os campos e o
        // texto escolhido entra no lugar da variável. Clientes já consultados
        // ficam em `clientes_v1` (shared.js) e são achados pelo nome, sem rede.

        async _processFichaCliente(content) {
            const re = /{{ficha_cliente(?::([^{}]*))?}}/;
            let m;
            while ((m = content.match(re))) {
                // A ficha rouba o foco: guarda a seleção e devolve depois.
                const sel = window.getSelection();
                const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
                const texto = await this.showFichaCliente((m[1] || '').trim());
                if (this.lastActiveElement) {
                    this.lastActiveElement.focus();
                    await new Promise(r => setTimeout(r, 10));
                }
                if (range && sel) {
                    try { sel.removeAllRanges(); sel.addRange(range); } catch (e) { }
                }
                if (texto === null) return null;
                const seguro = this.escapeHtml(texto);
                content = content.replace(m[0], () => seguro);
            }
            return content;
        }

        showFichaCliente(cnpjInicial = '') {
            return new Promise((resolve) => {
                this.ensureShadowRoot();
                const antigo = this.shadowRoot.getElementById('prompto-ficha');
                if (antigo) antigo.remove();

                const S = PromptoShared;
                const T = (key, fallback, vars) => {
                    const v = this.t(key);
                    let s = (v && v !== key) ? v : fallback;
                    if (vars) Object.keys(vars).forEach((k) => { s = s.split(`{${k}}`).join(vars[k]); });
                    return s;
                };
                const esc = (s) => this.escapeHtml(String(s == null ? '' : s));
                const ROTULOS_PT = {
                    cnpj: 'CNPJ', razao: 'Razão social', fantasia: 'Nome fantasia', endereco: 'Endereço',
                    cep: 'CEP', municipio: 'Município/UF', cnae: 'CNAE principal', abertura: 'Data de abertura',
                    situacao: 'Situação cadastral', natureza: 'Natureza jurídica', capital: 'Capital social',
                    socios: 'Sócios', regime: 'Regime tributário', porte: 'Porte', telefone: 'Telefone', email: 'E-mail'
                };
                const rotulos = {};
                S.FICHA_CAMPOS.forEach((c) => { rotulos[c.id] = T('fc_campo_' + c.id, ROTULOS_PT[c.id]); });
                const digitosCNPJ = (s) => String(s || '').replace(/\D/g, '');

                const root = document.createElement('div');
                root.id = 'prompto-ficha';
                root.setAttribute('role', 'dialog');
                root.setAttribute('aria-modal', 'true');
                root.setAttribute('aria-label', T('fc_titulo', 'Ficha do cliente'));
                root.innerHTML = `
                    <style>
                        #prompto-ficha {
                            position: fixed; inset: 0; z-index: 2147483647;
                            display: flex; justify-content: center; align-items: flex-start;
                            padding: 10vh 16px 16px;
                            background: rgba(5, 5, 10, 0.45);
                            -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
                            font-family: var(--font-main, system-ui, sans-serif);
                            /* Sem animação de entrada: abre a cada /cliente digitado. */
                        }
                        #prompto-ficha * { box-sizing: border-box; }
                        /* O shadow root tem um "label { uppercase; 11px }" global dos formulários. */
                        #prompto-ficha label {
                            font-size: inherit; font-weight: inherit; color: inherit;
                            text-transform: none; letter-spacing: normal; margin: 0;
                        }
                        #prompto-ficha .fc-panel {
                            width: min(540px, 100%); max-height: 80vh;
                            display: flex; flex-direction: column;
                            background: var(--surface, rgba(22, 22, 28, 0.92));
                            -webkit-backdrop-filter: var(--glass, blur(16px) saturate(180%));
                            backdrop-filter: var(--glass, blur(16px) saturate(180%));
                            border: 1px solid var(--border, rgba(255,255,255,0.1));
                            border-radius: 16px;
                            box-shadow: var(--shadow-lg, 0 20px 50px -12px rgba(0,0,0,0.5));
                            color: var(--text, #F7FAFC);
                            overflow: hidden;
                        }
                        #prompto-ficha .fc-head {
                            display: flex; align-items: center; gap: 10px;
                            padding: 14px 16px 10px;
                        }
                        #prompto-ficha .fc-title {
                            font-family: var(--font-display, inherit); font-size: 15px; font-weight: 600;
                        }
                        #prompto-ficha .fc-id { flex: 1; min-width: 0; }
                        #prompto-ficha .fc-razao {
                            font-family: var(--font-display, inherit); font-size: 15px; font-weight: 600;
                            white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                        }
                        #prompto-ficha .fc-sub { font-size: 12px; color: var(--text-muted, #94A3B8); margin-top: 2px; }
                        #prompto-ficha .fc-search {
                            margin: 0 16px 8px; padding: 11px 14px; width: calc(100% - 32px);
                            font: 500 15px var(--font-main, inherit); color: inherit;
                            background: rgba(127,127,127,0.08);
                            border: 1px solid var(--border, rgba(255,255,255,0.1)); border-radius: 10px;
                            outline: none;
                        }
                        #prompto-ficha .fc-search::placeholder { color: var(--text-muted, #94A3B8); opacity: 1; }
                        #prompto-ficha .fc-search:focus-visible { border-color: var(--primary, #00E6CC); }
                        #prompto-ficha .fc-list { overflow-y: auto; padding: 0 8px 8px; }
                        #prompto-ficha .fc-group {
                            padding: 6px 10px 4px; font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em;
                            text-transform: uppercase; color: var(--text-muted, #94A3B8);
                        }
                        #prompto-ficha .fc-item {
                            display: block; width: 100%; text-align: left; cursor: pointer;
                            padding: 9px 10px; border-radius: 8px;
                            border: 1px solid transparent; background: transparent; color: inherit;
                            font: inherit;
                            transition: background-color 80ms ease, border-color 80ms ease;
                        }
                        #prompto-ficha .fc-item.ativo {
                            background: color-mix(in srgb, var(--primary, #00E6CC) 14%, transparent);
                            border-color: color-mix(in srgb, var(--primary, #00E6CC) 35%, transparent);
                        }
                        #prompto-ficha .fc-item-nome { font-size: 14px; font-weight: 600; }
                        #prompto-ficha .fc-item-meta { font-size: 12px; color: var(--text-muted, #94A3B8); margin-top: 2px; }
                        #prompto-ficha .fc-vazio { padding: 14px 12px; font-size: 13px; color: var(--text-muted, #94A3B8); line-height: 1.5; }
                        #prompto-ficha .fc-status {
                            margin: 0 16px 10px; padding: 8px 12px; border-radius: 8px; font-size: 12.5px;
                            background: rgba(127,127,127,0.08); color: var(--text-muted, #94A3B8);
                        }
                        #prompto-ficha .fc-status.erro { background: rgba(239, 68, 68, 0.12); color: #fca5a5; }
                        :host([data-theme-mode="light"]) #prompto-ficha .fc-status.erro { color: #b91c1c; }
                        #prompto-ficha .fc-fields {
                            overflow-y: auto; padding: 2px 8px 8px;
                            border-top: 1px solid var(--border, rgba(255,255,255,0.1));
                        }
                        #prompto-ficha .fc-field {
                            display: grid; grid-template-columns: 18px 130px 1fr; gap: 10px; align-items: start;
                            padding: 7px 8px; border-radius: 8px; cursor: pointer;
                            font-size: 13px; line-height: 1.45;
                        }
                        #prompto-ficha .fc-field input { margin: 2px 0 0; width: 16px; height: 16px; accent-color: var(--primary, #00E6CC); cursor: pointer; }
                        #prompto-ficha .fc-field-label { color: var(--text-muted, #94A3B8); }
                        #prompto-ficha .fc-field-valor { color: var(--text-muted, #94A3B8); overflow-wrap: anywhere; }
                        #prompto-ficha .fc-field.marcado .fc-field-label,
                        #prompto-ficha .fc-field.marcado .fc-field-valor { color: var(--text, #F7FAFC); }
                        #prompto-ficha .fc-field:focus-within { background: rgba(127,127,127,0.10); }
                        #prompto-ficha .fc-opts {
                            display: flex; align-items: center; justify-content: space-between; gap: 10px;
                            padding: 10px 16px; font-size: 12.5px;
                            border-top: 1px solid var(--border, rgba(255,255,255,0.1));
                        }
                        #prompto-ficha .fc-format { display: flex; gap: 14px; color: var(--text-muted, #94A3B8); }
                        #prompto-ficha .fc-format label { display: flex; align-items: center; gap: 6px; cursor: pointer; white-space: nowrap; }
                        #prompto-ficha .fc-format input { accent-color: var(--primary, #00E6CC); margin: 0; }
                        #prompto-ficha .fc-actions {
                            display: flex; align-items: center; gap: 8px; padding: 0 16px 14px;
                        }
                        #prompto-ficha .fc-count { flex: 1; font-size: 12px; color: var(--text-muted, #94A3B8); }
                        #prompto-ficha .fc-btn {
                            display: inline-flex; align-items: center; gap: 6px;
                            padding: 7px 14px; border-radius: 8px; cursor: pointer;
                            font: 600 13px var(--font-main, inherit); color: inherit;
                            background: transparent; border: 1px solid var(--border, rgba(255,255,255,0.12));
                            transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), background-color 160ms ease, opacity 160ms ease;
                        }
                        #prompto-ficha .fc-btn:active:not(:disabled) { transform: scale(0.97); }
                        #prompto-ficha .fc-btn:disabled { opacity: 0.45; cursor: default; }
                        #prompto-ficha .fc-btn.fc-primario {
                            background: var(--primary, #00E6CC); color: var(--bg, #06121a); border-color: transparent;
                        }
                        #prompto-ficha .fc-btn.fc-link { border-color: transparent; padding: 4px 6px; font-weight: 500; color: var(--text-muted, #94A3B8); }
                        #prompto-ficha .fc-btn.fc-icone { padding: 6px 9px; }
                        @media (hover: hover) and (pointer: fine) {
                            #prompto-ficha .fc-item:hover:not(.ativo) { background: rgba(127,127,127,0.08); }
                            #prompto-ficha .fc-field:hover { background: rgba(127,127,127,0.08); }
                            #prompto-ficha .fc-btn:hover:not(:disabled):not(.fc-primario) { background: rgba(127,127,127,0.10); }
                            #prompto-ficha .fc-link:hover { color: var(--text, #F7FAFC); }
                        }
                        #prompto-ficha :focus-visible { outline: 2px solid var(--primary, #00E6CC); outline-offset: 1px; }
                        #prompto-ficha .fc-search:focus-visible { outline: none; }
                        #prompto-ficha .fc-foot {
                            padding: 8px 16px; font-size: 11px; color: var(--text-muted, #94A3B8);
                            background: rgba(127,127,127,0.06);
                            border-top: 1px solid var(--border, rgba(255,255,255,0.1));
                        }
                        @media (prefers-reduced-motion: reduce) {
                            #prompto-ficha .fc-btn, #prompto-ficha .fc-item { transition: none; }
                        }
                    </style>
                    <div class="fc-panel"></div>`;
                const panel = root.querySelector('.fc-panel');
                this.shadowRoot.appendChild(root);

                let fechado = false;
                let clientes = [];
                let prefs = { campos: S.FICHA_CAMPOS.filter(c => c.padrao).map(c => c.id), formato: 'rotulo' };

                const fechar = (valor) => {
                    if (fechado) return;
                    fechado = true;
                    root.remove();
                    resolve(valor);
                };

                // Teclas digitadas na ficha não podem chegar aos atalhos da página
                // (Gmail, Notion...): o evento sai do shadow DOM retargetado para o host.
                ['keydown', 'keyup', 'keypress', 'input'].forEach((tipo) => {
                    root.addEventListener(tipo, (e) => e.stopPropagation());
                });
                root.addEventListener('mousedown', (e) => {
                    if (e.target === root) { e.preventDefault(); fechar(null); }
                });

                const dataCurta = (ms) => {
                    if (!ms) return '';
                    const d = new Date(ms);
                    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
                };

                // ── Etapa 1: busca por nome (clientes salvos) ou CNPJ ─────────
                const renderBusca = (termo = '', erro = '') => {
                    panel.onkeydown = null;
                    panel.innerHTML = `
                        <div class="fc-head"><span class="fc-title">🏢 ${esc(T('fc_titulo', 'Ficha do cliente'))}</span></div>
                        <input class="fc-search" type="text" role="combobox" aria-expanded="true" aria-autocomplete="list"
                               aria-controls="fc-listbox" autocomplete="off" spellcheck="false">
                        ${erro ? `<div class="fc-status erro" role="alert">${esc(erro)}</div>` : ''}
                        <div class="fc-list" id="fc-listbox" role="listbox"></div>
                        <div class="fc-foot">${esc(T('fc_dica_busca', '↑↓ navega · Enter abre · Esc fecha'))}</div>`;
                    const input = panel.querySelector('.fc-search');
                    const list = panel.querySelector('.fc-list');
                    input.placeholder = T('fc_busca_placeholder', 'Nome do cliente ou CNPJ');
                    input.setAttribute('aria-label', T('fc_busca_placeholder', 'Nome do cliente ou CNPJ'));
                    input.value = termo;

                    let opcoes = [];
                    let ativo = 0;

                    const marcarAtivo = () => {
                        list.querySelectorAll('.fc-item').forEach((el, i) => {
                            const on = i === ativo;
                            el.classList.toggle('ativo', on);
                            el.setAttribute('aria-selected', on ? 'true' : 'false');
                            if (on) {
                                input.setAttribute('aria-activedescendant', el.id);
                                el.scrollIntoView({ block: 'nearest' });
                            }
                        });
                    };

                    const desenhar = () => {
                        const valor = input.value;
                        const dig = digitosCNPJ(valor);
                        const achados = S.buscarClientes(clientes, valor);
                        opcoes = [];
                        if (dig.length === 14) {
                            const salvo = clientes.find(c => c.cnpj === dig);
                            opcoes.push(salvo ? { tipo: 'cliente', c: salvo } : { tipo: 'consultar', cnpj: dig });
                        }
                        achados.forEach((c) => {
                            if (!opcoes.some(o => o.tipo === 'cliente' && o.c.cnpj === c.cnpj)) opcoes.push({ tipo: 'cliente', c });
                        });
                        ativo = Math.min(ativo, Math.max(opcoes.length - 1, 0));

                        let html = '';
                        if (!valor.trim() && opcoes.length) {
                            html += `<div class="fc-group">${esc(T('fc_recentes', 'Recentes'))}</div>`;
                        }
                        html += opcoes.map((o, i) => {
                            if (o.tipo === 'consultar') {
                                return `<button type="button" class="fc-item" role="option" id="fc-op-${i}" data-i="${i}">
                                    <div class="fc-item-nome">🔎 ${esc(T('fc_consultar', 'Consultar CNPJ {cnpj}', { cnpj: S.formatarCNPJ(o.cnpj) }))}</div>
                                    <div class="fc-item-meta">${esc(T('fc_consultar_dica', 'Busca os dados na Receita e salva o cliente'))}</div>
                                </button>`;
                            }
                            const d = o.c.dados;
                            const fantasia = d.nome_fantasia && d.nome_fantasia !== d.razao_social ? ` · ${d.nome_fantasia}` : '';
                            return `<button type="button" class="fc-item" role="option" id="fc-op-${i}" data-i="${i}">
                                <div class="fc-item-nome">${esc(d.razao_social || S.formatarCNPJ(o.c.cnpj))}</div>
                                <div class="fc-item-meta">${esc(S.formatarCNPJ(o.c.cnpj) + fantasia)}</div>
                            </button>`;
                        }).join('');
                        if (!opcoes.length) {
                            const msg = !clientes.length
                                ? T('fc_vazio_inicial', 'Digite o CNPJ do cliente. Depois da primeira consulta, ele também aparece pelo nome.')
                                : (dig.length > 0 && dig.length < 14
                                    ? T('fc_cnpj_incompleto', 'Continue digitando: o CNPJ tem 14 dígitos.')
                                    : T('fc_vazio', 'Nenhum cliente salvo com esse nome. Digite o CNPJ para consultar.'));
                            html = `<div class="fc-vazio">${esc(msg)}</div>`;
                        }
                        list.innerHTML = html;
                        if (opcoes.length) marcarAtivo(); else input.removeAttribute('aria-activedescendant');
                    };

                    const escolher = (o) => {
                        if (!o) return;
                        if (o.tipo === 'cliente') abrirFicha(o.c);
                        else consultar(o.cnpj, () => renderBusca(input.value, T('fc_nao_encontrado', 'CNPJ não encontrado. Confira os números e tente de novo.')));
                    };

                    input.addEventListener('input', () => { ativo = 0; desenhar(); });
                    input.addEventListener('keydown', (e) => {
                        if (e.key === 'ArrowDown') { e.preventDefault(); if (opcoes.length) { ativo = (ativo + 1) % opcoes.length; marcarAtivo(); } }
                        else if (e.key === 'ArrowUp') { e.preventDefault(); if (opcoes.length) { ativo = (ativo - 1 + opcoes.length) % opcoes.length; marcarAtivo(); } }
                        else if (e.key === 'Enter') {
                            // Sem parar aqui, o mesmo Enter chegaria ao handler da ficha recém-aberta e inseriria na hora.
                            e.preventDefault(); e.stopPropagation(); escolher(opcoes[ativo]);
                        }
                        else if (e.key === 'Escape') { e.preventDefault(); fechar(null); }
                    });
                    list.addEventListener('mousedown', (e) => e.preventDefault()); // mantém o foco no input
                    list.addEventListener('click', (e) => {
                        const item = e.target.closest('.fc-item');
                        if (item) escolher(opcoes[Number(item.dataset.i)]);
                    });

                    desenhar();
                    input.focus();
                };

                // ── Consulta à API (CNPJ novo ou "Atualizar") ─────────────────
                const consultar = async (cnpj, aoFalhar) => {
                    panel.onkeydown = null;
                    panel.innerHTML = `
                        <div class="fc-head"><span class="fc-title">🏢 ${esc(S.formatarCNPJ(cnpj))}</span></div>
                        <div class="fc-status" role="status">⏳ ${esc(T('fc_consultando', 'Consultando CNPJ...'))}</div>
                        <div class="fc-foot">${esc(T('fc_dica_esc', 'Esc fecha'))}</div>`;
                    panel.tabIndex = -1;
                    panel.focus();
                    const esperaEsc = (e) => { if (e.key === 'Escape') { e.preventDefault(); fechar(null); } };
                    panel.addEventListener('keydown', esperaEsc);
                    let d = null;
                    try { d = await S.lookupCNPJ(cnpj); } catch (e) { d = null; }
                    panel.removeEventListener('keydown', esperaEsc);
                    if (fechado) return;
                    if (d) {
                        const reg = await S.salvarCliente(cnpj, d)
                            || { cnpj, dados: S._clienteEnxuto(d), atualizadoEm: Date.now(), usadoEm: Date.now() };
                        const idx = clientes.findIndex(c => c.cnpj === cnpj);
                        if (idx >= 0) clientes.splice(idx, 1);
                        clientes.unshift(reg);
                        abrirFicha(reg);
                    } else {
                        aoFalhar();
                    }
                };

                // ── Etapa 2: a ficha, com os campos para marcar ───────────────
                const abrirFicha = (reg, aviso = '') => {
                    const valores = S.fichaClienteValores(reg.cnpj, reg.dados);
                    const campos = S.FICHA_CAMPOS.map(c => c.id).filter(id => valores[id]);
                    const marcados = new Set(prefs.campos);

                    panel.innerHTML = `
                        <div class="fc-head">
                            <button type="button" class="fc-btn fc-icone fc-voltar">←</button>
                            <div class="fc-id">
                                <div class="fc-razao">${esc(valores.razao || valores.cnpj)}</div>
                                <div class="fc-sub">${esc(valores.cnpj)}${reg.atualizadoEm ? ' · ' + esc(T('fc_atualizado', 'atualizado em {data}', { data: dataCurta(reg.atualizadoEm) })) : ''}</div>
                            </div>
                            <button type="button" class="fc-btn fc-atualizar">↻ ${esc(T('fc_atualizar', 'Atualizar'))}</button>
                        </div>
                        ${aviso ? `<div class="fc-status erro" role="alert">${esc(aviso)}</div>` : ''}
                        <div class="fc-fields">
                            ${campos.map(id => `
                                <label class="fc-field${marcados.has(id) ? ' marcado' : ''}">
                                    <input type="checkbox" value="${id}"${marcados.has(id) ? ' checked' : ''}>
                                    <span class="fc-field-label">${esc(rotulos[id])}</span>
                                    <span class="fc-field-valor">${esc(valores[id])}</span>
                                </label>`).join('')}
                        </div>
                        <div class="fc-opts">
                            <div class="fc-format" role="radiogroup" aria-label="${esc(T('fc_formato', 'Formato'))}">
                                <label><input type="radio" name="fc-formato" value="rotulo"${prefs.formato !== 'valor' ? ' checked' : ''}>${esc(T('fc_formato_rotulo', 'Rótulo: valor'))}</label>
                                <label><input type="radio" name="fc-formato" value="valor"${prefs.formato === 'valor' ? ' checked' : ''}>${esc(T('fc_formato_valor', 'Só o valor'))}</label>
                            </div>
                            <button type="button" class="fc-btn fc-link fc-todos"></button>
                        </div>
                        <div class="fc-actions">
                            <span class="fc-count" aria-live="polite"></span>
                            <button type="button" class="fc-btn fc-copiar">${esc(T('fc_copiar', 'Copiar'))}</button>
                            <button type="button" class="fc-btn fc-primario fc-inserir">${esc(T('fc_inserir', 'Inserir'))} ⏎</button>
                        </div>
                        <div class="fc-foot">${esc(T('fc_dica_ficha', 'Espaço marca · Enter insere · Esc fecha'))}</div>`;

                    const voltar = panel.querySelector('.fc-voltar');
                    voltar.setAttribute('aria-label', T('fc_voltar', 'Voltar'));
                    voltar.title = T('fc_voltar', 'Voltar');
                    const checks = [...panel.querySelectorAll('.fc-field input')];
                    const btnTodos = panel.querySelector('.fc-todos');
                    const btnCopiar = panel.querySelector('.fc-copiar');
                    const btnInserir = panel.querySelector('.fc-inserir');
                    const contador = panel.querySelector('.fc-count');

                    const selecionados = () => checks.filter(c => c.checked).map(c => c.value);
                    const formato = () => (panel.querySelector('input[name="fc-formato"]:checked') || {}).value || 'rotulo';
                    const textoFinal = () => S.formatarFichaCliente(valores, selecionados(), formato(), rotulos);
                    const guardarPrefs = () => {
                        // Campos ausentes neste cliente continuam lembrados para os próximos.
                        const ausentes = prefs.campos.filter(id => !campos.includes(id));
                        prefs = { campos: ausentes.concat(selecionados()), formato: formato() };
                        try { chrome.storage.local.set({ [S.FICHA_PREFS_KEY]: prefs }); } catch (e) { }
                    };
                    const atualizarEstado = () => {
                        const n = selecionados().length;
                        checks.forEach(c => c.closest('.fc-field').classList.toggle('marcado', c.checked));
                        contador.textContent = n === 1
                            ? T('fc_um_campo', '1 campo')
                            : T('fc_n_campos', '{n} campos', { n });
                        btnInserir.disabled = n === 0;
                        btnCopiar.disabled = n === 0;
                        btnTodos.textContent = n === checks.length
                            ? T('fc_desmarcar_todos', 'Desmarcar todos')
                            : T('fc_marcar_todos', 'Marcar todos');
                    };
                    const inserir = () => {
                        if (!selecionados().length) return;
                        guardarPrefs();
                        S.salvarCliente(reg.cnpj); // sobe o cliente para o topo dos recentes
                        fechar(textoFinal());
                    };

                    checks.forEach((c, i) => {
                        c.addEventListener('change', atualizarEstado);
                        c.addEventListener('keydown', (e) => {
                            if (e.key === 'ArrowDown' && checks[i + 1]) { e.preventDefault(); checks[i + 1].focus(); }
                            if (e.key === 'ArrowUp' && checks[i - 1]) { e.preventDefault(); checks[i - 1].focus(); }
                        });
                    });
                    btnTodos.addEventListener('click', () => {
                        const marcar = selecionados().length !== checks.length;
                        checks.forEach(c => { c.checked = marcar; });
                        atualizarEstado();
                    });
                    btnCopiar.addEventListener('click', async () => {
                        const texto = textoFinal();
                        if (!texto) return;
                        try {
                            await navigator.clipboard.writeText(texto);
                            guardarPrefs();
                            btnCopiar.textContent = '✓ ' + T('fc_copiado', 'Copiado');
                            setTimeout(() => { if (!fechado) btnCopiar.textContent = T('fc_copiar', 'Copiar'); }, 1400);
                        } catch (e) { }
                    });
                    btnInserir.addEventListener('click', inserir);
                    voltar.addEventListener('click', () => renderBusca(''));
                    panel.querySelector('.fc-atualizar').addEventListener('click', () => {
                        consultar(reg.cnpj, () => abrirFicha(reg, T('fc_falha_atualizar', 'Não deu para atualizar agora. Mostrando os dados salvos.')));
                    });
                    panel.onkeydown = (e) => {
                        if (e.key === 'Escape') { e.preventDefault(); fechar(null); return; }
                        if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); inserir(); }
                    };

                    atualizarEstado();
                    (checks[0] || btnInserir).focus();
                };

                // ── Início ───────────────────────────────────────────────────
                Promise.all([
                    S.listarClientes(),
                    (async () => {
                        try { return await chrome.storage.local.get(S.FICHA_PREFS_KEY); } catch (e) { return {}; }
                    })()
                ]).then(([lista, data]) => {
                    if (fechado) return;
                    clientes = lista;
                    const p = data && data[S.FICHA_PREFS_KEY];
                    if (p && Array.isArray(p.campos)) prefs = { campos: p.campos, formato: p.formato === 'valor' ? 'valor' : 'rotulo' };
                    const dig = digitosCNPJ(cnpjInicial);
                    if (dig.length === 14) {
                        const salvo = clientes.find(c => c.cnpj === dig);
                        if (salvo) abrirFicha(salvo);
                        else consultar(dig, () => renderBusca(S.formatarCNPJ(dig), T('fc_nao_encontrado', 'CNPJ não encontrado. Confira os números e tente de novo.')));
                    } else {
                        renderBusca('');
                    }
                });
            });
        }

        _showTextInputDialog(label, placeholder = '') {
            return new Promise((resolve) => {
                const isCNPJ = placeholder.includes('/');
                const isCEP = placeholder.includes('-') && !isCNPJ;
                const icon = isCNPJ ? '🏢' : isCEP ? '📮' : '🔍';

                const overlay = document.createElement('div');
                overlay.style.cssText = `
                            position:fixed;inset:0;z-index:2147483647;
                            display:flex;align-items:center;justify-content:center;
                            background:rgba(0,0,0,0.6);backdrop-filter:blur(6px);
                            font-family:'Segoe UI',sans-serif;
                        `;
                overlay.innerHTML = `
                        <div style="background:oklch(22% 0.02 260/0.97);border:1px solid rgba(255,255,255,0.15);
                                    border-radius:16px;padding:24px;min-width:320px;max-width:400px;
                                    box-shadow:0 24px 64px rgba(0,0,0,0.6);
                                    color:#f0f0f0;display:flex;flex-direction:column;gap:14px;">
                            <p style="margin:0;font-size:1rem;font-weight:600;color:#a78bfa;">${icon} ${label}</p>
                            <input id="_soc_input" type="text" placeholder="${placeholder}"
                                style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.2);
                                       border-radius:8px;padding:10px 12px;color:#f0f0f0;font-size:1rem;
                                       outline:none;width:100%;box-sizing:border-box;letter-spacing:1px;">
                            <div id="_soc_status" style="display:none;font-size:0.82rem;color:#a78bfa;
                                 text-align:center;padding:6px;background:rgba(167,139,250,0.08);
                                 border-radius:8px;border:1px solid rgba(167,139,250,0.2);">
                                ⏳ Pesquisando dados...
                            </div>
                            <div style="display:flex;gap:8px;justify-content:flex-end;">
                                <button id="_soc_cancel"
                                    style="background:none;border:1px solid rgba(255,255,255,0.2);border-radius:8px;
                                           color:#aaa;padding:8px 16px;cursor:pointer;font-size:0.85rem;">
                                    Cancelar
                                </button>
                                <button id="_soc_confirm"
                                    style="background:#a78bfa;border:none;border-radius:8px;
                                           color:#fff;padding:8px 18px;cursor:pointer;font-size:0.85rem;font-weight:600;
                                           display:flex;align-items:center;gap:6px;">
                                    ${icon} Buscar
                                </button>
                            </div>
                        </div>`;

                document.body.appendChild(overlay);
                const input = overlay.querySelector('#_soc_input');
                const status = overlay.querySelector('#_soc_status');
                const confirmBtn = overlay.querySelector('#_soc_confirm');
                const cancelBtn = overlay.querySelector('#_soc_cancel');
                input.focus();

                // Máscara automática CNPJ/CEP
                input.addEventListener('input', () => {
                    let v = input.value.replace(/\D/g, '');
                    if (isCNPJ && v.length <= 14) {
                        v = v.replace(/^(\d{2})(\d)/, '$1.$2')
                            .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
                            .replace(/\.(\d{3})(\d)/, '.$1/$2')
                            .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
                        input.value = v;
                    } else if (isCEP && v.length <= 8) {
                        v = v.replace(/^(\d{5})(\d)/, '$1-$2');
                        input.value = v;
                    }
                });

                const confirm = async () => {
                    const val = input.value.trim();
                    if (!val) { input.focus(); return; }
                    // Mostrar loading
                    confirmBtn.disabled = true;
                    cancelBtn.disabled = true;
                    confirmBtn.innerHTML = '⏳';
                    input.disabled = true;
                    status.style.display = 'block';
                    await new Promise(r => setTimeout(r, 80));
                    document.body.removeChild(overlay);
                    resolve(val);
                };

                const cancel = () => {
                    document.body.removeChild(overlay);
                    resolve(null);
                };

                confirmBtn.addEventListener('click', confirm);
                cancelBtn.addEventListener('click', cancel);
                overlay.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') confirm();
                    if (e.key === 'Escape') cancel();
                });
            });
        }


        // Helpers de dados do usuário
        async _getUserName() {
            try {
                const data = await chrome.storage.local.get(['userName']);
                return data.userName || '';
            } catch (e) { return ''; }
        }
        async _getUserCompany() {
            try {
                const data = await chrome.storage.local.get(['userCompany']);
                return data.userCompany || '';
            } catch (e) { return ''; }
        }
        async _getUserRole() {
            try {
                const data = await chrome.storage.local.get(['userRole']);
                return data.userRole || '';
            } catch (e) { return ''; }
        }
        async _getUserEmail() {
            try {
                const data = await chrome.storage.local.get(['userEmail']);
                return data.userEmail || '';
            } catch (e) { return ''; }
        }
        async _getUserPhone() {
            try {
                const data = await chrome.storage.local.get(['userPhone']);
                return data.userPhone || '';
            } catch (e) { return ''; }
        }

        // Função auxiliar para formatar datas e horas
        _formatDate(date, format) {
            const day = String(date.getDate()).padStart(2, '0');
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const year = date.getFullYear();
            const hours = String(date.getHours()).padStart(2, '0');
            const minutes = String(date.getMinutes()).padStart(2, '0');
            const seconds = String(date.getSeconds()).padStart(2, '0');

            let formatted = format;
            formatted = formatted.replace(/DD/g, day);
            formatted = formatted.replace(/MM/g, month);
            formatted = formatted.replace(/YYYY/g, year);
            formatted = formatted.replace(/HH/g, hours);
            formatted = formatted.replace(/mm/g, minutes);
            formatted = formatted.replace(/ss/g, seconds);

            return formatted;
        }

        // Processa variáveis repetíveis, randômicas e de formatação
        async _processAdvancedVariables(content) {
            // 0. datecalc — {{datecalc:input|+14|dias}} ou {{datecalc:DD/MM/YYYY|+14|dias}}
            if (content.includes('{{datecalc:')) {
                const datecalcMatches = [...content.matchAll(/{{datecalc:([^}]+)}}/g)];
                for (const match of datecalcMatches) {
                    const parts = match[1].split('|').map(s => s.trim());
                    const source = parts[0] || 'input';
                    const amountStr = parts[1] || '+0';
                    const unit = (parts[2] || 'dias').toLowerCase();
                    const sign = amountStr.startsWith('-') ? -1 : 1;
                    const amount = parseInt(amountStr.replace(/[^0-9]/g, ''), 10) * sign;

                    let baseDate;
                    if (source === 'input') {
                        const inputValue = await this._showDatePickerDialog('Informe a data base');
                        if (!inputValue) { content = content.replace(match[0], '[Data cancelada]'); continue; }
                        baseDate = this._parseDateBR(inputValue);
                        if (!baseDate) { content = content.replace(match[0], '[Data inválida]'); continue; }
                    } else {
                        baseDate = this._parseDateBR(source);
                        if (!baseDate) { content = content.replace(match[0], '[Data inválida]'); continue; }
                    }

                    const result = new Date(baseDate);
                    switch (unit) {
                        case 'dia': case 'dias': result.setDate(result.getDate() + amount); break;
                        case 'semana': case 'semanas': result.setDate(result.getDate() + amount * 7); break;
                        case 'mes': case 'mês': case 'meses': result.setMonth(result.getMonth() + amount); break;
                        case 'ano': case 'anos': result.setFullYear(result.getFullYear() + amount); break;
                        default: result.setDate(result.getDate() + amount);
                    }
                    const d = String(result.getDate()).padStart(2, '0');
                    const m = String(result.getMonth() + 1).padStart(2, '0');
                    const y = result.getFullYear();
                    content = content.replace(match[0], `${d}/${m}/${y}`);
                }
            }

            // 0.1 Cotação de moedas: {{cotacao:USD}}, {{cotacao:USD|venda}}, {{ptax:USD}}
            if (content.includes('{{cotacao:') || content.includes('{{ptax:')) {
                const matches = [...content.matchAll(/{{(cotacao|ptax):((?:[^{}]|{{[^{}]*}})*)}}/g)];
                for (const match of matches) {
                    const oficial = match[1] === 'ptax';
                    const arg = PromptoShared.splitVarArg(match[2]);
                    let moeda = arg.valor;
                    if (/^\{\{input:/i.test(moeda)) {
                        const label = moeda.match(/\{\{input:([^}]+)\}\}/i)?.[1] || 'Moeda';
                        moeda = await this._showTextInputDialog(label, 'USD');
                        if (!moeda) { content = content.replace(match[0], '[Moeda cancelada]'); continue; }
                    }
                    moeda = String(moeda).trim().toUpperCase();
                    const d = await PromptoShared.lookupCotacao(moeda, oficial);
                    const txt = PromptoShared.formatCotacao(d, arg.campo);
                    content = content.replace(match[0], txt || '[Cotação indisponível]');
                }
            }

            // 0.2 Clima: {{clima:São Paulo}}, {{clima:São Paulo|max}}
            if (content.includes('{{clima:')) {
                const matches = [...content.matchAll(/{{clima:((?:[^{}]|{{[^{}]*}})*)}}/g)];
                for (const match of matches) {
                    const arg = PromptoShared.splitVarArg(match[1]);
                    let cidade = arg.valor;
                    if (/^\{\{input:/i.test(cidade)) {
                        const label = cidade.match(/\{\{input:([^}]+)\}\}/i)?.[1] || 'Cidade';
                        cidade = await this._showTextInputDialog(label, 'São Paulo');
                        if (!cidade) { content = content.replace(match[0], '[Cidade cancelada]'); continue; }
                    }
                    const d = await PromptoShared.lookupClima(cidade);
                    const txt = PromptoShared.formatClima(d, arg.campo);
                    content = content.replace(match[0], txt || '[Clima indisponível]');
                }
            }

            // 1. Variáveis Randômicas: {{random:a|b|c}}
            if (content.includes('{{random:')) {
                content = content.replace(/{{random:([^}]+)}}/g, (match, options) => {
                    const choices = options.split('|');
                    const randomChoice = choices[Math.floor(Math.random() * choices.length)];
                    return randomChoice.trim();
                });
            }

            // 2. Variáveis de Formatação
            if (content.includes('{{upper:')) {
                content = content.replace(/{{upper:([^}]+)}}/g, (match, text) => text.toUpperCase());
            }
            if (content.includes('{{lower:')) {
                content = content.replace(/{{lower:([^}]+)}}/g, (match, text) => text.toLowerCase());
            }
            if (content.includes('{{title:')) {
                content = content.replace(/{{title:([^}]+)}}/g, (match, text) => {
                    return text.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
                });
            }
            if (content.includes('{{initials:')) {
                content = content.replace(/{{initials:([^}]+)}}/g, (match, text) => {
                    const words = text.split(' ').filter(w => w.length > 0);
                    return words.map(w => w.charAt(0).toUpperCase()).join('');
                });
            }

            // ✅ NOVO: Função contains() - verifica se contém texto
            if (content.includes('{{contains:')) {
                content = content.replace(/{{contains:([^,]+),([^}]+)}}/g, (match, text, substring) => {
                    return text.includes(substring.trim()) ? 'yes' : 'no';
                });
            }

            // ✅ NOVO: Função round() - arredonda números
            if (content.includes('{{round:')) {
                content = content.replace(/{{round:([^}]+)}}/g, (match, num) => {
                    const parsed = parseFloat(num);
                    return isNaN(parsed) ? num : Math.round(parsed).toString();
                });
            }

            // ✅ NOVO: Função random() - gera número entre 0 e 1
            if (content.includes('{{randomNum:')) {
                content = content.replace(/{{randomNum:([^}]+)}}/g, (match, max) => {
                    const maxNum = parseFloat(max) || 100;
                    return (Math.random() * maxNum).toFixed(2).replace(/\.00$/, '');
                });
            }

            // ✅ NOVO: Função calc() - cálculos matemáticos
            if (content.includes('{{calc:')) {
                content = content.replace(/{{calc:([^}]+)}}/g, (match, expression) => {
                    try {
                        // Substituir vírgulas por pontos para decimais
                        const sanitized = expression.replace(/,/g, '.');
                        // Avaliar apenas números e operadores seguros
                        if (/^[0-9+\-*/().\s]+$/.test(sanitized)) {
                            return Function('"use strict";return (' + sanitized + ')')().toString();
                        }
                    } catch (e) { }
                    return expression;
                });
            }

            // ✅ NOVO: replace - {{replace:texto|buscar|substituir}}
            if (content.includes('{{replace:')) {
                content = content.replace(/{{replace:([^|]+)\|([^|]+)\|([^}]+)}}/g, (match, text, search, replace) => {
                    return text.split(search).join(replace);
                });
            }

            // ✅ NOVO: substring - {{substring:texto|inicio|fim}}
            if (content.includes('{{substring:')) {
                content = content.replace(/{{substring:([^|]+)\|(\d+)\|(\d+)}}/g, (match, text, start, end) => {
                    return text.substring(parseInt(start), parseInt(end));
                });
            }

            // ✅ NOVO: first - {{first:texto|N}}
            if (content.includes('{{first:')) {
                content = content.replace(/{{first:([^|]+)\|(\d+)}}/g, (match, text, n) => {
                    return text.substring(0, parseInt(n));
                });
            }

            // ✅ NOVO: last - {{last:texto|N}}
            if (content.includes('{{last:')) {
                content = content.replace(/{{last:([^|]+)\|(\d+)}}/g, (match, text, n) => {
                    return text.substring(text.length - parseInt(n));
                });
            }

            // ✅ NOVO: randomNum - {{randomNum:min|max|decimals}}
            if (content.includes('{{randomNum:')) {
                content = content.replace(/{{randomNum:([^|]+)\|([^|]+)(?:\|(\d+))?}}/g, (match, min, max, decimals) => {
                    const minNum = parseFloat(min);
                    const maxNum = parseFloat(max);
                    const dec = parseInt(decimals || '0');
                    const random = Math.random() * (maxNum - minNum) + minNum;
                    return dec > 0 ? random.toFixed(dec) : Math.floor(random).toString();
                });
            }

            // ✅ NOVO: round/ceil/floor - {{round:numero|decimals}}
            if (content.includes('{{round:')) {
                content = content.replace(/{{round:([^}|]+)(?:\|(\d+))?}}/g, (match, num, decimals) => {
                    const n = parseFloat(num);
                    const dec = parseInt(decimals || '0');
                    return dec > 0 ? n.toFixed(dec) : Math.round(n).toString();
                });
            }
            if (content.includes('{{ceil:')) {
                content = content.replace(/{{ceil:([^}|]+)(?:\|(\d+))?}}/g, (match, num, decimals) => {
                    const n = parseFloat(num);
                    const dec = parseInt(decimals || '0');
                    if (dec > 0) {
                        const factor = Math.pow(10, dec);
                        return (Math.ceil(n * factor) / factor).toFixed(dec);
                    }
                    return Math.ceil(n).toString();
                });
            }
            if (content.includes('{{floor:')) {
                content = content.replace(/{{floor:([^}|]+)(?:\|(\d+))?}}/g, (match, num, decimals) => {
                    const n = parseFloat(num);
                    const dec = parseInt(decimals || '0');
                    if (dec > 0) {
                        const factor = Math.pow(10, dec);
                        return (Math.floor(n * factor) / factor).toFixed(dec);
                    }
                    return Math.floor(n).toString();
                });
            }

            // ✅ NOVO: shortid - {{shortid}}
            if (content.includes('{{shortid}}')) {
                const shortid = Math.random().toString(36).substring(2, 10).toUpperCase();
                content = content.replace(/{{shortid}}/g, shortid);
            }

            // ✅ NOVO: timestamp - {{timestamp}}
            if (content.includes('{{timestamp}}')) {
                const timestamp = Date.now().toString();
                content = content.replace(/{{timestamp}}/g, timestamp);
            }

            // ✅ NOVO: firstName - {{firstName}}
            if (content.includes('{{firstName}}')) {
                const userName = await this._getUserName();
                const firstName = userName ? userName.split(' ')[0] : 'Usuário';
                content = content.replace(/{{firstName}}/g, firstName);
            }

            // ✅ NOVO: userCompany - {{userCompany}}
            if (content.includes('{{userCompany}}')) {
                const company = await this._getUserCompany();
                content = content.replace(/{{userCompany}}/g, company || 'Empresa');
            }

            // ✅ NOVO: userRole - {{userRole}}
            if (content.includes('{{userRole}}')) {
                const role = await this._getUserRole();
                content = content.replace(/{{userRole}}/g, role || 'Cargo');
            }

            // ✅ NOVO: UUID - {{UUID}}
            if (content.includes('{{UUID}}')) {
                const uuid = (typeof crypto !== 'undefined' && crypto.randomUUID)
                    ? crypto.randomUUID()
                    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                        const r = Math.random() * 16 | 0;
                        const v = c === 'x' ? r : (r & 0x3 | 0x8);
                        return v.toString(16);
                    });
                content = content.replace(/{{UUID}}/g, uuid);
            }

            // ✅ NOVO: userName / userEmail / userPhone (Meus Dados)
            if (content.includes('{{userName}}')) {
                const name = await this._getUserName();
                content = content.replace(/{{userName}}/g, name || 'Usuário');
            }
            if (content.includes('{{userEmail}}')) {
                const email = await this._getUserEmail();
                content = content.replace(/{{userEmail}}/g, email || '');
            }
            if (content.includes('{{userPhone}}')) {
                const phone = await this._getUserPhone();
                content = content.replace(/{{userPhone}}/g, phone || '');
            }

            // ✅ NOVO: diaSemana - {{diaSemana}} (capitalização por contexto)
            if (content.includes('{{diaSemana}}')) {
                const days = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
                const dayName = days[new Date().getDay()];
                content = content.replace(/{{diaSemana}}/g, (match, offset) => {
                    const before = content.slice(0, offset);
                    return before.trim().length === 0 ? dayName : dayName.toLowerCase();
                });
            }

            // ✅ NOVO: mesExtenso - {{mesExtenso}} (capitalização por contexto)
            if (content.includes('{{mesExtenso}}')) {
                const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
                const monthName = months[new Date().getMonth()];
                content = content.replace(/{{mesExtenso}}/g, (match, offset) => {
                    const before = content.slice(0, offset);
                    return before.trim().length === 0 ? monthName : monthName.toLowerCase();
                });
            }

            // ✅ NOVO: contador - {{contador:nome}} (incrementa a cada uso, persistente)
            if (content.includes('{{contador:')) {
                const counterMatches = [...content.matchAll(/{{contador:([^}]+)}}/g)];
                for (const match of counterMatches) {
                    const counterName = match[1].trim();
                    const key = `prompto_counter_${counterName}`;
                    const stored = await chrome.storage.local.get(key);
                    const next = (parseInt(stored[key], 10) || 0) + 1;
                    await chrome.storage.local.set({ [key]: next });
                    content = content.replace(match[0], String(next));
                }
            }

            // ✅ NOVO: capitalize - {{capitalize:texto}}
            if (content.includes('{{capitalize:')) {
                content = content.replace(/{{capitalize:([^}]+)}}/g, (match, text) => {
                    return text.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
                });
            }

            // ✅ NOVO: trim - {{trim:texto}}
            if (content.includes('{{trim:')) {
                content = content.replace(/{{trim:([^}]+)}}/g, (match, text) => text.trim());
            }

            // ✅ NOVO: se - {{se:cond|valor_verdadeiro|valor_falso}}
            // Suporta: yes/no/true/false/1/0, ==, !=, >=, <=, >, <, truthy e variáveis aninhadas {{input:...}} / {{calc:...}}
            if (content.includes('{{se:')) {
                let seMatch;
                while ((seMatch = content.match(/{{se:([^|]+)\|([^|]*)\|([^}]*)}}/))) {
                    let cond = seMatch[1].trim();

                    // Resolver variáveis aninhadas dentro da condição
                    const innerVars = cond.match(/{{[^}]+}}/g) || [];
                    for (const iv of innerVars) {
                        if (iv.startsWith('{{input:')) {
                            const label = iv.slice(8, -2);
                            const vals = await this.promptForVariables([`input:${label}`]);
                            cond = cond.replace(iv, (vals && vals[`input:${label}`]) || '');
                        } else if (iv.startsWith('{{calc:')) {
                            const expr = iv.slice(7, -2).replace(/,/g, '.');
                            let calcResult = expr;
                            try {
                                if (/^[0-9+\-*/().\s]+$/.test(expr)) {
                                    calcResult = Function('"use strict";return (' + expr + ')')().toString();
                                }
                            } catch (e) { }
                            cond = cond.replace(iv, calcResult);
                        }
                    }

                    let result = false;
                    if (cond === 'yes' || cond === 'true' || cond === '1') {
                        result = true;
                    } else if (cond === 'no' || cond === 'false' || cond === '0') {
                        result = false;
                    } else if (cond.includes('>=')) {
                        const [a, b] = cond.split('>=').map(s => s.trim());
                        result = parseFloat(a) >= parseFloat(b);
                    } else if (cond.includes('<=')) {
                        const [a, b] = cond.split('<=').map(s => s.trim());
                        result = parseFloat(a) <= parseFloat(b);
                    } else if (cond.includes('==')) {
                        const [a, b] = cond.split('==').map(s => s.trim());
                        result = a === b;
                    } else if (cond.includes('!=')) {
                        const [a, b] = cond.split('!=').map(s => s.trim());
                        result = a !== b;
                    } else if (cond.includes('>')) {
                        const [a, b] = cond.split('>').map(s => s.trim());
                        result = parseFloat(a) > parseFloat(b);
                    } else if (cond.includes('<')) {
                        const [a, b] = cond.split('<').map(s => s.trim());
                        result = parseFloat(a) < parseFloat(b);
                    } else {
                        result = !!cond && cond !== 'no';
                    }

                    content = content.replace(seMatch[0], result ? seMatch[2] : seMatch[3]);
                }
            }

            // ✅ NOVO: Condicionais {if:condition}...{else}...{endif}
            if (content.includes('{{if:')) {
                content = content.replace(/{{if:([^}]+)}}([\s\S]*?){{else}}([\s\S]*?){{endif}}/g, (match, condition, trueBlock, falseBlock) => {
                    const cond = condition.trim();
                    let result = false;

                    // Verificar diferentes tipos de condição
                    if (cond === 'yes' || cond === 'true' || cond === '1') {
                        result = true;
                    } else if (cond === 'no' || cond === 'false' || cond === '0') {
                        result = false;
                    } else if (cond.startsWith('contains:')) {
                        // {{if:contains:text,substring}}
                        const [, text, substr] = cond.match(/contains:\s*([^,]+),?\s*(.*)/) || [];
                        result = text?.includes(substr?.trim());
                    } else if (cond.startsWith('==')) {
                        // Comparação de igualdade
                        const parts = cond.split('==').map(s => s.trim());
                        result = parts[0] === parts[1];
                    } else if (cond.startsWith('!=')) {
                        // Comparação de diferença
                        const parts = cond.split('!=').map(s => s.trim());
                        result = parts[0] !== parts[1];
                    } else {
                        // Condição truthy/falsy (não vazio)
                        result = cond && cond !== '' && cond !== 'no';
                    }

                    return result ? trueBlock : falseBlock;
                });
            }

            // ✅ NOVO: Versão simples sem else - {if:condition}...{endif}
            content = content.replace(/{{if:([^}]+)}}([\s\S]*?)(?={{endif}}|$)/g, (match, condition, trueBlock) => {
                // Remove {{endif}} if present
                trueBlock = trueBlock.replace(/{{endif}}$/, '');

                const cond = condition.trim();
                let result = false;

                if (cond === 'yes' || cond === 'true' || cond === '1') {
                    result = true;
                } else if (cond === 'no' || cond === 'false' || cond === '0') {
                    result = false;
                } else if (cond.startsWith('contains:')) {
                    const [, text, substr] = cond.match(/contains:\s*([^,]+),?\s*(.*)/) || [];
                    result = text?.includes(substr?.trim());
                } else if (cond.startsWith('==')) {
                    const parts = cond.split('==').map(s => s.trim());
                    result = parts[0] === parts[1];
                } else if (cond.startsWith('!=')) {
                    const parts = cond.split('!=').map(s => s.trim());
                    result = parts[0] !== parts[1];
                } else {
                    result = cond && cond !== '' && cond !== 'no';
                }

                return result ? trueBlock : '';
            });

            // 2.9 Documentos e prazos (extenso, data de ata, dias úteis, feriados).
            // Precisa rodar ANTES das repetíveis, que capturariam {{nome:valor}}.
            content = await PromptoShared.processarVariaveisDocumentos(content, {
                pedirTexto: (label, placeholder) => this._showTextInputDialog(label, placeholder),
                pedirData: (label) => this.showCalendarModal(label),
                escapar: (s) => this.escapeHtml(s)
            });

            // 3. Variáveis Repetíveis: {{data:valor}} e {{=data}}
            // CORREÇÃO: Cada ocorrência de {{nome:valor}} deve ser única e pedir input separado
            // Usamos o match completo (incluindo o valor) como chave única
            const repeatVars = {};
            let varCounter = 0;

            content = content.replace(/{{([a-zA-Z0-9_]+):([^}]+)}}/g, (match, varName, defaultValue) => {
                // Ignorar variáveis sociais — já foram processadas antes
                if (varName === 'cnpj' || varName.startsWith('cnpj.') || varName === 'cep' || varName.startsWith('cep.')) {
                    return match;
                }
                // Criar uma chave única para cada ocorrência
                const uniqueKey = `${varName}:${defaultValue}`;
                const uniqueId = `__var_${varCounter++}__`;

                // Armazenar com a chave única
                repeatVars[uniqueId] = {
                    varName,
                    defaultValue,
                    uniqueKey,
                    value: null
                };

                return `{{=${uniqueId}}}`;
            });

            // Se houver variáveis repetíveis, pedir input usando o modal personalizado
            const repeatVarIds = Object.keys(repeatVars);
            if (repeatVarIds.length > 0) {
                // Converter para o formato esperado pelo promptForVariables
                const repeatVarsArray = repeatVarIds.map(id => {
                    const rv = repeatVars[id];
                    // Preserva o formato original: {{nome:valor}}
                    return `${rv.varName}:${rv.defaultValue}`;
                });

                // Usar o modal personalizado em vez do prompt() nativo
                const variableValues = await this.promptForVariables(repeatVarsArray);

                if (variableValues) {
                    for (const id of repeatVarIds) {
                        const rv = repeatVars[id];
                        const key = `${rv.varName}:${rv.defaultValue}`;
                        if (variableValues[key]) {
                            rv.value = variableValues[key];
                        } else {
                            rv.value = rv.defaultValue;
                        }
                    }
                } else {
                    // Usar valores padrão se cancelado
                    for (const id of repeatVarIds) {
                        repeatVars[id].value = repeatVars[id].defaultValue;
                    }
                }

                // Substituir {{=uniqueId}} pelos valores
                for (const id of repeatVarIds) {
                    if (repeatVars[id].value) {
                        content = content.replace(new RegExp(`{{=${id}}}`, 'g'), repeatVars[id].value);
                        // Armazena para reuso via {{=nome}}
                        this._reuseValues = this._reuseValues || {};
                        this._reuseValues[repeatVars[id].varName] = repeatVars[id].value;
                    }
                }
            }

            // ✅ Reuso de valores: {{=nome}} repete o valor definido anteriormente (ex: {{data:01/01/2026}})
            content = content.replace(/{{=([a-zA-Z0-9_]+)}}/g, (match, name) => (this._reuseValues && this._reuseValues[name]) || '');

            // ✅ VARIÁVEIS SOCIAIS: já processadas em _processSocialVariables antes deste método

            return content;
        }

        // ========================================
        // 📅 CALENDÁRIO INTERATIVO (Google Style)
        // ========================================
        async _processCalendarVariables(content) {
            while (content.includes('{{calendario:')) {
                const match = content.match(/\{\{calendario:([^}]+)\}\}/);
                if (!match) break;

                const fullMatch = match[0];
                const label = match[1];

                const dateValue = await this.showCalendarModal(label);

                if (dateValue === null) return null; // Cancelado

                content = content.replace(fullMatch, dateValue);
            }
            return content;
        }

        async showCalendarModal(label) {
            return new Promise((resolve) => {
                this.ensureShadowRoot();
                const existing = this.shadowRoot.getElementById('prompto-calendar-overlay');
                if (existing) existing.remove();

                const overlay = document.createElement('div');
                overlay.className = 'calendar-overlay';
                overlay.id = 'prompto-calendar-overlay';

                let viewDate = new Date();
                let selectedDate = new Date();

                const monthNames = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
                const weekDays = ["D", "S", "T", "Q", "Q", "S", "S"];

                const render = () => {
                    const year = viewDate.getFullYear();
                    const month = viewDate.getMonth();
                    const firstDay = new Date(year, month, 1);
                    const lastDay = new Date(year, month + 1, 0);
                    const daysInMonth = lastDay.getDate();
                    const startingDay = firstDay.getDay();

                    let html = `
                        <div class="calendar-card">
                            <div class="calendar-header">
                                <span class="calendar-title">${label} — ${monthNames[month]} de ${year}</span>
                                <div class="calendar-nav">
                                    <button class="calendar-btn" id="cal-prev">‹</button>
                                    <button class="calendar-btn" id="cal-next">›</button>
                                </div>
                            </div>
                            <div class="calendar-grid-header">
                                ${weekDays.map(d => `<div class="calendar-weekday">${d}</div>`).join('')}
                            </div>
                            <div class="calendar-grid">
                    `;

                    for (let i = 0; i < startingDay; i++) html += `<div class="calendar-day empty"></div>`;

                    const today = new Date();
                    for (let day = 1; day <= daysInMonth; day++) {
                        const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
                        const isSelected = day === selectedDate.getDate() && month === selectedDate.getMonth() && year === selectedDate.getFullYear();
                        let classes = 'calendar-day';
                        if (isToday) classes += ' today';
                        if (isSelected) classes += ' selected';

                        html += `<div class="${classes}" data-day="${day}">${day}</div>`;
                    }

                    html += `</div>
                            <div class="calendar-footer">
                                <button class="calendar-action" id="cal-today">Hoje</button>
                            </div>
                        </div>`;

                    overlay.innerHTML = html;
                };

                const bindEvents = () => {
                    overlay.querySelector('.calendar-card').onclick = e => e.stopPropagation();

                    const update = () => { render(); bindEvents(); };

                    overlay.querySelector('#cal-prev').onclick = () => {
                        viewDate.setMonth(viewDate.getMonth() - 1);
                        update();
                    };
                    overlay.querySelector('#cal-next').onclick = () => {
                        viewDate.setMonth(viewDate.getMonth() + 1);
                        update();
                    };
                    overlay.querySelector('#cal-today').onclick = () => {
                        viewDate = new Date();
                        selectedDate = new Date();
                        update();
                    };

                    overlay.querySelectorAll('.calendar-day:not(.empty)').forEach(el => {
                        el.onclick = () => {
                            const day = parseInt(el.dataset.day);
                            const d = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);
                            const fmt = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
                            overlay.remove();
                            resolve(fmt);
                        };
                    });
                };

                render();
                this.shadowRoot.appendChild(overlay);
                bindEvents();

                overlay.onclick = () => { overlay.remove(); resolve(null); };
            });
        }

        // ========================================
        // 📝 FORMULÁRIOS INTERATIVOS (Inspirado no Text Blaze)
        // ========================================
        async _processFormVariables(content) {
            // Extrai todos os campos de formulário
            const formFields = [];
            const fieldRegex = /{{form:(input|select|checkbox|textarea|date|month)\|([^}]+)}}/g;
            let match;

            while ((match = fieldRegex.exec(content)) !== null) {
                const [, type, params] = match;
                const parts = params.split('|').map(p => p.trim());

                formFields.push({
                    type,
                    name: parts[0] || `field_${formFields.length}`,
                    label: parts[1] || parts[0] || 'Campo',
                    options: type === 'select' ? (parts[2] || '').split(',').map(o => o.trim()) : null,
                    placeholder: parts[2] || '',
                    fullMatch: match[0]
                });
            }

            if (formFields.length === 0) return content;

            // Mostra o modal do formulário
            const formValues = await this.showFormModal(formFields);

            if (formValues === null) return null; // Usuário cancelou

            // Substitui os campos pelos valores
            let result = content;
            formFields.forEach(field => {
                const value = this.escapeHtml(formValues[field.name] || '');
                result = result.replace(field.fullMatch, () => value);
            });

            return result;
        }

        async showFormModal(fields) {
            return new Promise((resolve) => {
                // Cria o modal
                const modal = document.createElement('div');
                modal.id = 'prompto-form-modal';
                modal.style.cssText = `
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.7);
                    backdrop-filter: blur(8px);
                    z-index: 2147483647;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-family: 'Segoe UI', system-ui, sans-serif;
                `;

                // Gera os campos do formulário
                const fieldsHTML = fields.map(field => {
                    const fieldId = `form-field-${field.name}`;

                    switch (field.type) {
                        case 'input':
                            return `
                                <div style="margin-bottom: 16px;">
                                    <label style="display: block; font-size: 13px; color: var(--text, #ccc); margin-bottom: 6px; font-weight: 500;">
                                        ${field.label}
                                    </label>
                                    <input type="text" id="${fieldId}"
                                        placeholder="${field.placeholder}"
                                        style="width: 100%; padding: 10px 12px; border: 1px solid var(--border, #444);
                                               border-radius: 8px; background: var(--input-bg, #1a1a2e);
                                               color: var(--text, #fff); font-size: 14px; box-sizing: border-box;">
                                </div>
                            `;
                        case 'textarea':
                            return `
                                <div style="margin-bottom: 16px;">
                                    <label style="display: block; font-size: 13px; color: var(--text, #ccc); margin-bottom: 6px; font-weight: 500;">
                                        ${field.label}
                                    </label>
                                    <textarea id="${fieldId}" placeholder="${field.placeholder}" rows="3"
                                        style="width: 100%; padding: 10px 12px; border: 1px solid var(--border, #444);
                                               border-radius: 8px; background: var(--input-bg, #1a1a2e);
                                               color: var(--text, #fff); font-size: 14px; box-sizing: border-box; resize: vertical;"></textarea>
                                </div>
                            `;
                        case 'select':
                            const options = field.options.map(opt =>
                                `<option value="${opt}">${opt}</option>`
                            ).join('');
                            return `
                                <div style="margin-bottom: 16px;">
                                    <label style="display: block; font-size: 13px; color: var(--text, #ccc); margin-bottom: 6px; font-weight: 500;">
                                        ${field.label}
                                    </label>
                                    <select id="${fieldId}"
                                        style="width: 100%; padding: 10px 12px; border: 1px solid var(--border, #444);
                                               border-radius: 8px; background: var(--input-bg, #1a1a2e);
                                               color: var(--text, #fff); font-size: 14px; box-sizing: border-box; cursor: pointer;">
                                        ${options}
                                    </select>
                                </div>
                            `;
                        case 'checkbox':
                            return `
                                <div style="margin-bottom: 16px; display: flex; align-items: center; gap: 10px;">
                                    <input type="checkbox" id="${fieldId}"
                                        style="width: 18px; height: 18px; cursor: pointer;">
                                    <label for="${fieldId}" style="font-size: 14px; color: var(--text, #ccc); cursor: pointer;">
                                        ${field.label}
                                    </label>
                                </div>
                            `;
                        case 'date':
                            return `
                                <div style="margin-bottom: 16px;">
                                    <label style="display: block; font-size: 13px; color: var(--text, #ccc); margin-bottom: 6px; font-weight: 500;">
                                        ${field.label}
                                    </label>
                                    <input type="date" id="${fieldId}"
                                        style="width: 100%; padding: 10px 12px; border: 1px solid var(--border, #444);
                                               border-radius: 8px; background: var(--input-bg, #1a1a2e);
                                               color: var(--text, #fff); font-size: 14px; box-sizing: border-box;">
                                </div>
                            `;
                        case 'month':
                            return `
                                <div style="margin-bottom: 16px;">
                                    <label style="display: block; font-size: 13px; color: var(--text, #ccc); margin-bottom: 6px; font-weight: 500;">
                                        ${field.label}
                                    </label>
                                    <input type="month" id="${fieldId}"
                                        style="width: 100%; padding: 10px 12px; border: 1px solid var(--border, #444);
                                               border-radius: 8px; background: var(--input-bg, #1a1a2e);
                                               color: var(--text, #fff); font-size: 14px; box-sizing: border-box;">
                                </div>
                            `;
                        default:
                            return '';
                    }
                }).join('');

                modal.innerHTML = `
                    <div style="background: var(--surface, #16213e); border: 1px solid var(--border, #0f3460);
                                border-radius: 16px; padding: 24px; width: 90%; max-width: 400px;
                                box-shadow: 0 20px 60px rgba(0,0,0,0.5); animation: slideUp 0.3s ease;">
                        <h3 style="margin: 0 0 20px 0; font-size: 18px; color: var(--text, #fff); font-weight: 600;">
                            📝 Preencha os campos
                        </h3>
                        <form id="prompto-form">
                            ${fieldsHTML}
                            <div style="display: flex; gap: 12px; margin-top: 24px;">
                                <button type="button" id="form-cancel"
                                    style="flex: 1; padding: 12px; border: 1px solid var(--border, #444);
                                           border-radius: 8px; background: transparent; color: var(--text, #ccc);
                                           cursor: pointer; font-size: 14px; font-weight: 500; transition: 0.2s; transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;">
                                    Cancelar
                                </button>
                                <button type="submit"
                                    style="flex: 1; padding: 12px; border: none; border-radius: 8px;
                                           background: var(--primary, #e94560); color: white; cursor: pointer;
                                           font-size: 14px; font-weight: 600; transition: 0.2s; transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;">
                                    Inserir
                                </button>
                            </div>
                        </form>
                    </div>
                `;

                // Adiciona animação
                const style = document.createElement('style');
                style.textContent = `
                    @keyframes slideUp {
                        from { opacity: 0; transform: translateY(20px); }
                        to { opacity: 1; transform: translateY(0); }
                    }
                    #prompto-form-modal button:hover {
                        transform: translateY(-2px);
                        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                    }
                    #prompto-form-modal input:focus,
                    #prompto-form-modal select:focus,
                    #prompto-form-modal textarea:focus {
                        outline: none;
                        border-color: var(--primary, #e94560) !important;
                        box-shadow: 0 0 0 3px var(--primary-glow, rgba(233, 69, 96, 0.2));
                    }
                `;
                modal.appendChild(style);

                document.body.appendChild(modal);

                // Event listeners
                const form = modal.querySelector('#prompto-form');
                const cancelBtn = modal.querySelector('#form-cancel');

                // Foca no primeiro campo
                setTimeout(() => {
                    const firstInput = modal.querySelector('input, select, textarea');
                    if (firstInput) firstInput.focus();
                }, 100);

                // Fecha ao clicar fora
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) {
                        modal.remove();
                        resolve(null);
                    }
                });

                // Cancelar
                cancelBtn.addEventListener('click', () => {
                    modal.remove();
                    resolve(null);
                });

                // Submit
                form.addEventListener('submit', (e) => {
                    e.preventDefault();

                    const values = {};
                    fields.forEach(field => {
                        const element = document.getElementById(`form-field-${field.name}`);
                        if (field.type === 'checkbox') {
                            values[field.name] = element.checked ? 'Sim' : 'Não';
                        } else if (field.type === 'month' && element.value) {
                            // Converte YYYY-MM para MM/YYYY
                            const [y, m] = element.value.split('-');
                            values[field.name] = `${m}/${y}`;
                        } else {
                            values[field.name] = element.value;
                        }
                    });

                    modal.remove();
                    resolve(values);
                });

                // Tecla ESC para cancelar
                const escHandler = (e) => {
                    if (e.key === 'Escape') {
                        modal.remove();
                        resolve(null);
                        document.removeEventListener('keydown', escHandler);
                    }
                };
                document.addEventListener('keydown', escHandler);
            });
        }

        async getGmailRecipientName(activeElement = null) {
            try {

                await new Promise(resolve => setTimeout(resolve, 200));

                // Define o contexto de busca: tenta isolar a janela de composição atual ou a mensagem aberta
                let context = document;
                if (activeElement) {
                    const container = activeElement.closest('div.M9, div[role="dialog"], div.nH, div.aoI');
                    if (container) context = container;
                }

                // Seletores universais para Gmail (Chips e Inputs)
                const recipientSelectors = [
                    // Chips de contato (Prioridade alta)
                    'div[role="listbox"] div[role="option"]', // Chips padrão
                    'div.vR span[email]', // Chips de visualização
                    'div.vR span[data-hovercard-id]', // Alternativa chips
                    'span.vN.v7.hp', // Chips modo leitura

                    // Seletores ARIA (Acessibilidade)
                    'div[aria-label*="Para"] span[email]',
                    'div[aria-label*="To"] span[email]',

                    // Fallbacks
                    'span.gD[email]', // Cabeçalho de emails recebidos
                    'div.aoD span[email]'
                ];

                console.log('[Prompto] Buscando destinatários (Modo Multi-Recipient)...');

                let foundNames = new Set();
                let foundAnySelector = false;

                for (const selector of recipientSelectors) {
                    const elements = context.querySelectorAll(selector);

                    if (elements && elements.length > 0) {
                        foundAnySelector = true;

                        elements.forEach(element => {
                            let nameRaw = '';
                            let emailRaw = '';

                            // Extração segura de dados do elemento
                            if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                                // Ignora inputs de texto livre para evitar pegar lixo enquanto digita
                                // Foca apenas nos chips já confirmados
                            } else {
                                emailRaw = element.getAttribute('email') || element.getAttribute('data-hovercard-id') || '';

                                // Extrai apenas o texto direto do elemento (ignora elementos filhos como font/style)
                                if (element.childNodes.length > 0 && element.childNodes[0].nodeType === Node.TEXT_NODE) {
                                    nameRaw = element.childNodes[0].textContent.trim();
                                } else {
                                    nameRaw = element.textContent ? element.textContent.trim() : '';
                                }



                                // LIMPEZA AGRESSIVA: Remove artefatos de fonte/CSS que o Gmail injeta
                                // Ex: "João e Verdana", "Maria style", etc.
                                const fontNames = ['Verdana', 'Arial', 'Helvetica', 'Times', 'sans-serif', 'serif', 'monospace', 'Roboto', 'Open Sans', 'Google Sans'];
                                for (const font of fontNames) {
                                    const fontRegex = new RegExp(`\\s+(e|font|style|family)?\\s*${font}.*$`, 'i');
                                    nameRaw = nameRaw.replace(fontRegex, '');
                                }
                                nameRaw = nameRaw.trim();


                            }

                            let firstName = '';

                            // Estratégia 1: Nome de exibição limpo (sem @)
                            if (nameRaw && nameRaw !== emailRaw && !nameRaw.includes('@')) {
                                firstName = nameRaw.split(' ')[0]; // Pega primeiro nome
                            }
                            // Estratégia 2: Extrair do email
                            else if (emailRaw) {
                                // Limpa <email@site.com>
                                const angleMatch = emailRaw.match(/<([^>]+)>/);
                                if (angleMatch) emailRaw = angleMatch[1];

                                const localPart = emailRaw.split('@')[0];
                                // Remove números e pontuação para limpar (ex: joao.silva123 -> Joao)
                                const cleanParts = localPart.replace(/[0-9]/g, '').replace(/[._-]/g, ' ').split(' ').filter(Boolean);
                                if (cleanParts.length > 0) {
                                    firstName = cleanParts[0];
                                }
                            }

                            if (firstName) {
                                // Higienização final (Remove vírgulas soltas)
                                firstName = firstName.replace(/[,;]/g, '');
                                // Capitalizar
                                firstName = firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();

                                // Ignora nomes genéricos comuns em botões do Gmail
                                const ignoreList = ['Eu', 'Me', 'Mim', 'Para', 'Cc', 'Cco'];
                                // Ignora nomes de fontes CSS que o Gmail injeta como elementos separados
                                const fontNamesList = ['Verdana', 'Arial', 'Helvetica', 'Times', 'Sans', 'Serif', 'Monospace', 'Roboto'];

                                if (!ignoreList.includes(firstName) &&
                                    !fontNamesList.includes(firstName) &&
                                    firstName.length > 1) {

                                    foundNames.add(firstName);
                                }
                            }
                        });
                    }

                    // Se este seletor retornou resultados válidos, paramos nele para evitar duplicatas de outros seletores
                    if (foundNames.size > 0) break;
                }

                // Fallback para Input Text se nenhum chip foi achado (ex: usuario digitou email mas nao deu enter)
                if (foundNames.size === 0) {
                    const input = context.querySelector('input[name="to"], input[name="to"]'); // Simplificado
                    if (input && input.value && input.value.includes('@')) {
                        const val = input.value.split('@')[0];
                        foundNames.add(val.charAt(0).toUpperCase() + val.slice(1).toLowerCase());
                    }
                }

                if (foundNames.size === 0) {
                    return null;
                }

                const namesArray = Array.from(foundNames);
                console.log('[Prompto] Destinatários identificados:', namesArray);

                // Formatar lista: "João", "João e Maria", "João, Maria e José"
                if (namesArray.length === 1) return namesArray[0];

                const last = namesArray.pop();
                return namesArray.join(', ') + ' e ' + last;

            } catch (error) {
                console.error('[Prompto] ❌ Erro na detecção de destinatários:', error);
                return null;
            }
        }

        async callGeminiAPI(prompt) {
            // 1) IA on-device do Chrome: grátis. Devolve null quando não está
            //    disponível, e aí seguimos para a nuvem sem incomodar o usuário.
            const localText = await PromptoShared.localAIPrompt(prompt);
            if (localText) return localText;

            // 2) Nuvem — caminho original, inalterado.
            if (!this.geminiApiKey) {
                throw new Error('API Key não configurada');
            }

            const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.geminiModel}:generateContent`;

            const response = await fetch(url, {
                method: 'POST',
                // Chave no header (não na URL): não vaza em logs, histórico nem Referer
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': this.geminiApiKey
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }]
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error?.message || 'Erro na API');
            }

            const data = await response.json();

            if (data.candidates && data.candidates.length > 0 && data.candidates[0].content && data.candidates[0].content.parts.length > 0) {
                return data.candidates[0].content.parts[0].text;
            } else {
                throw new Error('Resposta vazia da IA');
            }
        }

        // Gerenciamento de Shadow DOM e UI Moderna
        ensureShadowRoot() {
            if (this.shadowRoot) return;
            const container = document.createElement('div');
            container.id = 'prompto-shadow-host';
            document.body.appendChild(container);
            // O host não deve interferir no layout da página (mesmo tratamento
            // que showPicker aplica antes de posicionar o picker).
            container.style.position = 'absolute';
            container.style.top = '0';
            container.style.left = '0';
            container.style.width = '0';
            container.style.height = '0';
            container.style.zIndex = '2147483647';
            this.shadowRoot = container.attachShadow({ mode: 'open' });

            // Fontes self-hosted: o Shadow DOM não herda o CSS do documento, então
            // a @font-face precisa ser injetada aqui dentro. É o substituto local
            // do @import do Google Fonts (que era recurso remoto).
            try {
                const fontLink = document.createElement('link');
                fontLink.rel = 'stylesheet';
                fontLink.href = chrome.runtime.getURL('vendor/fonts.css');
                this.shadowRoot.appendChild(fontLink);
            } catch (e) { /* sem extensão disponível: cai no fallback do sistema */ }

            const style = document.createElement('style');
            style.textContent = `
                /* Fontes self-hosted (vendor/) — sem CDN. Um @import para o
                   Google Fonts aqui é recurso remoto: quebra o modo offline e é
                   motivo de rejeição na Chrome Web Store. */

                :host {
                    --primary: #00E6CC;
                    --primary-hover: #00C4AD;
                    --bg: #121216;
                    --surface: rgba(22, 22, 28, 0.85);
                    --text: #F7FAFC;
                    --text-muted: #94A3B8;
                    --border: rgba(255,255,255,0.1);
                    --glass: blur(16px) saturate(180%);
                    --shadow-lg: 0 20px 50px -12px rgba(0,0,0,0.5);
                    --font-main: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
                    --font-display: 'Outfit', sans-serif;
                    all: initial;
                }

                * { box-sizing: border-box; font-family: var(--font-main); }

                /* === GLASSMORPHISM CARD === */
                .glass {
                    background: var(--surface);
                    backdrop-filter: var(--glass);
                    border: 1px solid var(--border);
                    box-shadow: var(--shadow-lg);
                    border-radius: 16px;
                    color: var(--text);
                }

                /* === PICKER (AUTOCOMPLETE) === */
                #prompto-picker {
                    position: fixed;
                    z-index: 2147483647;
                    width: 320px;
                    max-height: 400px;
                    overflow-y: auto;
                    padding: 8px;
                    display: none;
                    /* Sem animação: o picker abre a cada gatilho digitado. */
                }

                @keyframes slideUpFade {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                #prompto-picker::-webkit-scrollbar { width: 4px; }
                #prompto-picker::-webkit-scrollbar-track { background: transparent; }
                #prompto-picker::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }

                .picker-header {
                    padding: 8px 12px;
                    font-family: var(--font-display);
                    font-size: 10px;
                    color: var(--text-muted);
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 1.2px;
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }

                .picker-item {
                    padding: 10px 12px;
                    border-radius: 8px;
                    cursor: pointer;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                    transition: background-color 80ms ease, border-color 80ms ease;
                    border: 1px solid transparent;
                    margin-bottom: 2px;
                }

                .picker-item:hover {
                    background: rgba(255,255,255,0.03);
                }

                .picker-item.selected {
                    background: rgba(0, 230, 204, 0.1);
                    border-color: rgba(0, 230, 204, 0.3);
                }

                .picker-item .trigger {
                    font-weight: 600;
                    font-size: 14px;
                    color: var(--primary);
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }

                .picker-item.selected .trigger {
                    text-shadow: 0 0 10px rgba(0, 230, 204, 0.4);
                }

                .picker-item .preview {
                    font-size: 12px;
                    color: var(--text-muted);
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }

                /* === MODAL OVERLAY & CARD === */
                #prompto-modal-overlay {
                    position: fixed; inset: 0;
                    background: rgba(5, 5, 10, 0.6);
                    z-index: 1000001;
                    display: flex; align-items: center; justify-content: center;
                    backdrop-filter: blur(4px);
                    animation: fadeIn 0.2s ease-out;
                }

                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
                @keyframes scaleIn { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }

                .modal {
                    width: 100%; max-width: 420px; padding: 28px;
                    animation: scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
                    background: linear-gradient(145deg, rgba(26, 26, 35, 0.9), rgba(18, 18, 22, 0.95));
                }

                .modal-header {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 24px;
                }

                .modal-icon {
                    width: 36px; height: 36px;
                    border-radius: 10px;
                    background: rgba(0, 230, 204, 0.1);
                    color: var(--primary);
                    display: flex; align-items: center; justify-content: center;
                    font-size: 18px;
                }

                .modal-title {
                    font-family: var(--font-display);
                    font-size: 18px;
                    font-weight: 700;
                    color: var(--text);
                }

                .modal-subtitle {
                    font-size: 12px;
                    color: var(--text-muted);
                    margin-top: 2px;
                }

                .input-group { margin-bottom: 18px; }

                label {
                    display: block;
                    font-size: 11px;
                    font-weight: 600;
                    color: var(--text-muted);
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    margin-bottom: 8px;
                }

                input, select {
                    width: 100%;
                    background: rgba(0, 0, 0, 0.2);
                    border: 1px solid var(--border);
                    border-radius: 8px;
                    padding: 12px 14px;
                    color: white;
                    font-size: 14px;
                    outline: none;
                    transition: 0.2s;
                    transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                }

                input:focus, select:focus {
                    border-color: var(--primary);
                    box-shadow: 0 0 0 3px rgba(0, 230, 204, 0.1);
                    background: rgba(0, 0, 0, 0.3);
                }

                /* Custom Select Arrow */
                select {
                    appearance: none;
                    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394A3B8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
                    background-repeat: no-repeat;
                    background-position: right 14px center;
                    background-size: 16px;
                }

                .btn-row {
                    display: flex; justify-content: flex-end; gap: 12px; margin-top: 28px;
                }

                button {
                    padding: 10px 24px;
                    border-radius: 8px;
                    border: none;
                    font-family: var(--font-display);
                    font-weight: 600;
                    font-size: 13px;
                    cursor: pointer;
                    transition: 0.2s;
                    transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                }

                .btn-confirm {
                    background: var(--primary);
                    color: #0f172a;
                    box-shadow: 0 4px 12px rgba(0, 230, 204, 0.25);
                }

                .btn-confirm:hover {
                    background: var(--primary-hover);
                    transform: translateY(-1px);
                    box-shadow: 0 6px 16px rgba(0, 230, 204, 0.35);
                }

                .btn-cancel {
                    background: transparent;
                    color: var(--text-muted);
                    border: 1px solid transparent;
                }

                .btn-cancel:hover {
                    color: var(--text);
                    background: rgba(255,255,255,0.05);
                }

                /* === TOAST === */
                .toast-modern {
                    position: fixed;
                    bottom: 24px;
                    right: 24px;
                    background: rgba(22, 22, 28, 0.9);
                    backdrop-filter: blur(12px);
                    border: 1px solid var(--border);
                    color: var(--text);
                    padding: 12px 20px;
                    border-radius: 12px;
                    font-size: 13px;
                    font-weight: 500;
                    box-shadow: 0 8px 24px rgba(0,0,0,0.3);
                    z-index: 2147483647;
                    display: flex; align-items: center; gap: 10px;
                    animation: slideUpFade 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
                }
                .toast-icon { font-size: 16px; }

                /* === LEGENDARY & GAMIFICATION CARDS === */
                /* (Mantendo os estilos de Level Up existentes, apenas ajustando cores se necessário) */
                #prompto-level-up-overlay {
                    position: fixed; inset: 0; background: rgba(0,0,0,0.85);
                    backdrop-filter: blur(12px); z-index: 2147483647;
                    display: flex; align-items: center; justify-content: center;
                    opacity: 0; transition: opacity 0.5s ease; pointer-events: auto;
                }
                /* ... (Restante dos estilos de level up mantidos) ... */

                /* === CALENDAR WIDGET === */
                .calendar-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(0,0,0,0.3);
                    z-index: 2147483647;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    backdrop-filter: blur(2px);
                }

                .calendar-card {
                    background: var(--surface, rgba(22,22,28,0.95));
                    backdrop-filter: var(--glass);
                    border: 1px solid var(--border);
                    border-radius: 12px;
                    box-shadow: var(--shadow-lg);
                    width: 320px;
                    padding: 16px;
                    color: var(--text);
                    user-select: none;
                    animation: scaleIn 0.2s ease-out;
                }

                .calendar-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 16px;
                    padding: 0 8px;
                }

                .calendar-title {
                    font-size: 14px;
                    font-weight: 500;
                    color: var(--text);
                    text-transform: capitalize;
                }

                .calendar-nav {
                    display: flex;
                    gap: 12px;
                }

                .calendar-btn {
                    background: none;
                    border: none;
                    cursor: pointer;
                    color: var(--text-muted);
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 18px;
                    line-height: 1;
                    padding: 0;
                    transition: background 0.2s;
                }

                .calendar-btn:hover {
                    background: rgba(255,255,255,0.1);
                    color: var(--text);
                }

                .calendar-grid-header {
                    display: grid;
                    grid-template-columns: repeat(7, 1fr);
                    margin-bottom: 8px;
                }

                .calendar-weekday {
                    font-size: 10px;
                    font-weight: 500;
                    color: var(--text-muted);
                    text-align: center;
                    text-transform: uppercase;
                }

                .calendar-grid {
                    display: grid;
                    grid-template-columns: repeat(7, 1fr);
                    row-gap: 2px;
                }

                .calendar-day {
                    font-size: 12px;
                    height: 36px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    border-radius: 50%;
                    transition: 0.2s;
                    transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                }

                .calendar-day:hover:not(.empty) {
                    background: rgba(255,255,255,0.1);
                }

                .calendar-day.selected {
                    background: var(--primary);
                    color: #0f172a;
                    font-weight: 600;
                }

                .calendar-day.selected:hover {
                    opacity: 0.9;
                }

                .calendar-day.today {
                    font-weight: 600;
                    color: var(--primary);
                }

                .calendar-day.today.selected {
                    color: #0f172a;
                }

                .calendar-day.empty {
                    cursor: default;
                }

                .calendar-footer {
                    display: flex;
                    justify-content: flex-end;
                    margin-top: 16px;
                    gap: 10px;
                }

                .calendar-action {
                    background: none;
                    border: none;
                    color: var(--primary);
                    font-size: 13px;
                    font-weight: 500;
                    cursor: pointer;
                    padding: 6px 12px;
                    border-radius: 4px;
                    transition: background 0.2s;
                }

                .calendar-action:hover {
                    background: rgba(255,255,255,0.05);
                }

                input[type="date"]::-webkit-calendar-picker-indicator {
                    filter: invert(1);
                    opacity: 0.6;
                    cursor: pointer;
                    transition: opacity 0.2s;
                }

                input[type="date"]::-webkit-calendar-picker-indicator:hover {
                    opacity: 1;
                }
            `;
            this.shadowRoot.appendChild(style);
        }

        // NOVO: Assistente de Busca Rapida (Shift+Ctrl+Space)
        showQuickAssistant() {
            this.ensureShadowRoot();

            // Criar modal de busca rapida
            const modal = document.createElement('div');
            modal.id = 'prompto-quick-assistant';
            modal.innerHTML = `
                <style>
                    #prompto-quick-assistant {
                        position: fixed;
                        top: 0;
                        left: 0;
                        right: 0;
                        bottom: 0;
                        background: rgba(0,0,0,0.7);
                        z-index: 2147483647;
                        display: flex;
                        justify-content: center;
                        align-items: flex-start;
                        padding-top: 100px;
                        font-family: system-ui, -apple-system, sans-serif;
                    }
                    #prompto-quick-assistant .assistant-content {
                        background: var(--bg, #1a1a2e);
                        border-radius: 12px;
                        width: 500px;
                        max-width: 90vw;
                        box-shadow: 0 20px 60px rgba(0,0,0,0.5);
                        border: 1px solid var(--border, rgba(255,255,255,0.1));
                        overflow: hidden;
                    }
                    #prompto-quick-assistant .assistant-header {
                        padding: 16px 20px;
                        border-bottom: 1px solid var(--border, rgba(255,255,255,0.1));
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                    }
                    #prompto-quick-assistant .assistant-title {
                        font-size: 16px;
                        font-weight: 600;
                        color: var(--text, #fff);
                    }
                    #prompto-quick-assistant .assistant-close {
                        background: none;
                        border: none;
                        color: var(--text-muted, #888);
                        font-size: 24px;
                        cursor: pointer;
                        padding: 0;
                        line-height: 1;
                    }
                    #prompto-quick-assistant .assistant-search {
                        padding: 16px 20px;
                    }
                    #prompto-quick-assistant .assistant-search input {
                        width: 100%;
                        padding: 12px 16px;
                        border: 1px solid var(--border, rgba(255,255,255,0.2));
                        border-radius: 8px;
                        background: var(--surface, #252540);
                        color: var(--text, #fff);
                        font-size: 14px;
                        outline: none;
                    }
                    #prompto-quick-assistant .assistant-search input:focus {
                        border-color: var(--primary, #6c5ce7);
                    }
                    #prompto-quick-assistant .assistant-list {
                        max-height: 400px;
                        overflow-y: auto;
                        padding: 0 20px 20px;
                    }
                    #prompto-quick-assistant .assistant-item {
                        padding: 12px 16px;
                        margin-bottom: 8px;
                        background: var(--surface, #252540);
                        border-radius: 8px;
                        cursor: pointer;
                        transition: 0.2s;
                        transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                    }
                    #prompto-quick-assistant .assistant-item:hover {
                        background: var(--primary, #6c5ce7);
                    }
                    #prompto-quick-assistant .assistant-item-trigger {
                        font-weight: 600;
                        color: var(--primary, #6c5ce7);
                        margin-bottom: 4px;
                    }
                    #prompto-quick-assistant .assistant-item:hover .assistant-item-trigger {
                        color: #fff;
                    }
                    #prompto-quick-assistant .assistant-item-desc {
                        font-size: 12px;
                        color: var(--text-muted, #888);
                    }
                    #prompto-quick-assistant .assistant-item:hover .assistant-item-desc {
                        color: rgba(255,255,255,0.8);
                    }
                    #prompto-quick-assistant .shortcut-hint {
                        text-align: center;
                        padding: 12px;
                        color: var(--text-muted, #666);
                        font-size: 12px;
                    }
                </style>
                <div class="assistant-content">
                    <div class="assistant-header">
                        <span class="assistant-title">Busca Rapida - Prompto</span>
                        <button class="assistant-close">&times;</button>
                    </div>
                    <div class="assistant-search">
                        <input type="text" id="prompto-assistant-input" placeholder="Digite para buscar..." autofocus>
                    </div>
                    <div class="assistant-list" id="prompto-assistant-list"></div>
                    <div class="shortcut-hint">
                        Pressione ESC para fechar | Use Enter para selecionar
                    </div>
                </div>
            `;

            document.body.appendChild(modal);

            const input = modal.querySelector('#prompto-assistant-input');
            const list = modal.querySelector('#prompto-assistant-list');
            const closeBtn = modal.querySelector('.assistant-close');

            // Renderizar todos os snippets
            const renderList = (filter = '') => {
                const snippets = Object.entries(this.snippets);
                const filtered = filter
                    ? snippets.filter(([trigger, data]) =>
                        trigger.toLowerCase().includes(filter.toLowerCase()) ||
                        data.expansion.toLowerCase().includes(filter.toLowerCase()) ||
                        data.group.toLowerCase().includes(filter.toLowerCase())
                    )
                    : snippets;

                list.innerHTML = filtered.map(([trigger, data]) => `
                    <div class="assistant-item" data-trigger="${trigger}">
                        <div class="assistant-item-trigger">${trigger}</div>
                        <div class="assistant-item-desc">${data.group}</div>
                    </div>
                `).join('');

                // Adicionar eventos de clique
                list.querySelectorAll('.assistant-item').forEach(item => {
                    item.addEventListener('click', () => this.expandFromAssistant(item.dataset.trigger, modal));
                });
            };

            renderList();

            // Focar input
            input.focus();

            // Buscar ao digitar
            input.addEventListener('input', (e) => renderList(e.target.value));

            // Fechar
            closeBtn.addEventListener('click', () => modal.remove());
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.remove();
            });

            // Teclas de navegacao
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    modal.remove();
                } else if (e.key === 'Enter') {
                    const firstItem = list.querySelector('.assistant-item');
                    if (firstItem) {
                        this.expandFromAssistant(firstItem.dataset.trigger, modal);
                    }
                }
            });
        }

        // Expandir snippet do assistente
        expandFromAssistant(trigger, modal) {
            modal.remove();
            const activeElement = document.activeElement;
            if (this.isTextInput(activeElement)) {
                this.expandTextWithFormatting(activeElement, trigger, this.snippets[trigger].expansion);
            } else {
                // Copiar para clipboard se nao houver campo de texto ativo
                navigator.clipboard.writeText(this.snippets[trigger].expansion).then(() => {
                    this.showToast(`Copiado: ${trigger}`, 'info', 3000, 2, '/copy');
                });
            }
        }

        // ==================== BARRA CONTEXTUAL (seleção) ====================
        // Ctrl+Space com texto selecionado: guarda o que estava selecionado e
        // onde, antes de a barra roubar o foco.
        _capturarSelecao() {
            try {
                const ativo = document.activeElement;
                if (ativo && (ativo.id === 'prompto-shadow-host' || ativo.tagName === 'IFRAME')) return null;
                const tiposTexto = /^(text|search|url|tel|email|)$/i;
                if (ativo && (ativo.tagName === 'TEXTAREA' || (ativo.tagName === 'INPUT' && tiposTexto.test(ativo.type || '')))) {
                    const ini = ativo.selectionStart;
                    const fim = ativo.selectionEnd;
                    if (ini == null || fim <= ini) return null;
                    return {
                        texto: ativo.value.slice(ini, fim), alvo: 'campo', el: ativo, ini, fim,
                        editavel: !ativo.readOnly && !ativo.disabled
                    };
                }
                const sel = window.getSelection();
                if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
                const texto = sel.toString();
                if (!texto.trim()) return null;
                const range = sel.getRangeAt(0).cloneRange();
                const no = range.commonAncestorContainer;
                const elem = no.nodeType === 1 ? no : no.parentElement;
                const editavel = !!(elem && elem.isContentEditable);
                let host = null;
                if (editavel) {
                    host = (ativo && ativo.isContentEditable && ativo.contains(elem)) ? ativo : elem;
                    while (host.parentElement && host.parentElement.isContentEditable) host = host.parentElement;
                }
                return { texto, alvo: editavel ? 'rico' : 'pagina', el: host, range, editavel };
            } catch (e) {
                return null;
            }
        }

        /**
         * Escreve `out` no lugar da seleção capturada. `como`: 'substituir',
         * 'depois' (insere logo após a seleção) ou 'restaurar' (só devolve a
         * seleção, sem escrever). Usa execCommand('insertText') para manter o
         * desfazer (Ctrl+Z) do campo; se falhar, cai na edição direta.
         */
        _aplicarNaSelecao(ctx, out, como) {
            if (!ctx) return;
            try {
                let texto = '';
                if (como === 'depois') {
                    texto = (String(out).includes('\n') ? '\n' : ' ') + out;
                } else if (como !== 'restaurar') {
                    // A seleção pode trazer espaços nas pontas: eles ficam.
                    const ini = ctx.texto.match(/^\s*/)[0];
                    const fim = ctx.texto.match(/\s*$/)[0];
                    texto = ini + out + fim;
                }
                if (ctx.alvo === 'campo') {
                    const el = ctx.el;
                    el.focus();
                    if (como === 'depois') el.setSelectionRange(ctx.fim, ctx.fim);
                    else el.setSelectionRange(ctx.ini, ctx.fim);
                    if (como === 'restaurar') return;
                    if (!document.execCommand('insertText', false, texto)) {
                        el.setRangeText(texto, el.selectionStart, el.selectionEnd, 'end');
                        el.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                    return;
                }
                if (ctx.el && ctx.el.focus) ctx.el.focus();
                const sel = window.getSelection();
                const r = ctx.range.cloneRange();
                if (como === 'depois') r.collapse(false);
                sel.removeAllRanges();
                sel.addRange(r);
                if (como === 'restaurar' || !ctx.editavel) return;
                if (!document.execCommand('insertText', false, texto)) {
                    r.deleteContents();
                    r.insertNode(document.createTextNode(texto));
                }
            } catch (e) { }
        }

        _toastRapido(msg) {
            this.ensureShadowRoot();
            if (!this.shadowRoot) return;
            const el = document.createElement('div');
            el.setAttribute('role', 'status');
            el.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483647;'
                + 'padding:9px 16px;border-radius:10px;font:600 13px var(--font-main, system-ui, sans-serif);'
                + 'color:var(--text, #F7FAFC);background:var(--surface, rgba(22,22,28,0.95));'
                + 'border:1px solid var(--border, rgba(255,255,255,0.12));box-shadow:0 10px 30px rgba(0,0,0,0.35);'
                + 'transition:opacity 200ms ease;';
            el.textContent = msg;
            this.shadowRoot.appendChild(el);
            setTimeout(() => { el.style.opacity = '0'; }, 1300);
            setTimeout(() => el.remove(), 1550);
        }

        // ==================== BANGS (Ctrl+Space) ====================
        // Apps onde Ctrl+Space é atalho nativo: não sequestrar a tecla.
        // Google Sheets: Ctrl+Space seleciona a coluna inteira.
        // (Para outros apps com o mesmo atalho, ex. Excel na web, basta somar
        //  a condição aqui.)
        ctrlSpaceReservadoPelaPagina() {
            try {
                return location.hostname === 'docs.google.com' &&
                    location.pathname.indexOf('/spreadsheets') === 0;
            } catch (e) {
                return false;
            }
        }

        toggleBangBar() {
            // Duas vias chegam aqui (comando do manifest + listener da página):
            // o debounce curto evita abrir e fechar no mesmo toque.
            const now = Date.now();
            if (now - (this._lastBangToggle || 0) < 120) return;
            this._lastBangToggle = now;

            this.ensureShadowRoot();
            if (!this.shadowRoot) return;
            const existing = this.shadowRoot.getElementById('prompto-bang-bar');
            if (existing) { existing.remove(); return; }
            this.showBangBar();
        }

        async showBangBar() {
            this.ensureShadowRoot();
            if (!this.shadowRoot) return;
            this.applyThemeToShadow(); // tokens do tema ativo (o host pode ter acabado de nascer)
            if (!this.bangList) await this.loadBangs();
            const bangs = this.bangList || [];
            const T = (k, fb) => this.t(k) || fb;
            const rotulo = T('bang_dialog_label', 'Atalhos rápidos');
            // Seleção capturada ANTES de a barra roubar o foco.
            const ctxSel = this._capturarSelecao();
            const analise = ctxSel ? PromptoShared.analisarSelecao(ctxSel.texto) : null;
            let modo = analise ? 'selecao' : 'bangs';
            const TS = (k, fb) => { const v = this.t(k); return (v && v !== k) ? v : fb; };

            const bar = document.createElement('div');
            bar.id = 'prompto-bang-bar';
            bar.setAttribute('role', 'dialog');
            bar.setAttribute('aria-modal', 'true');
            bar.setAttribute('aria-label', rotulo);
            bar.innerHTML = `
                <style>
                    #prompto-bang-bar {
                        position: fixed; inset: 0; z-index: 2147483647;
                        display: flex; justify-content: center; align-items: flex-start;
                        padding: 12vh 16px 16px;
                        background: rgba(5, 5, 10, 0.45);
                        -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
                        /* Sem animação de entrada: aberta por Ctrl+Space dezenas de vezes por dia. */
                    }
                    #prompto-bang-bar .bang-panel {
                        width: min(560px, 100%);
                        display: flex; flex-direction: column;
                        background: var(--surface, rgba(22, 22, 28, 0.85));
                        -webkit-backdrop-filter: var(--glass, blur(16px) saturate(180%));
                        backdrop-filter: var(--glass, blur(16px) saturate(180%));
                        border: 1px solid var(--border, rgba(255,255,255,0.1));
                        border-radius: 16px;
                        box-shadow: var(--shadow-lg, 0 20px 50px -12px rgba(0,0,0,0.5));
                        color: var(--text, #F7FAFC);
                        overflow: hidden;
                    }

                    #prompto-bang-bar .bang-brand {
                        display: flex; align-items: center; gap: 9px;
                        padding: 9px 14px;
                        background: rgba(127,127,127,0.06);
                        background: color-mix(in srgb, var(--primary, #00E6CC) 9%, transparent);
                        border-bottom: 1px solid var(--border, rgba(255,255,255,0.1));
                    }
                    #prompto-bang-bar .bang-mark {
                        flex: 0 0 auto; width: 18px; height: 19.5px;
                        color: #00E6CC;
                    }
                    :host([data-theme-mode="light"]) #prompto-bang-bar .bang-mark { color: #00A38F; }
                    #prompto-bang-bar .bang-wordmark {
                        font-family: var(--font-display, inherit);
                        font-size: 13px; font-weight: 700; letter-spacing: 0.2px;
                        color: var(--text, #F7FAFC);
                    }
                    #prompto-bang-bar .bang-tagline {
                        margin-left: auto; min-width: 0;
                        font-family: var(--font-display, inherit);
                        font-size: 10px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase;
                        color: var(--text-muted, #94A3B8);
                        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                    }

                    #prompto-bang-bar .bang-search {
                        display: flex; align-items: center; gap: 10px;
                        min-height: 52px; padding: 14px 16px;
                        border-bottom: 1px solid var(--border, rgba(255,255,255,0.1));
                    }
                    #prompto-bang-bar .bang-search svg { flex: 0 0 auto; opacity: 0.45; }
                    #prompto-bang-bar .bang-input {
                        flex: 1 1 auto; min-width: 0;
                        border: 0; outline: 0; background: transparent;
                        color: var(--text, #F7FAFC);
                        font-family: var(--font-main, inherit);
                        font-size: 15px; line-height: 1.4;
                    }
                    #prompto-bang-bar .bang-input::placeholder { color: var(--text-muted, #94A3B8); opacity: 1; }
                    #prompto-bang-bar .bang-input:focus-visible {
                        outline: 2px solid var(--primary, #6c5ce7);
                        outline-color: color-mix(in srgb, var(--primary, #6c5ce7) 70%, transparent);
                        outline-offset: 2px;
                        border-radius: 6px;
                    }
                    #prompto-bang-bar .bang-kbd {
                        flex: 0 0 auto;
                        font-family: var(--font-display, inherit);
                        font-size: 10px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase;
                        color: var(--text-muted, #94A3B8);
                        border: 1px solid var(--border, rgba(255,255,255,0.1));
                        border-radius: 5px; padding: 3px 6px;
                    }

                    #prompto-bang-bar .bang-list {
                        max-height: min(46vh, 420px); overflow-y: auto;
                        overscroll-behavior: contain;
                        padding: 6px;
                    }
                    #prompto-bang-bar .bang-list::-webkit-scrollbar { width: 6px; }
                    #prompto-bang-bar .bang-list::-webkit-scrollbar-thumb {
                        background: rgba(127,127,127,0.35); border-radius: 99px;
                    }

                    #prompto-bang-bar .bang-item {
                        display: flex; align-items: center; gap: 12px;
                        min-height: 44px; padding: 8px 12px;
                        border-radius: 10px; cursor: pointer;
                        border: 1px solid transparent;
                        transition: background-color 0.12s ease, border-color 0.12s ease;
                    }
                    #prompto-bang-bar .bang-item.ativo {
                        background: rgba(127,127,127,0.12);
                        background: color-mix(in srgb, var(--primary, #6c5ce7) 14%, transparent);
                        border-color: rgba(127,127,127,0.22);
                        border-color: color-mix(in srgb, var(--primary, #6c5ce7) 34%, transparent);
                    }
                    #prompto-bang-bar .bang-trigger {
                        flex: 0 0 auto;
                        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
                        font-size: 13px; font-weight: 600; letter-spacing: 0.2px;
                        color: var(--primary, #6c5ce7);
                    }
                    #prompto-bang-bar .bang-item.ativo .bang-trigger { color: var(--text, #F7FAFC); }
                    #prompto-bang-bar .bang-nome {
                        margin-left: auto; min-width: 0; max-width: 62%;
                        font-size: 11.5px; font-weight: 500; letter-spacing: 0.2px;
                        color: var(--text-muted, #94A3B8);
                        background: rgba(127,127,127,0.10);
                        background: color-mix(in srgb, var(--text, #F7FAFC) 6%, transparent);
                        border: 1px solid rgba(127,127,127,0.18);
                        border-color: color-mix(in srgb, var(--text, #F7FAFC) 12%, transparent);
                        border-radius: 999px; padding: 3px 10px;
                        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                    }
                    #prompto-bang-bar .bang-item.ativo .bang-nome { color: var(--text, #F7FAFC); }

                    #prompto-bang-bar .bang-vazio {
                        padding: 26px 16px; text-align: center;
                        color: var(--text-muted, #94A3B8);
                        font-size: 13px; line-height: 1.6;
                    }
                    #prompto-bang-bar .bang-vazio strong {
                        display: block; margin-bottom: 4px;
                        color: var(--text, #F7FAFC); font-weight: 600;
                    }

                    #prompto-bang-bar .bang-foot {
                        display: flex; align-items: center; justify-content: space-between; gap: 12px;
                        padding: 9px 14px;
                        border-top: 1px solid var(--border, rgba(255,255,255,0.1));
                        font-size: 11px; color: var(--text-muted, #94A3B8);
                    }
                    #prompto-bang-bar .bang-foot kbd {
                        font-family: var(--font-main, inherit); font-size: 10.5px;
                        border: 1px solid var(--border, rgba(255,255,255,0.1));
                        border-radius: 4px; padding: 1px 5px; margin: 0 2px;
                    }

                    #prompto-bang-bar .sel-ctx {
                        display: flex; align-items: center; gap: 8px; min-width: 0;
                        padding: 8px 16px; font-size: 12.5px;
                        background: rgba(127,127,127,0.06);
                        border-top: 1px solid var(--border, rgba(255,255,255,0.1));
                        border-bottom: 1px solid var(--border, rgba(255,255,255,0.1));
                    }
                    #prompto-bang-bar .sel-ctx[hidden] { display: none; }
                    #prompto-bang-bar .sel-tipo { font-weight: 700; color: var(--primary, #00E6CC); white-space: nowrap; }
                    :host([data-theme-mode="light"]) #prompto-bang-bar .sel-tipo { color: #00806F; }
                    #prompto-bang-bar .sel-valor {
                        min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
                        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
                        color: var(--text, #F7FAFC);
                    }
                    #prompto-bang-bar .sel-info { white-space: nowrap; color: var(--text-muted, #94A3B8); }
                    #prompto-bang-bar .sel-info.ok { color: #22c55e; }
                    #prompto-bang-bar .sel-info.erro { color: #f87171; }
                    :host([data-theme-mode="light"]) #prompto-bang-bar .sel-info.ok { color: #15803d; }
                    :host([data-theme-mode="light"]) #prompto-bang-bar .sel-info.erro { color: #b91c1c; }
                    #prompto-bang-bar .sel-tab { margin-left: auto; white-space: nowrap; font-size: 11px; color: var(--text-muted, #94A3B8); }
                    #prompto-bang-bar .sel-ctx kbd {
                        font-family: var(--font-main, inherit); font-size: 10.5px;
                        border: 1px solid var(--border, rgba(255,255,255,0.1));
                        border-radius: 4px; padding: 1px 5px;
                    }
                    #prompto-bang-bar .sel-nome {
                        flex: 0 0 auto; font-size: 13.5px; font-weight: 600;
                        color: var(--text, #F7FAFC);
                    }
                    #prompto-bang-bar .sel-prev {
                        margin-left: auto; min-width: 0; max-width: 64%;
                        font-size: 12.5px; color: var(--text-muted, #94A3B8); text-align: right;
                        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                    }
                    #prompto-bang-bar .bang-item.ativo .sel-prev { color: var(--text, #F7FAFC); }
                    #prompto-bang-bar .sel-item.sel-off .sel-nome { opacity: 0.6; }
                    #prompto-bang-bar .sel-item.sel-off .sel-prev { font-style: italic; }

                    @media (prefers-reduced-motion: reduce) {
                        #prompto-bang-bar .bang-item { transition: none !important; }
                    }
                </style>
                <div class="bang-panel">
                    <div class="bang-brand">
                        <svg class="bang-mark" viewBox="0 0 24 26" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M7.5 7h9A5.5 5.5 0 0 1 22 12.5v3A5.5 5.5 0 0 1 16.5 21H12l-4.5 3.5V21A5.5 5.5 0 0 1 2 15.5v-3A5.5 5.5 0 0 1 7.5 7Z"></path>
                            <path d="M8.5 15l5-5.5"></path>
                            <path d="M11 1.8v2"></path>
                        </svg>
                        <span class="bang-wordmark">Prompto</span>
                        <span class="bang-tagline"></span>
                    </div>
                    <div class="bang-search">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>
                        <input class="bang-input" type="text" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="prompto-bang-listbox" spellcheck="false" autocomplete="off" />
                        <span class="bang-kbd">Esc</span>
                    </div>
                    <div class="sel-ctx" hidden></div>
                    <div class="bang-list" id="prompto-bang-listbox" role="listbox"></div>
                    <div class="bang-foot">
                        <span><kbd>&uarr;</kbd><kbd>&darr;</kbd> <kbd>Enter</kbd></span>
                        <span class="bang-count"></span>
                    </div>
                </div>
            `;
            this.shadowRoot.appendChild(bar);

            const input = bar.querySelector('.bang-input');
            const list = bar.querySelector('.bang-list');
            const count = bar.querySelector('.bang-count');
            bar.querySelector('.bang-tagline').textContent = T('bang_brand_tagline', 'Bang! do Prompto');
            input.placeholder = T('bang_placeholder', 'adp ou adp folha de ponto...');
            input.setAttribute('aria-label', rotulo);
            list.setAttribute('aria-label', rotulo);

            let sel = 0;
            let selMoved = false;

            // Parse: o "!" é opcional — "eso" e "!eso" valem o mesmo
            const parse = (text) => {
                const s = text.trim().replace(/^!+/, '');
                const sp = s.search(/\s/);
                if (sp === -1) return { trigger: s.toLowerCase(), query: '' };
                return { trigger: s.slice(0, sp).toLowerCase(), query: s.slice(sp + 1).trim() };
            };

            // Acessibilidade: o foco fica no input (padrão combobox) e a linha
            // destacada é anunciada via aria-activedescendant.
            const marcarAtivo = (rolar) => {
                const itens = list.querySelectorAll('.bang-item');
                itens.forEach((el, i) => {
                    const ativo = i === sel;
                    el.classList.toggle('ativo', ativo);
                    el.setAttribute('aria-selected', ativo ? 'true' : 'false');
                    if (ativo) {
                        input.setAttribute('aria-activedescendant', el.id);
                        if (rolar) el.scrollIntoView({ block: 'nearest' });
                    }
                });
            };

            const showMsg = (titulo, dica) => {
                list.innerHTML = '';
                const d = document.createElement('div');
                d.className = 'bang-vazio';
                if (titulo) {
                    const s = document.createElement('strong');
                    s.textContent = titulo;
                    d.appendChild(s);
                }
                if (dica) d.appendChild(document.createTextNode(dica));
                list.appendChild(d);
                count.textContent = '';
                input.removeAttribute('aria-activedescendant');
            };

            const currentFiltered = () => {
                const p = parse(input.value);
                const trigger = p ? p.trigger : '';
                if (!trigger) return bangs.slice();
                // Casa em qualquer posição do gatilho: "cons" acha "agente_consignado"
                const comeca = bangs.filter(b => b.bang.indexOf(trigger) === 0);
                const contem = bangs.filter(b => b.bang.indexOf(trigger) > 0);
                return comeca.concat(contem);
            };

            // ⏰ Despertador: "2h conferir retorno", "timer 30", "14:30 reunião".
            // Só casa quando o texto começa por um tempo com unidade (ou por
            // timer/lembrete), então nunca engole um bang comum.
            const lerLembrete = () => (PromptoShared.lerLembrete ? PromptoShared.lerLembrete(input.value) : null);
            const renderLembrete = (r) => {
                if (r.incompleto) {
                    showMsg('⏰ ' + T(r.foraDoLimite ? 'lem_fora_limite' : 'lem_dica',
                        r.foraDoLimite ? 'Use de 1 minuto a 7 dias' : 'Lembrete: digite um tempo — 2h, 30m, 1h30 ou 14:30'), '');
                    return;
                }
                list.innerHTML = '';
                const item = document.createElement('div');
                item.className = 'bang-item ativo';
                item.id = 'prompto-bang-opt-0';
                item.setAttribute('role', 'option');
                item.setAttribute('aria-selected', 'true');
                const strong = document.createElement('b');
                strong.className = 'bang-trigger';
                strong.textContent = '⏰ ' + PromptoShared.formatarDuracao(r.ms);
                const nome = document.createElement('span');
                nome.className = 'bang-nome';
                const hora = PromptoShared.formatarHoraLembrete(r.quando, Date.now(), this.currentLang || 'pt-BR');
                nome.textContent = T('lem_lembrar_em', 'Lembrar em') + ' ' + hora +
                    (r.texto ? ' — ' + r.texto : ' — ' + T('lem_desta_pagina', 'com esta página'));
                nome.title = nome.textContent;
                item.appendChild(strong);
                item.appendChild(nome);
                item.addEventListener('click', () => criarLembrete());
                list.appendChild(item);
                input.setAttribute('aria-activedescendant', item.id);
                count.textContent = '↵';
            };
            const criarLembrete = () => {
                const r = lerLembrete(); // relê: o "agora" é o do Enter
                if (!r || r.incompleto) { if (r) renderLembrete(r); return; }
                chrome.runtime.sendMessage({
                    action: 'lembreteCriar', quando: r.quando, texto: r.texto,
                    url: location.href, titulo: document.title, origem: 'barra'
                }, (resp) => {
                    if (chrome.runtime.lastError || !resp || !resp.ok) {
                        showMsg('⏰ ' + T('lem_erro_criar', 'Não foi possível criar o lembrete'), '');
                        return;
                    }
                    const hora = PromptoShared.formatarHoraLembrete(resp.lembrete.quando, Date.now(), this.currentLang || 'pt-BR');
                    showMsg('⏰ ' + T('lem_criado', 'Lembrete criado para') + ' ' + hora, '');
                    setTimeout(() => bar.remove(), 900);
                });
            };

            const render = () => {
                if (modo === 'selecao') { renderSelecao(); return; }
                const lem = lerLembrete();
                if (lem) { renderLembrete(lem); return; }
                if (!bangs.length) {
                    showMsg(T('bang_no_bangs', 'Nenhum bang cadastrado. Crie um na Central de Links (S360).'), '');
                    return;
                }
                const filtrados = currentFiltered();
                if (!filtrados.length) {
                    showMsg(T('bang_not_found', 'Bang não encontrado'),
                        T('bang_hint_try', 'Tente outro gatilho ou crie um na Central de Links (S360).'));
                    count.textContent = '0/' + bangs.length;
                    return;
                }
                if (sel >= filtrados.length) sel = filtrados.length - 1;
                if (sel < 0) sel = 0;
                list.innerHTML = '';
                filtrados.forEach((b, i) => {
                    const item = document.createElement('div');
                    item.className = 'bang-item';
                    item.id = 'prompto-bang-opt-' + i;
                    item.setAttribute('role', 'option');
                    item.setAttribute('aria-selected', 'false');
                    const strong = document.createElement('b');
                    strong.className = 'bang-trigger';
                    strong.textContent = b.bang;
                    const nome = document.createElement('span');
                    nome.className = 'bang-nome';
                    nome.textContent = b.nome || '';
                    nome.title = b.nome || '';
                    item.appendChild(strong);
                    item.appendChild(nome);
                    item.addEventListener('click', () => { sel = i; selMoved = true; openSelected(); });
                    item.addEventListener('mouseenter', () => {
                        if (sel === i) return;
                        sel = i;
                        selMoved = true;
                        marcarAtivo(false);
                    });
                    list.appendChild(item);
                });
                count.textContent = filtrados.length + '/' + bangs.length;
                marcarAtivo(true);
            };

            const abrirEntry = (entry, query) => {
                let url = entry.url;
                if (url.indexOf('%s') !== -1) {
                    url = url.split('%s').join(encodeURIComponent(query || ''));
                }
                chrome.runtime.sendMessage({ action: 'openUrl', url }, (resp) => {
                    if (chrome.runtime.lastError || !resp || resp.error) {
                        showMsg(T('bang_open_error', 'Não foi possível abrir o bang') +
                            (resp && resp.error ? ': ' + resp.error : ''));
                        return;
                    }
                    bar.remove();
                });
            };

            const openSelected = () => {
                if (lerLembrete()) { criarLembrete(); return; }
                const p = parse(input.value);
                const filtrados = currentFiltered();
                // Sem nada digitado: abre o item destacado (comportamento de palette)
                if (!p.trigger) {
                    if (filtrados[sel]) { abrirEntry(filtrados[sel], ''); return; }
                    showMsg(T('bang_not_found', 'Bang não encontrado'));
                    return;
                }
                const exact = bangs.find(b => b.bang === p.trigger);
                const entry = (exact && !selMoved) ? exact : filtrados[sel];
                if (!entry) { showMsg(T('bang_not_found', 'Bang não encontrado')); return; }
                abrirEntry(entry, p.query);
            };

            // ── Modo seleção (barra contextual) ─────────────────────────────
            // Com texto selecionado, a barra abre com ações para aquele dado
            // (CNPJ, valor, data...). Tab alterna entre as ações e os bangs.
            const tagline = bar.querySelector('.bang-tagline');
            const ctxBox = bar.querySelector('.sel-ctx');
            const foot = bar.querySelector('.bang-foot');
            const footBangs = foot.innerHTML;
            const S = PromptoShared;
            const ICONE = { cnpj: '🏢', cpf: '🪪', nfe: '🧾', cep: '📮', data: '📅', valor: '💰', texto: '✏️' };
            const TIPO_PT = { cnpj: 'CNPJ', cpf: 'CPF', nfe: 'Chave NF-e', cep: 'CEP', data: 'Data', valor: 'Valor', texto: 'Texto' };
            const previas = {};   // id da ação → texto já calculado
            let pendente = null;  // ação esperando o número de dias úteis
            let previaN = null;
            let acoesVisiveis = [];

            const nomeAcao = (a) => TS('sel_acao_' + a.id, a.id);
            const kbd = (t) => { const k = document.createElement('kbd'); k.textContent = t; return k; };

            const aplicarModoUI = () => {
                if (modo !== 'selecao') {
                    tagline.textContent = T('bang_brand_tagline', 'Bang! do Prompto');
                    input.placeholder = T('bang_placeholder', 'adp ou adp folha de ponto...');
                    ctxBox.hidden = true;
                    foot.innerHTML = footBangs;
                    if (analise) {
                        const volta = document.createElement('span');
                        volta.append(kbd('Tab'), ' ' + TS('sel_voltar_acoes', 'ações da seleção'));
                        foot.insertBefore(volta, foot.lastElementChild);
                    }
                    return;
                }
                tagline.textContent = TS('sel_tagline', 'Ações na seleção');
                input.placeholder = pendente
                    ? TS('sel_pede_dias', 'Quantos dias úteis? Ex.: 15 ou -5')
                    : TS('sel_placeholder', 'Filtrar ações...');
                ctxBox.hidden = false;
                ctxBox.innerHTML = '';
                const tipo = document.createElement('span');
                tipo.className = 'sel-tipo';
                tipo.textContent = `${ICONE[analise.tipo] || ''} ${TS('sel_tipo_' + analise.tipo, TIPO_PT[analise.tipo])}`;
                const valor = document.createElement('span');
                valor.className = 'sel-valor';
                valor.textContent = analise.exibicao;
                valor.title = analise.exibicao;
                ctxBox.append(tipo, valor);
                if (analise.info) {
                    const info = document.createElement('span');
                    info.className = 'sel-info';
                    if (analise.info === 'valido') { info.classList.add('ok'); info.textContent = '✓ ' + TS('sel_valido', 'válido'); }
                    else if (analise.info === 'invalido') { info.classList.add('erro'); info.textContent = '✗ ' + TS('sel_invalido', 'dígito não confere'); }
                    else info.textContent = analise.info;
                    ctxBox.appendChild(info);
                }
                const tab = document.createElement('span');
                tab.className = 'sel-tab';
                tab.append(kbd('Tab'), ' ' + TS('sel_ir_bangs', 'bangs'));
                ctxBox.appendChild(tab);

                foot.innerHTML = '';
                const dica = document.createElement('span');
                if (ctxSel.editavel) {
                    dica.append(kbd('Enter'), ' ' + TS('sel_substitui', 'substitui') + ' · ',
                        kbd('Shift+Enter'), ' ' + TS('sel_insere_depois', 'insere depois') + ' · ',
                        kbd('Ctrl+C'), ' ' + TS('sel_copia', 'copia'));
                } else {
                    dica.append(kbd('Enter'), ' ' + TS('sel_copia', 'copia') + ' · ' + TS('sel_so_leitura', 'texto da página não é editável'));
                }
                foot.appendChild(dica);
            };

            const previaDe = (a) => {
                if (pendente) {
                    return previaN
                        ? { nome: TS('sel_n_dias_uteis', '{n} dias úteis').split('{n}').join(String(previaN.n)), texto: previaN.texto || '—' }
                        : { nome: nomeAcao(a), texto: TS('sel_prev_digite_n', 'digite o número de dias') };
                }
                if (a.especial === 'ficha') return { texto: TS('sel_prev_ficha', 'abre a ficha do cliente') };
                if (a.especial === 'cnpj' || a.especial === 'cep') return { texto: TS('sel_prev_consulta', 'consulta ao escolher') };
                if (a.especial === 'dias_uteis') return { texto: TS('sel_prev_pede_n', 'pergunta quantos dias') };
                if (!(a.id in previas)) return { texto: '…' };
                const v = previas[a.id];
                if (!v) return { texto: a.vazio ? TS(a.vazio, '—') : '—', off: true };
                return { texto: v };
            };

            const renderSelecao = () => {
                const filtro = S._semAcento(input.value).trim();
                acoesVisiveis = pendente
                    ? [pendente]
                    : analise.acoes.filter(a => !filtro || S._semAcento(nomeAcao(a)).includes(filtro));
                count.textContent = '';
                if (!acoesVisiveis.length) {
                    showMsg(analise.acoes.length
                        ? TS('sel_sem_resultado', 'Nenhuma ação com esse nome')
                        : TS('sel_sem_acoes', 'Nada a fazer com esta seleção'),
                    TS('sel_dica_tab', 'Tab abre os bangs.'));
                    return;
                }
                if (sel >= acoesVisiveis.length) sel = acoesVisiveis.length - 1;
                if (sel < 0) sel = 0;
                list.innerHTML = '';
                acoesVisiveis.forEach((a, i) => {
                    const p = previaDe(a);
                    const item = document.createElement('div');
                    item.className = 'bang-item sel-item' + (p.off ? ' sel-off' : '');
                    item.id = 'prompto-bang-opt-' + i;
                    item.setAttribute('role', 'option');
                    item.setAttribute('aria-selected', 'false');
                    const nome = document.createElement('span');
                    nome.className = 'sel-nome';
                    nome.textContent = p.nome || nomeAcao(a);
                    const prev = document.createElement('span');
                    prev.className = 'sel-prev';
                    prev.textContent = p.texto;
                    prev.title = p.texto;
                    item.append(nome, prev);
                    item.addEventListener('click', (ev) => { sel = i; executar(a, ev.shiftKey ? 'depois' : 'substituir'); });
                    item.addEventListener('mouseenter', () => { if (sel !== i) { sel = i; marcarAtivo(false); } });
                    list.appendChild(item);
                });
                marcarAtivo(true);
            };

            const calcularPrevias = async () => {
                for (const a of analise.acoes) {
                    if (!a.especial) previas[a.id] = await S.resolverAcaoSelecao(a);
                }
                if (modo === 'selecao' && bar.isConnected) render();
            };

            const modeloDias = (n) => `{{dias_uteis:${pendente.data}|${n > 0 ? '+' : ''}${n}}}`;
            const lerN = () => parseInt(String(input.value).replace(/[^\d-]/g, ''), 10);
            const atualizarPreviaN = async () => {
                const n = lerN();
                if (!isFinite(n) || n === 0) { previaN = null; render(); return; }
                const texto = await S.resolverAcaoSelecao({ modelo: modeloDias(n) });
                if (lerN() !== n || !pendente) return; // o usuário já digitou outra coisa
                previaN = { n, texto };
                if (bar.isConnected) render();
            };

            const concluir = async (out, como) => {
                if (como === 'copiar' || !ctxSel.editavel) {
                    try { await navigator.clipboard.writeText(out); } catch (e) { }
                    bar.remove();
                    this._aplicarNaSelecao(ctxSel, null, 'restaurar');
                    this._toastRapido('✓ ' + TS('sel_copiado', 'Copiado'));
                    return;
                }
                bar.remove();
                this._aplicarNaSelecao(ctxSel, out, como);
            };

            const executar = async (a, como) => {
                if (!a) return;
                if (pendente) {
                    const n = lerN();
                    if (!isFinite(n) || n === 0) { input.focus(); return; }
                    const out = await S.resolverAcaoSelecao({ modelo: modeloDias(n) });
                    if (out) await concluir(out, como);
                    return;
                }
                if (a.especial === 'dias_uteis') {
                    pendente = a;
                    previaN = null;
                    input.value = '';
                    sel = 0;
                    aplicarModoUI();
                    render();
                    input.focus();
                    return;
                }
                if (a.especial === 'ficha') {
                    bar.remove();
                    const out = await this.showFichaCliente(analise.cnpj);
                    if (out === null) this._aplicarNaSelecao(ctxSel, null, 'restaurar');
                    else await concluir(out, como);
                    return;
                }
                if (a.especial === 'cnpj' || a.especial === 'cep') {
                    const prev = list.querySelector(`#prompto-bang-opt-${sel} .sel-prev`);
                    if (prev) prev.textContent = '⏳ ' + TS('sel_consultando', 'consultando...');
                    let out;
                    if (a.especial === 'cnpj') {
                        out = await this._fetchCNPJ(analise.cnpj, a.campo);
                    } else if (a.campo === 'cidade_uf') {
                        let d = null;
                        try { d = await S.lookupCEP(analise.cep); } catch (e) { d = null; }
                        out = d ? [d.localidade, d.uf].filter(Boolean).join('/') : '[CEP não encontrado]';
                    } else {
                        out = await this._fetchCEP(analise.cep, a.campo);
                    }
                    if (!bar.isConnected) return;
                    if (!out || /^\[/.test(out)) { if (prev) prev.textContent = out || '—'; return; }
                    await concluir(out, como);
                    return;
                }
                const out = (a.id in previas) ? previas[a.id] : await S.resolverAcaoSelecao(a);
                if (out) await concluir(out, como);
            };

            const trocarModo = () => {
                if (!analise) return;
                modo = modo === 'selecao' ? 'bangs' : 'selecao';
                pendente = null;
                previaN = null;
                input.value = '';
                sel = 0;
                selMoved = false;
                aplicarModoUI();
                render();
                input.focus();
            };

            // Devolve true quando a tecla foi tratada pelo modo seleção.
            const tratarTeclaSelecao = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    if (pendente) {
                        pendente = null;
                        previaN = null;
                        input.value = '';
                        aplicarModoUI();
                        render();
                        return true;
                    }
                    bar.remove();
                    this._aplicarNaSelecao(ctxSel, null, 'restaurar');
                    return true;
                }
                if (e.key === 'Tab') { e.preventDefault(); trocarModo(); return true; }
                const n = acoesVisiveis.length;
                const mover = (novo) => { e.preventDefault(); if (n) { sel = novo; marcarAtivo(true); } return true; };
                if (e.key === 'ArrowDown') return mover(Math.min(sel + 1, n - 1));
                if (e.key === 'ArrowUp') return mover(Math.max(sel - 1, 0));
                if (e.key === 'Home') return mover(0);
                if (e.key === 'End') return mover(n - 1);
                if (e.key === 'Enter') {
                    e.preventDefault();
                    executar(acoesVisiveis[sel], e.shiftKey ? 'depois' : (e.ctrlKey || e.metaKey ? 'copiar' : 'substituir'));
                    return true;
                }
                if ((e.key === 'c' || e.key === 'C') && (e.ctrlKey || e.metaKey) && input.selectionStart === input.selectionEnd) {
                    e.preventDefault();
                    executar(acoesVisiveis[sel], 'copiar');
                    return true;
                }
                return false;
            };

            input.addEventListener('input', () => { if (modo === 'selecao' && pendente) atualizarPreviaN(); });
            aplicarModoUI();
            if (analise) calcularPrevias();

            input.addEventListener('input', () => { sel = 0; selMoved = false; render(); });

            input.addEventListener('keydown', (e) => {
                if (modo === 'selecao' && tratarTeclaSelecao(e)) return;
                if (e.key === 'Escape') { e.preventDefault(); bar.remove(); return; }
                const filtrados = currentFiltered();
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (filtrados.length) { sel = Math.min(sel + 1, filtrados.length - 1); selMoved = true; marcarAtivo(true); }
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (filtrados.length) { sel = Math.max(sel - 1, 0); selMoved = true; marcarAtivo(true); }
                } else if (e.key === 'Home') {
                    e.preventDefault();
                    if (filtrados.length) { sel = 0; selMoved = true; marcarAtivo(true); }
                } else if (e.key === 'End') {
                    e.preventDefault();
                    if (filtrados.length) { sel = filtrados.length - 1; selMoved = true; marcarAtivo(true); }
                } else if (e.key === 'Tab') {
                    // Diálogo modal: o input é o único controle, o foco não escapa.
                    // Com seleção, Tab volta para as ações dela.
                    e.preventDefault();
                    if (analise) trocarModo();
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    openSelected();
                }
            });

            bar.addEventListener('mousedown', (e) => {
                if (e.target === bar) bar.remove();
            });

            render();
            input.focus();
        }

        showPicker(target) {
            this.ensureShadowRoot();

            // Lógica de Boas-vindas (Nível 1) na primeira vez que usa o trigger "/"
            if (!this.welcomeShown) {
                this.welcomeShown = true;
                chrome.storage.local.set({ welcomeShown: true });

                // Aciona a celebração de Nível 1
                let levelNames = this.t('levels');
                if (!Array.isArray(levelNames)) {
                    levelNames = ["Start", "Iniciado", "Velocista", "Turbo", "Bot", "Automação", "Hacker", "Senhor do Tempo", "Oráculo", "Singularidade"];
                }

                let messages = this.t('level_up_messages');
                if (!Array.isArray(messages)) {
                    messages = ["Bem-vindo à jornada! 🚀", "Seus primeiros 10 minutos economizados! ✨", "30 minutos salvos! 📺", "1 hora recuperada! ⏳", "3 horas de folga! 🤖", "8 horas! UM DIA INTEGRAL de folga. 🏖️", "24 horas! Um dia de vida devolvido. ⚔️", "3 dias salvos! 🌌", "1 semana! 🔮", "UM MÊS! O tempo é seu escravo. 👑"];
                }

                const name = levelNames[0];
                const msg = "Parabéns! Este é o início de uma grande jornada. Use o comando '/' para descobrir o poder da automação!";

                setTimeout(() => {
                    this.playLevelUpSound();
                    this.showLevelUpCelebration(1, name, msg);
                }, 300);
            }

            // Garante que o Host do Shadow DOM não interfira no layout
            const host = document.getElementById('prompto-shadow-host');
            if (host) {
                host.style.position = 'absolute';
                host.style.top = '0';
                host.style.left = '0';
                host.style.width = '0';
                host.style.height = '0';
                host.style.zIndex = '2147483647';
            }

            if (!this.pickerElement) {
                this.pickerElement = document.createElement('div');
                this.pickerElement.id = 'prompto-picker';
                this.pickerElement.className = 'glass';
                this.shadowRoot.appendChild(this.pickerElement);
            }

            // Cálculo de Posição Robusto (Viewport-based)
            const rect = target.getBoundingClientRect();

            // Usamos position: fixed no CSS, então calculamos relativo à janela (client), não ao documento (scroll)
            let top = rect.bottom + 8; // +8px gap
            let left = rect.left;

            const pickerHeight = 400; // Max height definido no CSS
            const pickerWidth = 320; // Width definido no CSS

            // Se bater no fundo da tela, joga pra cima
            if (top + pickerHeight > window.innerHeight) {
                top = rect.top - pickerHeight - 8;
            }

            // Se bater na direita, empurra pra esquerda
            if (left + pickerWidth > window.innerWidth) {
                left = window.innerWidth - pickerWidth - 16;
            }

            // Proteção contra topo negativo (se o elemento estiver muito no topo e pop-up for jogado pra cima)
            if (top < 10) top = 10;
            if (left < 10) left = 10;

            // MODO COMPACTO para IFRAMES PEQUENOS (ex: Gmail Composer)
            if (window.innerHeight < 450) {
                // Se o espaço vertical é curto, maximiza altura mas MANTÉM LARGURA FIXA
                this.pickerElement.style.top = '10px';
                // Garante que não saia da tela na direita
                const safeLeft = Math.min(left, window.innerWidth - 340);
                this.pickerElement.style.left = (safeLeft > 0 ? safeLeft : 10) + 'px';
                this.pickerElement.style.width = '320px'; // Largura fixa restaurada
                this.pickerElement.style.maxHeight = (window.innerHeight - 20) + 'px';
                this.pickerElement.style.height = 'auto';
            } else {
                // Modo Normal
                this.pickerElement.style.top = `${top}px`;
                this.pickerElement.style.left = `${left}px`;
                this.pickerElement.style.width = '320px';
                this.pickerElement.style.maxHeight = '400px';
            }

            this.pickerElement.style.display = 'block';

            this.pickerState = 'groups';
            this.selectedGroup = null;
            this.filterPickerItems();
        }

        filterPickerItems() {
            const query = this.typingBuffer.split('/').pop().toLowerCase();

            if (this.pickerState === 'groups') {
                const allGroups = [...new Set(Object.values(this.snippets).map(s => s.group || 'Geral'))].sort();
                this.filteredItems = allGroups.filter(g => g.toLowerCase().includes(query));

                if (this.filteredItems.length === 0) {
                    // Fallback: Se não achar grupo, tenta achar snippet direto
                    const possibleSnippets = Object.entries(this.snippets)
                        .filter(([t]) => t.toLowerCase().includes(query))
                        .map(([t, d]) => ({ trigger: t, ...d }));

                    if (possibleSnippets.length > 0) {
                        this.pickerState = 'snippets';
                        this.filteredItems = possibleSnippets.sort((a, b) => (b.usage || 0) - (a.usage || 0));
                    } else {
                        this.hidePicker();
                        return;
                    }
                }
            } else {
                // Modo Snippets (Dentro de um grupo)
                // 1. Pega todos do grupo
                const groupItems = Object.entries(this.snippets)
                    .filter(([t, d]) => d.group === this.selectedGroup)
                    .map(([t, d]) => ({ trigger: t, ...d }));

                // 2. Filtra pela query
                let matches = groupItems.filter(item => item.trigger.toLowerCase().includes(query));

                // 3. CORREÇÃO DE UX: Se a busca não retornou nada, MAS o usuário digitou o nome do grupo para chegar aqui
                // (ex: digitou "/vendas", entrou na pasta Vendas), então mostramos tudo da pasta.
                if (matches.length === 0 && this.selectedGroup.toLowerCase().includes(query)) {
                    matches = groupItems;
                }

                this.filteredItems = matches.sort((a, b) => (b.usage || 0) - (a.usage || 0));

                if (this.filteredItems.length === 0 && !query) {
                    this.pickerState = 'groups';
                    this.filterPickerItems();
                    return;
                }
            }

            this.selectedIndex = 0;
            this.renderPicker();
        }

        renderPicker() {
            if (this.pickerState === 'groups') {
                this.pickerElement.innerHTML = `
                    <div class="picker-header">
                        <span>📁 ${this.t('placeholder_group') || 'Pastas'}</span>
                    </div>
                    ${this.filteredItems.map((group, i) => `
                        <div class="picker-item ${i === this.selectedIndex ? 'selected' : ''}" data-index="${i}" data-type="group">
                            <span class="trigger">
                                <span style="font-size: 16px;">📂</span> ${group}
                            </span>
                            <span class="preview">${Object.values(this.snippets).filter(s => s.group === group).length} ${this.t('prompts_created') || 'itens'}</span>
                        </div>
                    `).join('')}
                `;
            } else {
                this.pickerElement.innerHTML = `
                    <div class="picker-header" style="color: var(--primary);">
                        <span>📂 ${this.selectedGroup}</span> <span style="margin: 0 4px; opacity: 0.5;">/</span> <span>${this.t('prompts_created') || 'Promptos'}</span>
                    </div>
                    ${this.filteredItems.map((s, i) => `
                        <div class="picker-item ${i === this.selectedIndex ? 'selected' : ''}" data-index="${i}" data-type="snippet">
                            <span class="trigger">
                                <span style="color: var(--primary);">⚡</span> ${s.trigger}
                            </span>
                            <span class="preview" style="display: flex; justify-content: space-between;">
                                <span>${this.stripHtmlAndNormalizeNewlines(s.expansion).substring(0, 35)}</span>
                            </span>
                        </div>
                    `).join('')}
                `;
            }

            this.pickerElement.querySelectorAll('.picker-item').forEach(item => {
                item.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); };
                item.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.selectedIndex = parseInt(item.dataset.index);
                    if (item.dataset.type === 'group') {
                        this.selectedGroup = this.filteredItems[this.selectedIndex];
                        this.pickerState = 'snippets';
                        this.selectedIndex = 0;
                        this.filterPickerItems();
                    } else {
                        this.selectCurrentPickerItem(this.lastActiveElement || document.activeElement);
                    }
                };
            });
        }

        updatePickerSelection() {
            const items = this.pickerElement.querySelectorAll('.picker-item');
            items.forEach((item, i) => {
                item.className = `picker-item ${i === this.selectedIndex ? 'selected' : ''}`;
                if (i === this.selectedIndex) item.scrollIntoView({ block: 'nearest' });
            });
        }

        selectCurrentPickerItem(target) {
            const snippet = this.filteredItems[this.selectedIndex];
            if (snippet && (snippet.trigger || snippet.expansion)) {
                // Captura os dados antes de limpar buffers
                const content = snippet.expansion;
                const query = this.typingBuffer.split('/').pop() || '';
                const typedTrigger = '/' + query;

                if (this.debugMode) console.log('🎯 Selecionado via Picker:', typedTrigger);

                let triggerPos = null;
                const activeEl = target || document.activeElement;

                if (this.isContentEditable(activeEl)) {
                    try {
                        const selection = window.getSelection();
                        if (selection.rangeCount > 0) {
                            const range = selection.getRangeAt(0);
                            const currentPos = this.getCursorPositionInContentEditable(activeEl, range);
                            triggerPos = Math.max(0, currentPos - typedTrigger.length);
                        }
                    } catch (e) { }
                }

                // Fecha o picker IMEDIATAMENTE antes da expansão para devolver o foco
                this.hidePicker();
                this.typingBuffer = '';

                // Pequeno delay para garantir que o foco voltou ao input original
                setTimeout(() => {
                    this.expandTextWithFormatting(activeEl, typedTrigger, content, triggerPos);
                }, 10);
            }
        }



        showQuickCreateModal(selectedText) {
            // ... (Método Quick Create mantido similar, mas com classes CSS novas)
            this.ensureShadowRoot();
            const existing = this.shadowRoot.getElementById('prompto-quick-create');
            if (existing) existing.remove();

            const modal = document.createElement('div');
            modal.id = 'prompto-quick-create';
            const suggestion = selectedText.split(' ')[0].toLowerCase().substring(0, 5).replace(/[^a-z0-9]/g, '');

            modal.innerHTML = `
                <div class="modal glass">
                    <div class="modal-header">
                        <div class="modal-icon">✨</div>
                        <div>
                            <div class="modal-title">Novo Prompto</div>
                            <div class="modal-subtitle">Criar atalho rápido a partir da seleção</div>
                        </div>
                    </div>

                    <div style="background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px; font-size: 11px; color: var(--text-muted); margin-bottom: 20px; font-style: italic; border-left: 2px solid var(--primary);">
                        "${this.stripHtmlAndNormalizeNewlines(selectedText).substring(0, 100)}..."
                    </div>

                    <div class="input-group">
                        <label>Gatilho (Trigger)</label>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span style="color: var(--primary); font-weight: bold; font-size: 16px;">/</span>
                            <input type="text" id="quick-trigger-input" value="${suggestion}" placeholder="ex: email, pro" style="flex: 1; font-family: monospace;">
                        </div>
                    </div>

                    <div class="btn-row">
                        <button class="btn-cancel" id="qc-cancel">Cancelar</button>
                        <button class="btn-confirm" id="qc-save">Salvar Prompto</button>
                    </div>
                </div>
                <div id="qc-overlay" style="position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: -1;"></div>
            `;

            modal.style.cssText = `
                position: fixed; top: 20%; left: 50%; transform: translateX(-50%); z-index: 2147483647; width: 340px;
            `;

            this.shadowRoot.appendChild(modal);

            const input = modal.querySelector('#quick-trigger-input');
            setTimeout(() => { input.focus(); input.select(); }, 100);

            const close = () => modal.remove();
            modal.querySelector('#qc-cancel').onclick = close;
            modal.querySelector('#qc-overlay').onclick = close;

            input.onkeydown = (e) => {
                if (e.key === 'Enter') modal.querySelector('#qc-save').click();
                if (e.key === 'Escape') close();
            };

            modal.querySelector('#qc-save').onclick = async () => {
                const triggerName = input.value.trim();
                if (!triggerName) { input.style.borderColor = '#ef4444'; return; }
                const finalTrigger = '/' + triggerName.replace(/^\//, '');

                this.snippets[finalTrigger] = { expansion: selectedText, group: 'Capturados', usage: 0 };
                await this.saveSnippetsToStorage();
                this.showToast(`Prompto "${finalTrigger}" criado!`, 'success', 4000, 5, '/create');
                close();
            };
        }

        scheduleSnippetsSave() {
            if (this._snippetsSaveTimer) clearTimeout(this._snippetsSaveTimer);
            this._snippetsSaveTimer = setTimeout(() => {
                this._snippetsSaveTimer = null;
                this.saveSnippetsToStorage();
            }, 800);
        }

        async saveSnippetsToStorage() {
            try {
                // Comprime antes de salvar como no popup.js
                const compressed = {};
                for (const [t, d] of Object.entries(this.snippets)) {
                    compressed[t] = {
                        e: d.expansion,
                        g: d.group || 'Geral',
                        t: 'html',
                        u: d.usage || 0
                    };
                }
                await chrome.storage.local.set({ snippets: compressed });

                // Salvar também o tracking de variáveis
                if (this.variableUsage) {
                    await chrome.storage.local.set({ variableUsage: this.variableUsage });
                }
            } catch (e) {
                console.error('Erro ao salvar usage:', e);
            }
        }

        // Rastreia uso de variáveis
        trackVariableUsage(varName) {
            if (!this.variableUsage) {
                this.variableUsage = {};
            }
            this.variableUsage[varName] = (this.variableUsage[varName] || 0) + 1;
            this.scheduleSnippetsSave();
        }

        hidePicker() {
            if (this.pickerElement) this.pickerElement.style.display = 'none';
        }

        promptForVariables(variables) {
            return new Promise((resolve) => {
                this.ensureShadowRoot();

                // Salva a seleção atual antes de abrir o modal
                const selection = window.getSelection();
                let savedRange = null;
                if (selection.rangeCount > 0) {
                    savedRange = selection.getRangeAt(0).cloneRange();
                }

                // Evita duplicidade de modal
                const existingOverlay = this.shadowRoot.getElementById('prompto-modal-overlay');
                if (existingOverlay) return resolve(null);

                const overlay = document.createElement('div');
                overlay.id = 'prompto-modal-overlay';

                // Helper: Gera valor padrão inteligente
                const getSmartDefault = (varName) => {
                    const now = new Date();
                    const vUpper = varName.toUpperCase();
                    if (vUpper.includes('DATA:DD/MM/YYYY')) return now.toLocaleDateString('pt-BR');
                    if (vUpper.includes('DATA')) return now.toLocaleDateString('pt-BR');
                    if (vUpper.includes('HORA')) return now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    if (varName.startsWith('input:')) return varName.substring(6);
                    return '';
                };

                let inputsHtml = variables.map(v => {
                    if (v.startsWith('selecionar:')) {
                        const options = v.substring(11).split(',').map(o => o.trim());
                        return `
                            <div class="input-group">
                                <label>${this.formatVariableName(v.split(':')[0])}</label>
                                <select data-var="${v}">
                                    ${options.map(o => `<option value="${o}">${o}</option>`).join('')}
                                </select>
                            </div>`;
                    }
                    if (v.startsWith('calendario:')) {
                        const today = new Date().toISOString().split('T')[0];
                        return `
                            <div class="input-group">
                                <label>${this.formatVariableName(v)}</label>
                                <input type="date" data-var="${v}" value="${today}">
                            </div>`;
                    }
                    if (v.startsWith('mes:')) {
                        const todayMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
                        return `
                            <div class="input-group">
                                <label>${this.formatVariableName(v)}</label>
                                <input type="month" data-var="${v}" value="${todayMonth}">
                            </div>`;
                    }
                    const smartDefault = getSmartDefault(v);
                    return `
                        <div class="input-group">
                            <label>${this.formatVariableName(v)}</label>
                            <input type="text" data-var="${v}" value="${smartDefault}" placeholder="Digite o valor..." autocomplete="off">
                        </div>`;
                }).join('');

                overlay.innerHTML = `
                    <div class="modal glass">
                        <div class="modal-header">
                            <div class="modal-icon">✏️</div>
                            <div>
                                <div class="modal-title">Preencher Variáveis</div>
                                <div class="modal-subtitle">Este prompto requer informações extras</div>
                            </div>
                        </div>
                        ${inputsHtml}
                        <div class="btn-row">
                            <button class="btn-cancel">Cancelar</button>
                            <button class="btn-confirm">Expandir Texto</button>
                        </div>
                    </div>
                `;

                this.shadowRoot.appendChild(overlay);
                const firstInput = overlay.querySelector('input, select');
                if (firstInput) {
                    setTimeout(() => {
                        firstInput.focus();
                        if (firstInput.tagName === 'INPUT') firstInput.select();
                    }, 100);
                }

                // Proteção contra propagação e navegação
                overlay.onkeydown = (e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        overlay.querySelector('.btn-confirm').click();
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        overlay.querySelector('.btn-cancel').click();
                    }
                };
                overlay.onkeyup = (e) => e.stopPropagation();

                overlay.querySelector('.btn-confirm').onclick = async () => {
                    const values = {};
                    overlay.querySelectorAll('[data-var]').forEach(el => {
                        let val = el.value;
                        if (el.type === 'date' && val.includes('-')) {
                            const [y, m, d] = val.split('-');
                            val = `${d}/${m}/${y}`;
                        } else if (el.type === 'month' && val.includes('-')) {
                            const [y, m] = val.split('-');
                            val = `${m}/${y}`;
                        }
                        values[el.dataset.var] = val;
                    });
                    overlay.remove();

                    // Restaura foco
                    if (this.lastActiveElement) {
                        this.lastActiveElement.focus();
                        await new Promise(r => setTimeout(r, 10));
                    }
                    if (savedRange && selection) {
                        try { selection.removeAllRanges(); selection.addRange(savedRange); }
                        catch (e) { }
                    }
                    resolve(values);
                };

                overlay.querySelector('.btn-cancel').onclick = () => {
                    overlay.remove();
                    if (this.lastActiveElement) this.lastActiveElement.focus();
                    if (savedRange && selection) {
                        selection.removeAllRanges();
                        selection.addRange(savedRange);
                    }
                    resolve(null);
                };
            });
        }

        formatVariableName(name) {
            return name.replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase());
        }

        getGmailSubject(activeElement = null) {
            try {
                let context = document;
                if (activeElement) {
                    const container = activeElement.closest('div.M9, div[role="dialog"], div.nH, div.aoI');
                    if (container) context = container;
                }

                const subjectInput = context.querySelector('input[name="subject"]');
                // Seletor mais preciso para evitar containers de script
                const subjectDiv = context.querySelector('div[aria-label="Assunto"] div[role="textbox"]');

                let subject = '';
                if (subjectInput && subjectInput.value) {
                    subject = subjectInput.value.trim();
                } else if (subjectDiv) {
                    subject = subjectDiv.innerText.trim();
                }

                // Proteção contra 'explosão' de dados (limite de 200 caracteres para assunto)
                if (subject.length > 200) subject = subject.substring(0, 200) + '...';

                return subject || null;
            } catch (error) {
                return null;
            }
        }

        convertSimpleSyntaxToHtml(text) {
            let html = text;

            // Negrito, Itálico, Riscado
            html = html.replace(/\*([^\*]+)\*/g, '<b>$1</b>');
            html = html.replace(/_([^_]+)_/g, '<i>$1</i>');
            html = html.replace(/~([^_]+)~/g, '<s>$1</s>');

            // Destaque (Grifado) - Suporta ==texto== (amarelo padrão) ou ==#cor:texto== (cor custom)
            html = html.replace(/==([^=]+)==/g, (match, content) => {
                if (content.startsWith('#') && content.includes(':')) {
                    const parts = content.split(':');
                    const color = parts[0];
                    const text = parts.slice(1).join(':');
                    return `<mark style="background-color: ${color}; padding: 1px 3px; border-radius: 3px;">${text}</mark>`;
                }
                return `<mark style="background-color: yellow; color: black; padding: 1px 3px; border-radius: 3px;">${content}</mark>`;
            });

            // Cores: #FED:texto# ou #RED:texto# ou #FF0000:texto#
            html = html.replace(/#([a-zA-Z0-9]{3,20}):([^#]+)#/g, (match, color, text) => {
                const isHex = /^[0-9a-fA-F]{3,6}$/.test(color);
                const finalColor = isHex ? '#' + color : color;
                return `<span style="color:${finalColor};">${text}</span>`;
            });

            // Tabela simples: [TABLE: Coluna 1, Coluna 2 | Item A, Valor 1 | Item B, Valor 2]
            html = html.replace(/\[TABLE:\s*(.*?)\s*\]/gs, (match, tableContent) => {
                const rows = tableContent.split('|').map(r => r.split(',').map(c => c.trim()));
                if (rows.length === 0) return '';

                let tableHtml = '<table style="border-collapse: collapse; min-width: 200px; border: 1px solid #ddd; margin: 10px 0; font-size: 13px;">';
                rows.forEach((row, index) => {
                    const isHeader = index === 0;
                    tableHtml += `<tr style="${isHeader ? 'background-color: #f2f2f2; font-weight: bold;' : ''}">`;
                    row.forEach(cell => {
                        tableHtml += `<td style="border: 1px solid #ddd; padding: 6px 10px; text-align: left;">${cell}</td>`;
                    });
                    tableHtml += '</tr>';
                });
                tableHtml += '</table>';
                return tableHtml;
            });

            // Links Markdown: [texto](url) → <a href="url">texto</a>
            html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" style="color: #007bff; text-decoration: none;">$1</a>');

            // Quebras de linha
            html = html.replace(/(?<!<br>)\n(?!<br>)/g, '<br>');

            return html;
        }

        // Escapa texto puro (valores de API, clipboard, título, campos digitados)
        // antes de interpolá-lo num conteúdo que será inserido como HTML.
        escapeHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        sanitizeHtml(html) {
            if (!html || !html.includes('<')) return html;
            const template = document.createElement('template');
            template.innerHTML = html;
            const removeDangerous = (node) => {
                const children = Array.from(node.children || []);
                for (const child of children) {
                    const tag = child.tagName.toLowerCase();
                    if (['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'style', 'form'].includes(tag)) {
                        child.remove();
                        continue;
                    }
                    Array.from(child.attributes).forEach((attr) => {
                        const name = attr.name.toLowerCase();
                        if (name.startsWith('on')) {
                            child.removeAttribute(attr.name);
                        } else if ((name === 'href' || name === 'src' || name === 'xlink:href') &&
                            /^\s*(javascript|vbscript):/i.test(attr.value.trim())) {
                            child.removeAttribute(attr.name);
                        } else if (name === 'src' && /^\s*data:(?!image\/(png|jpe?g|gif|webp))/i.test(attr.value.trim())) {
                            child.removeAttribute(attr.name);
                        }
                    });
                    removeDangerous(child);
                }
            };
            removeDangerous(template.content);
            return template.innerHTML;
        }

        expandInFormField(element, trigger, content, triggerPos = null) {
            const value = element.value || '';
            const currentSelectionEnd = element.selectionEnd || value.length;

            // Define o início do gatilho
            let actualStart = triggerPos !== null ? triggerPos : Math.max(0, currentSelectionEnd - trigger.length);
            let effectiveTriggerLen = trigger.length;

            // Ajuste para gatilhos que podem ter sido detectados sem a barra inicial no buffer mas estão com ela no input
            if (actualStart > 0 && value[actualStart - 1] === '/' && !trigger.startsWith('/')) {
                actualStart -= 1;
                effectiveTriggerLen += 1;
            }

            const processedText = this.stripHtmlAndNormalizeNewlines(content);

            // O fim da substituição deve ser baseado no comprimento do gatilho detectado
            // para evitar que caracteres fiquem para trás se o cursor se moveu durante um await.
            const actualEnd = (triggerPos !== null) ? (actualStart + effectiveTriggerLen) : Math.max(currentSelectionEnd, actualStart + effectiveTriggerLen);

            const before = value.substring(0, actualStart);
            const after = value.substring(actualEnd);

            element.value = before + processedText + after;

            const newCursorPos = actualStart + processedText.length;
            element.selectionStart = element.selectionEnd = newCursorPos;

            this.dispatchEvents(element);
        }


        expandInContentEditableWithOptions(element, trigger, content, triggerPos = null) {
            try {
                const sel = window.getSelection();

                // Se não há seleção ativa (picker roubou foco, modal fechou), tenta restaurar via triggerPos
                if (!sel || sel.rangeCount === 0) {
                    if (triggerPos !== null && sel) {
                        const restoredRange = this.findTriggerRange(element, null, trigger, triggerPos);
                        if (restoredRange) {
                            try {
                                sel.removeAllRanges();
                                sel.addRange(restoredRange);
                            } catch (e) {
                                this.fallbackInsertWithOptions(element, trigger, content, triggerPos);
                                return;
                            }
                        } else {
                            this.fallbackInsertWithOptions(element, trigger, content, triggerPos);
                            return;
                        }
                    } else {
                        this.fallbackInsertWithOptions(element, trigger, content, triggerPos);
                        return;
                    }
                }

                let range = sel.getRangeAt(0);
                const isWhatsApp = window.location.hostname.includes('whatsapp.com');

                // 1. Localiza o gatilho com máxima precisão
                const triggerRange = this.findTriggerRange(element, range, trigger, triggerPos);

                if (triggerRange) {
                    sel.removeAllRanges();
                    sel.addRange(triggerRange);
                    range = triggerRange;

                    if (this.debugMode) console.log('🎯 Gatilho identificado:', triggerRange.toString());

                    // MODO ESPECIAL WHATSAPP: Simulação de Colagem (Paste Simulation)
                    // Esta é a técnica 'Pro' definitiva para apps React/Lexical em 2025
                    if (isWhatsApp) {
                        if (this.insertViaPasteSimulation(element, content)) {
                            if (this.debugMode) console.log('✅ Conteúdo inserido via Simulação de Colagem (WhatsApp)');
                            return;
                        }
                    }

                    // Se não for WhatsApp ou a simulação falhar, segue o fluxo normal
                    if (!this.formattingEnabled || isWhatsApp) {
                        if (document.execCommand('insertText', false, content)) {
                            if (this.debugMode) console.log('✅ Conteúdo inserido via execCommand');
                            return;
                        }
                    }

                    document.execCommand('delete');
                    if (sel.rangeCount > 0) range = sel.getRangeAt(0);
                }

                // Inserção Final
                if (this.formattingEnabled && !isWhatsApp) {
                    this.insertRichContentAtCursor(range, content);
                } else {
                    this.insertSimpleTextAtCursor(range, content);
                }

            } catch (error) {
                console.error('❌ Erro crítico na inserção do Prompto:', error);
                this.fallbackInsertWithOptions(element, trigger, content, triggerPos);
            }
        }

        // Técnica avançada para 'enganar' o React/Lexical do WhatsApp
        insertViaPasteSimulation(element, text) {
            try {
                const dataTransfer = new DataTransfer();
                dataTransfer.setData('text/plain', text);

                // Dispara o evento de 'colar' manual que o WhatsApp intercepta nativamente
                const pasteEvent = new ClipboardEvent('paste', {
                    clipboardData: dataTransfer,
                    bubbles: true,
                    cancelable: true
                });

                const success = element.dispatchEvent(pasteEvent);

                // Dispara eventos de input para garantir que o contador de caracteres e botão de envio atualizem
                this.dispatchEvents(element);

                return true;
            } catch (e) {
                console.error('Falha na simulação de colagem:', e);
                return false;
            }
        }


        insertRichContentAtCursor(range, htmlContent) {
            try {
                // Sanitização de segurança: remove script/iframe/handlers on*/javascript: antes de injetar
                htmlContent = this.sanitizeHtml(htmlContent);
                // Converte listas bullet do Quill (<ol data-list="bullet">) em <ul> para que
                // a página de destino renderize marcadores (•) em vez de números.
                htmlContent = this.convertBulletListsToUl(htmlContent);

                // Gmail: execCommand('insertHTML') converte <ul>→<ol> e ignora style.
                // Forçar fallback DOM (insere nós diretamente) para preservar <ul>.
                const isGmail = window.location.hostname.includes('mail.google.com');
                if (!isGmail) {
                    const insertedWithExec = document.execCommand('insertHTML', false, htmlContent);
                    if (insertedWithExec) {
                        if (this.debugMode) console.log('✅ Inserido via execCommand');
                        return;
                    }
                } else if (this.debugMode) {
                    console.log('📧 Gmail detectado — usando fallback DOM para preservar listas');
                }

                // Fallback para manipulação manual de DOM (preserva <ul> corretamente)
                range.deleteContents();
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = htmlContent;
                const fragment = document.createDocumentFragment();
                while (tempDiv.firstChild) {
                    fragment.appendChild(tempDiv.firstChild);
                }
                range.insertNode(fragment);
                range.collapse(false);
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);
                this.dispatchEvents(range.endContainer.parentElement || range.endContainer);
            } catch (error) {
                console.error('Erro na inserção de conteúdo HTML do Prompto:', error);
                this.insertSimpleTextAtCursor(range, htmlContent);
            }
        }

        // Converte listas bullet do Quill em <ul> para a página de destino
        // renderizar marcadores (•) em vez de números.
        convertBulletListsToUl(html) {
            if (typeof document === 'undefined' || !html || !html.includes('<')) return html;
            const tmp = document.createElement('div');
            tmp.innerHTML = html;
            tmp.querySelectorAll('span.ql-ui').forEach((s) => s.remove());
            // Remove data-list dos <li> para a página de destino renderizar marcadores
            // nativos (•), sem depender do CSS do Quill.
            tmp.querySelectorAll('li[data-list]').forEach((li) => li.removeAttribute('data-list'));
            // Self-heal: <ol data-list="bullet"> (formato legado) → <ul>
            tmp.querySelectorAll('ol[data-list="bullet"]').forEach((ol) => {
                const ul = document.createElement('ul');
                while (ol.firstChild) ul.appendChild(ol.firstChild);
                ol.replaceWith(ul);
            });
            // Gmail converte <ul> para <ol> via execCommand('insertHTML').
            // Solução: converter <ul> para <ol style="list-style-type: disc">
            // O Gmail preserva a tag <ol> e o estilo força marcadores (•).
            tmp.querySelectorAll('ul').forEach((ul) => {
                const ol = document.createElement('ol');
                ol.style.listStyleType = 'disc';
                ol.style.margin = ul.style.margin || '0';
                ol.style.padding = ul.style.padding || '0 0 0 20px';
                while (ul.firstChild) ol.appendChild(ul.firstChild);
                ul.replaceWith(ol);
            });
            return tmp.innerHTML;
        }

        insertSimpleTextAtCursor(range, text) {
            try {
                // Garante que o cursor esteja no lugar certo para o execCommand
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);

                // Tenta usar execCommand primeiro (CRUCIAL para WhatsApp, Notion e Apps React)
                // Isso simula a digitação real e dispara todos os eventos corretos
                if (document.execCommand('insertText', false, text)) {
                    if (this.debugMode) console.log('✅ Texto simples inserido via execCommand');
                    return;
                }

                range.deleteContents();
                const simpleText = this.stripHtmlAndNormalizeNewlines(text);
                const textNode = document.createTextNode(simpleText);

                range.insertNode(textNode);
                range.setStartAfter(textNode);
                range.collapse(true);

                const finalSelection = window.getSelection();
                finalSelection.removeAllRanges();
                finalSelection.addRange(range);

                this.dispatchEvents(range.endContainer.parentElement || range.endContainer);

                if (this.debugMode) {
                    console.log('✅ Texto simples do Prompto inserido (Modo Manual).');
                }
            } catch (error) {
                console.error('Erro na inserção simples do Prompto:', error);
            }
        }

        stripHtmlAndNormalizeNewlines(html) {
            if (!html) return "";
            const temp = document.createElement('div');
            temp.innerHTML = html;

            // Remove tags perigosas que podem conter scripts ocultos
            const scripts = temp.querySelectorAll('script, style');
            scripts.forEach(s => s.remove());

            // Converte tags de quebra de linha em \n antes de extrair o texto
            // Isso garante que as quebras de linha sejam preservadas no WhatsApp
            temp.querySelectorAll('br').forEach(br => {
                br.replaceWith('\n');
            });

            temp.querySelectorAll('p').forEach(p => {
                const text = p.textContent;
                p.replaceWith(text + '\n');
            });

            temp.querySelectorAll('div').forEach(div => {
                // Só adiciona quebra se o div não estiver vazio
                if (div.textContent.trim()) {
                    const text = div.textContent;
                    div.replaceWith(text + '\n');
                }
            });

            // innerText é mais seguro que textContent para obter o que é visual
            let text = temp.innerText || temp.textContent || "";

            // Remove múltiplas quebras de linha consecutivas, mas mantém quebras simples
            text = text.replace(/\n{3,}/g, '\n\n');

            return text.trim();
        }

        // Localiza e retorna o Range que contém o trigger selecionado
        findTriggerRange(element, currentRange, trigger, triggerPos = null) {
            try {
                const triggerLen = trigger.length;
                const cleanTrigger = trigger.replace(/[\u200B-\u200D\uFEFF]/g, '');

                // MODO 1: Posição Global (Robusto para nós fragmentados)
                if (triggerPos !== null && element) {
                    // Ajuste de segurança: Às vezes o triggerPos vem 'sujo' por causa de espaços no início do buffer
                    // Vamos tentar localizar o trigger em uma pequena vizinhança
                    const searchRadius = 2;
                    for (let delta = -searchRadius; delta <= searchRadius; delta++) {
                        let start = triggerPos + delta;
                        let end = start + triggerLen;

                        if (start < 0) continue;

                        const tempRange = document.createRange();
                        let charIndex = 0;
                        let startSet = false, endSet = false;

                        const traverse = (node) => {
                            if (endSet) return;
                            if (node.nodeType === Node.ELEMENT_NODE && (node.tagName === 'SCRIPT' || node.tagName === 'STYLE')) return;

                            if (node.nodeType === Node.TEXT_NODE) {
                                const len = node.textContent.length;
                                if (!startSet && charIndex + len >= start) {
                                    tempRange.setStart(node, Math.max(0, start - charIndex));
                                    startSet = true;
                                }
                                if (startSet && !endSet && charIndex + len >= end) {
                                    tempRange.setEnd(node, Math.min(len, end - charIndex));
                                    endSet = true;
                                }
                                charIndex += len;
                            } else if (node.nodeName === 'BR') {
                                charIndex += 1;
                            } else {
                                for (let i = 0; i < node.childNodes.length; i++) {
                                    traverse(node.childNodes[i]);
                                    if (endSet) return;
                                }
                            }
                        };
                        traverse(element);

                        if (startSet && endSet) {
                            const txt = tempRange.toString().replace(/[\u200B-\u200D\uFEFF]/g, '');
                            if (txt === cleanTrigger) {
                                return tempRange;
                            }
                        }
                    }
                }


                // MODO 2: Retrocesso via Selection (Backup se posição global falhar)
                const endContainer = currentRange.endContainer;
                const endOffset = currentRange.endOffset;
                const backRange = document.createRange();

                const findNodeBack = (node, offset, needed) => {
                    let collected = 0;
                    let curr = node;
                    let off = offset;
                    while (curr && collected < needed) {
                        if (curr.nodeType === Node.TEXT_NODE) {
                            const take = Math.min(off, needed - collected);
                            collected += take;
                            if (collected >= needed) return { node: curr, offset: off - take };
                            curr = this.getPreviousTextNode(curr, element);
                            if (curr) off = curr.textContent.length;
                        } else {
                            curr = this.getPreviousTextNode(curr, element);
                            if (curr) off = curr.textContent.length;
                        }
                    }
                    return null;
                };

                const startPos = findNodeBack(endContainer, endOffset, triggerLen);
                if (startPos) {
                    backRange.setStart(startPos.node, startPos.offset);
                    backRange.setEnd(endContainer, endOffset);
                    if (backRange.toString().replace(/[\u200B-\u200D\uFEFF]/g, '') === cleanTrigger) return backRange;
                }

                return null;
            } catch (e) {
                console.warn('Erro ao identificar range do gatilho:', e);
                return null;
            }
        }

        surgicalRemoveTrigger(element, range, trigger, triggerPos = null) {
            // Mantido para compatibilidade, agora usa findTriggerRange e executa delete
            const tRange = this.findTriggerRange(element, range, trigger, triggerPos);
            if (tRange) {
                const sel = window.getSelection();
                sel.removeAllRanges();
                sel.addRange(tRange);
                document.execCommand('delete');
                return true;
            }
            return false;
        }

        getPreviousTextNode(node, root) {
            let curr = node;
            const getPrev = (n) => {
                if (n.previousSibling) {
                    let p = n.previousSibling;
                    while (p.lastChild) p = p.lastChild;
                    return p;
                }
                return n.parentNode !== root ? n.parentNode : null;
            };
            while (curr = getPrev(curr)) {
                if (curr.nodeType === Node.TEXT_NODE && curr.textContent.length > 0) return curr;
                if (curr === root) break;
            }
            return null;
        }


        fallbackInsertWithOptions(element, trigger, content, triggerPos = null) {
            try {
                if (this.isContentEditable(element)) {
                    // PRIMEIRO: tenta localizar o gatilho no DOM (mesmo sem seleção ativa)
                    if (triggerPos !== null) {
                        const triggerRange = this.findTriggerRange(element, null, trigger, triggerPos);
                        if (triggerRange) {
                            const sel = window.getSelection();
                            sel.removeAllRanges();
                            sel.addRange(triggerRange);
                            document.execCommand('delete');
                            if (this.formattingEnabled) {
                                this.insertRichContentAtCursor(triggerRange, content);
                            } else {
                                this.insertSimpleTextAtCursor(triggerRange, content);
                            }
                            return;
                        }
                    }

                    // ÚLTIMO RECURSO: tenta inserir antes da assinatura do Gmail
                    const signatureEl = element.querySelector('.gmail_signature, [data-smartmail="gmail_signature"]');
                    if (signatureEl) {
                        const range = document.createRange();
                        range.setStartBefore(signatureEl);
                        range.collapse(true);
                        const sel = window.getSelection();
                        sel.removeAllRanges();
                        sel.addRange(range);
                        if (this.formattingEnabled) {
                            this.insertRichContentAtCursor(range, content);
                        } else {
                            this.insertSimpleTextAtCursor(range, content);
                        }
                        return;
                    }

                    // Sem assinatura detectada: insere no final (comportamento original)
                    element.focus();
                    const selection = window.getSelection();
                    const range = document.createRange();
                    range.selectNodeContents(element);
                    range.collapse(false);
                    selection.removeAllRanges();
                    selection.addRange(range);

                    if (this.formattingEnabled) {
                        this.insertRichContentAtCursor(range, content);
                    } else {
                        this.insertSimpleTextAtCursor(range, content);
                    }
                    return;
                }

                const currentText = element.textContent || '';
                const processedText = this.stripHtmlAndNormalizeNewlines(content);
                const newText = currentText.replace(new RegExp(trigger.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), processedText);

                if (newText !== currentText) {
                    element.textContent = newText;
                    this.setCursorAfterText(element, newText.length);
                    this.dispatchEvents(element);
                }
            } catch (error) {
                console.error('Erro no fallback de inserção do Prompto:', error);
            }
        }

        isContentEditable(element) {
            return element.isContentEditable ||
                element.contentEditable === 'true' ||
                element.getAttribute('contenteditable') === 'true';
        }

        expandInGenericField(element, trigger, expandedContent) {
            if (element.textContent !== undefined) {
                const processedText = this.stripHtmlAndNormalizeNewlines(expandedContent);

                const text = element.textContent;
                const newText = text.replace(new RegExp(trigger.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), processedText);
                element.textContent = newText;
                this.dispatchEvents(element);
            }
        }

        showToast(message, type = 'info', duration = 3000, xp = 0, command = '/cmd') {
            this.ensureShadowRoot();

            const level = this.level || 1;

            // Selos por nível com emoji e gradiente
            const levelBadges = {
                1: { name: 'START', emoji: '\u23F1\uFE0F', color: '#94a3b8', glow: 'rgba(148,163,184,0.3)' },
                2: { name: 'INICIANTE', emoji: '\uD83C\uDFC3', color: '#22c55e', glow: 'rgba(34,197,94,0.3)' },
                3: { name: 'VELOCISTA', emoji: '\u26A1', color: '#06b6d4', glow: 'rgba(6,182,212,0.3)' },
                4: { name: 'TURBO', emoji: '\uD83D\uDD25', color: '#f59e0b', glow: 'rgba(245,158,11,0.3)' },
                5: { name: 'BOT', emoji: '\uD83E\uDD16', color: '#8b5cf6', glow: 'rgba(139,92,246,0.3)' },
                6: { name: 'AUTOMA\u00C7\u00C3O', emoji: '\u2699\uFE0F', color: '#ec4899', glow: 'rgba(236,72,153,0.3)' },
                7: { name: 'HACKER', emoji: '\uD83D\uDCBB', color: '#10b981', glow: 'rgba(16,185,129,0.3)' },
                8: { name: 'SENHOR', emoji: '\uD83D\uDC51', color: '#6366f1', glow: 'rgba(99,102,241,0.3)' },
                9: { name: 'OR\u00C1CULO', emoji: '\uD83D\uDD2E', color: '#f97316', glow: 'rgba(249,115,22,0.3)' },
                10: { name: 'LENDA', emoji: '\uD83C\uDF1F', color: '#fbbf24', glow: 'rgba(251,191,36,0.4)' }
            };

            const badge = levelBadges[level] || levelBadges[1];

            // Imagem do toast baseada no nível do usuário
            const toastImgBase = chrome.runtime.getURL('Nivel_Toast/');
            const levelImgMap = {
                1: '1 e 2 Pessoal.avif',
                2: '1 e 2 Pessoal.avif',
                3: '3 e 4 Bicicleta.avif',
                4: '3 e 4 Bicicleta.avif',
                5: '5 e 6 carro.avif',
                6: '5 e 6 carro.avif',
                7: '7 trem.avif',
                8: '8 avisao.avif',
                9: '9 jato.avif',
                10: '10 nave.avif'
            };
            const toastImg = toastImgBase + (levelImgMap[level] || 'T_1.avif');

            const themes = {
                success: { accent: '#10b981', accentLight: '#34d399' },
                warning: { accent: '#f59e0b', accentLight: '#fbbf24' },
                error: { accent: '#ef4444', accentLight: '#f87171' },
                info: { accent: '#3b82f6', accentLight: '#60a5fa' }
            };

            const theme = themes[type] || themes.info;
            const toastId = 'prompto-toast-' + Date.now();

            // Sistema de Stack: manter no máximo 3 toasts
            const existingToasts = this.shadowRoot.querySelectorAll('[id^="prompto-toast-"]');
            if (existingToasts.length >= 3) {
                // Remover o mais antigo
                existingToasts[0].classList.add('smt-exit');
                setTimeout(() => existingToasts[0].remove(), 400);
            }

            // Ajustar posição dos toasts existentes para criar stack
            existingToasts.forEach((t, i) => {
                const reverseIndex = existingToasts.length - 1 - i;
                t.style.transform = `translateY(-${(reverseIndex + 1) * 10}px) scale(${1 - (reverseIndex + 1) * 0.02})`;
                t.style.opacity = `${1 - (reverseIndex + 1) * 0.15}`;
            });

            const toast = document.createElement('div');
            toast.id = toastId;
            toast.innerHTML = `
                <div class="smt-bg"></div>
                <div class="smt-accent" style="background: linear-gradient(180deg, ${theme.accent}, ${theme.accentLight});"></div>
                <div class="smt-shine"></div>
                <div class="smt-progress" style="--duration: ${duration}ms;"></div>
                <div class="smt-body">
                    <div class="smt-icon" style="box-shadow: 0 0 20px ${theme.accent}40;">
                        <img src="${toastImg}" alt="" style="width: 100%; height: 100%; object-fit: contain; border-radius: 8px;" onerror="this.style.display='none'; this.parentElement.style.background='${theme.accent}'; this.parentElement.innerHTML='<svg width=\\'18\\' height=\\'18\\' viewBox=\\'0 0 24 24\\' fill=\\'none\\' stroke=\\'white\\' stroke-width=\\'2.5\\'><path d=\\'M20 6L9 17l-5-5\\'/></svg>';">
                    </div>
                    <div class="smt-content">
                        <div class="smt-message">${message}</div>
                        <div class="smt-meta">
                            <span class="smt-command">${command}</span>
                            ${xp > 0 ? `<span class="smt-xp">+${xp} XP</span>` : ''}
                            <span class="smt-badge" style="background: ${badge.color}20; color: ${badge.color}; border: 1px solid ${badge.color}40;">
                                <span class="smt-badge-emoji">${badge.emoji}</span>
                                Lv.${level} ${badge.name}
                            </span>
                        </div>
                    </div>
                    <div class="smt-close">\u00D7</div>
                </div>
                ${xp > 0 ? `<div class="smt-xp-bar"><div class="smt-xp-fill" style="background: linear-gradient(90deg, ${theme.accent}, ${badge.color}); width: ${Math.min(100, xp * 20)}%;"></div></div>` : ''}
            `;

            toast.className = 'smt-toast';

            // Swipe para fechar (mobile)
            let touchStartX = 0;
            let touchStartY = 0;
            toast.addEventListener('touchstart', (e) => {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });

            toast.addEventListener('touchmove', (e) => {
                const touchX = e.touches[0].clientX;
                const touchY = e.touches[0].clientY;
                const deltaX = touchX - touchStartX;
                const deltaY = touchY - touchStartY;

                // Swipe horizontal
                if (Math.abs(deltaX) > Math.abs(deltaY)) {
                    toast.style.transform = `translateX(${deltaX}px)`;
                    toast.style.opacity = `${1 - Math.abs(deltaX) / 200}`;
                }
            }, { passive: true });

            toast.addEventListener('touchend', (e) => {
                const touchX = e.changedTouches[0].clientX;
                const deltaX = touchX - touchStartX;

                if (Math.abs(deltaX) > 100) {
                    // Swipe suficiente para fechar
                    toast.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
                    toast.style.transform = `translateX(${deltaX > 0 ? 300 : -300}px)`;
                    toast.style.opacity = '0';
                    setTimeout(() => {
                        toast.remove();
                        this.restackToasts();
                    }, 300);
                } else {
                    // Voltar à posição original
                    toast.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
                    toast.style.transform = '';
                    toast.style.opacity = '';
                    setTimeout(() => {
                        toast.style.transition = '';
                    }, 300);
                }
            });

            // Fechar ao clicar no X
            toast.querySelector('.smt-close').addEventListener('click', (e) => {
                e.stopPropagation();
                toast.classList.add('smt-exit');
                setTimeout(() => {
                    toast.remove();
                    this.restackToasts();
                }, 400);
            });

            // Injetar estilos se ainda não existem
            if (!this.shadowRoot.querySelector('#smt-styles')) {
                const style = document.createElement('style');
                style.id = 'smt-styles';
                style.textContent = `
                    .smt-toast {
                        position: fixed;
                        bottom: 24px;
                        right: 24px;
                        width: 340px;
                        z-index: 2147483647;
                        border-radius: 16px;
                        overflow: hidden;
                        opacity: 0;
                        transform: translateY(16px) scale(0.97);
                        animation: smtEnter 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                        cursor: default;
                        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
                        -webkit-font-smoothing: antialiased;
                        transition: transform 0.3s ease, opacity 0.3s ease;
                        touch-action: pan-y;
                    }
                    .smt-toast.smt-exit {
                        animation: smtExit 0.4s cubic-bezier(0.7, 0, 0.84, 0) forwards;
                    }
                    .smt-bg {
                        position: absolute;
                        inset: 0;
                        background: linear-gradient(135deg, rgba(15, 15, 25, 0.97), rgba(20, 20, 35, 0.95));
                        backdrop-filter: blur(20px);
                        -webkit-backdrop-filter: blur(20px);
                        border: 1px solid rgba(255,255,255,0.08);
                        border-radius: 16px;
                    }
                    .smt-accent {
                        position: absolute;
                        left: 0;
                        top: 0;
                        bottom: 0;
                        width: 4px;
                        border-radius: 16px 0 0 16px;
                    }
                    .smt-shine {
                        position: absolute;
                        top: 0;
                        left: -100%;
                        width: 100%;
                        height: 100%;
                        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.04), transparent);
                        animation: smtShine 3s ease-in-out infinite;
                        pointer-events: none;
                    }
                    .smt-progress {
                        position: absolute;
                        bottom: 0;
                        left: 0;
                        height: 2px;
                        background: linear-gradient(90deg, var(--accent, #3b82f6), var(--accent-light, #60a5fa));
                        animation: smtProgress var(--duration) linear forwards;
                        border-radius: 0 0 0 16px;
                    }
                    .smt-body {
                        position: relative;
                        display: flex;
                        align-items: flex-start;
                        gap: 12px;
                        padding: 14px 16px 14px 18px;
                    }
                    .smt-icon {
                        flex-shrink: 0;
                        width: 40px;
                        height: 40px;
                        border-radius: 10px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        overflow: hidden;
                        font-size: 16px;
                        color: #fff;
                    }
                    .smt-content {
                        flex: 1;
                        min-width: 0;
                    }
                    .smt-message {
                        font-size: 13px;
                        font-weight: 600;
                        color: #f0f0f5;
                        line-height: 1.4;
                        letter-spacing: -0.01em;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                    }
                    .smt-meta {
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        margin-top: 6px;
                        flex-wrap: wrap;
                    }
                    .smt-command {
                        font-size: 10px;
                        font-weight: 600;
                        color: rgba(255,255,255,0.5);
                        background: rgba(255,255,255,0.06);
                        padding: 2px 8px;
                        border-radius: 6px;
                        letter-spacing: 0.5px;
                        font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
                    }
                    .smt-xp {
                        font-size: 11px;
                        font-weight: 700;
                        color: #fbbf24;
                        text-shadow: 0 0 10px rgba(251,191,36,0.4);
                        animation: smtXpPop 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.3s both;
                    }
                    .smt-badge {
                        font-size: 10px;
                        font-weight: 700;
                        padding: 2px 8px;
                        border-radius: 20px;
                        display: inline-flex;
                        align-items: center;
                        gap: 3px;
                        letter-spacing: 0.3px;
                        text-transform: uppercase;
                    }
                    .smt-badge-emoji {
                        font-size: 11px;
                    }
                    .smt-close {
                        flex-shrink: 0;
                        width: 20px;
                        height: 20px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        color: rgba(255,255,255,0.25);
                        font-size: 16px;
                        cursor: pointer;
                        border-radius: 6px;
                        transition: 0.15s ease;
                        transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                        margin-top: -2px;
                    }
                    .smt-close:hover {
                        color: rgba(255,255,255,0.7);
                        background: rgba(255,255,255,0.08);
                    }
                    .smt-xp-bar {
                        position: relative;
                        height: 3px;
                        background: rgba(255,255,255,0.05);
                        border-radius: 0 0 16px 16px;
                        overflow: hidden;
                        margin-bottom: 2px;
                    }
                    .smt-xp-fill {
                        height: 100%;
                        border-radius: 0 2px 2px 0;
                        animation: smtBarFill 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.2s both;
                        box-shadow: 0 0 8px currentColor;
                    }
                    @keyframes smtEnter {
                        from { opacity: 0; transform: translateY(16px) scale(0.97); }
                        to   { opacity: 1; transform: translateY(0) scale(1); }
                    }
                    @keyframes smtExit {
                        from { opacity: 1; transform: translateY(0) scale(1); }
                        to   { opacity: 0; transform: translateY(-8px) scale(0.97); }
                    }
                    @keyframes smtShine {
                        0%, 100% { left: -100%; }
                        50%      { left: 100%; }
                    }
                    @keyframes smtXpPop {
                        from { opacity: 0; transform: scale(0.5) translateY(4px); }
                        to   { opacity: 1; transform: scale(1) translateY(0); }
                    }
                    @keyframes smtBarFill {
                        from { width: 0% !important; }
                    }
                    @keyframes smtProgress {
                        from { width: 100%; }
                        to { width: 0%; }
                    }
                `;
                this.shadowRoot.appendChild(style);
            }

            this.shadowRoot.appendChild(toast);
            console.log('🎯 Toast adicionado ao Shadow DOM');

            // Auto-remover
            const autoRemoveTimeout = setTimeout(() => {
                if (toast.parentNode) {
                    toast.classList.add('smt-exit');
                    setTimeout(() => {
                        toast.remove();
                        this.restackToasts();
                    }, 400);
                }
            }, duration);

            // Pausar progresso ao hover
            toast.addEventListener('mouseenter', () => {
                const progress = toast.querySelector('.smt-progress');
                if (progress) progress.style.animationPlayState = 'paused';
            });

            toast.addEventListener('mouseleave', () => {
                const progress = toast.querySelector('.smt-progress');
                if (progress) progress.style.animationPlayState = 'running';
            });
        }

        // Reposicionar toasts após remoção
        restackToasts() {
            const toasts = this.shadowRoot.querySelectorAll('[id^="prompto-toast-"]');
            toasts.forEach((t, i) => {
                const reverseIndex = toasts.length - 1 - i;
                t.style.transform = `translateY(-${reverseIndex * 10}px) scale(${1 - reverseIndex * 0.02})`;
                t.style.opacity = `${1 - reverseIndex * 0.15}`;
            });
        }

        // Balão mini de XP para uso no popup (clean e discreto)
        showMiniXPPopup(xp = 1) {
            console.log('🎯 showMiniXPPopup: +' + xp + ' XP');
            this.ensureShadowRoot();

            const popupId = 'prompto-mini-xp-' + Date.now();

            // Remover popup anterior se existir
            const prev = this.shadowRoot.querySelector('[id^="prompto-mini-xp-"]');
            if (prev) {
                prev.classList.add('mini-exit');
                setTimeout(() => prev.remove(), 300);
            }

            const popup = document.createElement('div');
            popup.id = popupId;
            popup.className = 'prompto-mini-xp';
            popup.innerHTML = `
                <span class="mini-xp-icon">+</span>
                <span class="mini-xp-value">${xp}</span>
            `;

            // Injetar estilos se ainda não existem
            if (!this.shadowRoot.querySelector('#mini-xp-styles')) {
                const style = document.createElement('style');
                style.id = 'mini-xp-styles';
                style.textContent = `
                    .prompto-mini-xp {
                        position: fixed;
                        bottom: 16px;
                        right: 16px;
                        background: linear-gradient(135deg, rgba(251, 191, 36, 0.95), rgba(245, 158, 11, 0.95));
                        color: #1a1a2e;
                        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                        font-weight: 800;
                        font-size: 14px;
                        padding: 8px 14px;
                        border-radius: 20px;
                        box-shadow: 0 4px 20px rgba(251, 191, 36, 0.4), 0 0 0 1px rgba(255,255,255,0.2) inset;
                        z-index: 2147483647;
                        display: flex;
                        align-items: center;
                        gap: 2px;
                        animation: miniXpEnter 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                        cursor: default;
                        user-select: none;
                        -webkit-font-smoothing: antialiased;
                    }
                    .prompto-mini-xp.mini-exit {
                        animation: miniXpExit 0.3s cubic-bezier(0.7, 0, 0.84, 0) forwards;
                    }
                    .prompto-mini-xp .mini-xp-icon {
                        font-size: 12px;
                        opacity: 0.8;
                        margin-top: -1px;
                    }
                    .prompto-mini-xp .mini-xp-value {
                        font-size: 16px;
                        letter-spacing: -0.5px;
                    }
                    @keyframes miniXpEnter {
                        0% {
                            opacity: 0;
                            transform: translateY(10px) scale(0.8);
                        }
                        50% {
                            transform: translateY(-4px) scale(1.05);
                        }
                        100% {
                            opacity: 1;
                            transform: translateY(0) scale(1);
                        }
                    }
                    @keyframes miniXpExit {
                        from {
                            opacity: 1;
                            transform: translateY(0) scale(1);
                        }
                        to {
                            opacity: 0;
                            transform: translateY(-10px) scale(0.9);
                        }
                    }
                `;
                this.shadowRoot.appendChild(style);
            }

            this.shadowRoot.appendChild(popup);
            console.log('🎯 Mini XP popup adicionado');

            // Auto-remover após 2 segundos
            setTimeout(() => {
                if (popup.parentNode) {
                    popup.classList.add('mini-exit');
                    setTimeout(() => popup.remove(), 300);
                }
            }, 2000);
        }

        getCursorPositionInContentEditable(element, range) {
            try {
                if (!element || !range) return 0;

                // Modo Ultra-Robusto: Usa TreeWalker para contar caracteres e BRs de forma auditável
                const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
                    acceptNode(node) {
                        if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
                        if (node.nodeName === 'BR') return NodeFilter.FILTER_ACCEPT;
                        return NodeFilter.FILTER_SKIP;
                    }
                });

                let charCount = 0;
                while (walker.nextNode()) {
                    const node = walker.currentNode;
                    if (node === range.startContainer) {
                        return charCount + range.startOffset;
                    }
                    if (node.nodeType === Node.TEXT_NODE) {
                        charCount += node.textContent.length;
                    } else {
                        charCount += 1; // BR conta como 1 char
                    }
                }
                return charCount;
            } catch (error) {
                console.error('Erro ao obter posição do cursor em contentEditable:', error);
                return 0;
            }
        }

        /**
         * Extrai o texto e a posição do cursor de um contentEditable de forma
         * CONSISTENTE (mesma base de contagem). Erro critico anterior: usávamos
         * element.textContent (contagem de texto) junto com getCursorPositionInContentEditable
         * (que conta <br> como +1) — desalinhando o cursor do limite da string e
         * impedindo o auto-expand no Gmail (editor fragmentado).
         * Também sobe até o root contenteditable para não perder nós irmãos quando
         * o e.target do input é um nó filho aninhado.
         * @param {Element} element - elemento contenteditable (ou descendente)
         * @param {Range} range - seleção atual do cursor
         * @returns {{text: string, caret: number, root: Element}}
         */
        getContentEditableTextState(element, range) {
            try {
                if (!element || !range) return { text: element ? element.textContent : '', caret: 0, root: element };

                // Sobe até o ROOT contenteditable (mais externo) para injetar a expansão
                // no nó correto, mesmo que o evento de input tenha vindo de um descendente.
                let root = element;
                while (root.parentElement && root.parentElement.isContentEditable) {
                    root = root.parentElement;
                }

                const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
                    acceptNode(node) {
                        if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
                        if (node.nodeName === 'BR') return NodeFilter.FILTER_ACCEPT;
                        return NodeFilter.FILTER_SKIP;
                    }
                });

                let text = '';
                let caret = -1;
                while (walker.nextNode()) {
                    const node = walker.currentNode;
                    let piece;
                    if (node.nodeType === Node.TEXT_NODE) {
                        piece = node.textContent;
                    } else {
                        piece = '\n'; // BR vira marcador de 1 char, para casar com a contagem
                    }
                    if (node === range.startContainer) {
                        caret = text.length + range.startOffset;
                        text += piece;
                        break;
                    }
                    text += piece;
                }
                if (caret === -1) caret = text.length;
                return { text, caret, root };
            } catch (error) {
                return { text: element ? element.textContent : '', caret: 0, root: element };
            }
        }

        setCursorPositionInContentEditable(element, charCount) {
            try {
                if (!element) return;
                const range = document.createRange();
                const sel = window.getSelection();

                let charIndex = 0;
                let found = false;

                function traverseNodes(node) {
                    if (found) return;

                    if (node.nodeType === Node.TEXT_NODE) {
                        const nodeLength = node.textContent.length;
                        if (charIndex + nodeLength >= charCount) {
                            range.setStart(node, charCount - charIndex);
                            range.collapse(true);
                            sel.removeAllRanges();
                            sel.addRange(range);
                            found = true;
                            return;
                        }
                        charIndex += nodeLength;
                    } else if (node.nodeName === 'BR') {
                        if (charIndex + 1 >= charCount) {
                            range.setStartAfter(node);
                            range.collapse(true);
                            sel.removeAllRanges();
                            sel.addRange(range);
                            found = true;
                            return;
                        }
                        charIndex += 1;
                    } else if (node.nodeType === Node.ELEMENT_NODE) {
                        for (let i = 0; i < node.childNodes.length; i++) {
                            traverseNodes(node.childNodes[i]);
                            if (found) return;
                        }
                    }
                }
                traverseNodes(element);

                if (!found) {
                    range.selectNodeContents(element);
                    range.collapse(false);
                    sel.removeAllRanges();
                    sel.addRange(range);
                }

            } catch (e) {
                console.warn('Erro ao definir cursor em contentEditable:', e);
            }
        }

        setCursorAfterText(element, textLength) {
            this.setCursorPositionInContentEditable(element, textLength);
        }

        dispatchEvents(element) {
            const events = ['input', 'change', 'keyup'];
            events.forEach(eventType => {
                try {
                    element.dispatchEvent(new Event(eventType, { bubbles: true }));
                } catch (e) {
                    console.warn(`Erro ao disparar evento ${eventType}:`, e);
                }
            });
        }

        isTextInput(element) {
            if (!element) return false;

            // Nunca considera elementos dentro do nosso Shadow DOM como inputs válidos para expansão
            if (this.shadowRoot && this.shadowRoot.contains(element)) return false;
            if (element.closest?.('#prompto-shadow-host')) return false;

            const tagName = element.tagName.toLowerCase();
            const inputTypes = ['text', 'email', 'password', 'search', 'url', 'tel'];

            if (tagName === 'textarea' ||
                (tagName === 'input' && inputTypes.includes(element.type))) {
                return true;
            }

            if (this.isContentEditable(element)) {
                return true;
            }

            if (element.getAttribute('role') === 'textbox') {
                return true;
            }

            const commonClasses = [
                'editable', 'compose', 'editor', 'input', 'textarea',
                'Am Al editable LW-avf tS-tW',
                'dO bAo _n_h',
                'elementToProof',
                'js-compose-text',
                'notranslate public-DraftEditor-content'
            ];

            const className = element.className || '';

            if (typeof className !== 'string') {
                if (element.classList) {
                    if (commonClasses.some(cls => element.classList.contains(cls))) {
                        return true;
                    }
                } else {
                    const classNameString = String(className);
                    if (commonClasses.some(cls => classNameString.includes(cls))) {
                        return true;
                    }
                }
            } else {
                if (commonClasses.some(cls => className.includes(cls))) {
                    return true;
                }
            }

            const id = element.id || '';
            const commonIds = ['compose', 'editor', 'message', 'content'];
            if (commonIds.some(idPart => id.includes(idPart))) {
                return true;
            }

            let parent = element.parentElement;
            for (let i = 0; i < 3 && parent; i++) {
                if (parent.className) {
                    const parentClassName = typeof parent.className === 'string' ? parent.className : String(parent.className);
                    if (commonClasses.some(cls => parentClassName.includes(cls))) {
                        return true;
                    }
                }
                parent = parent.parentElement;
            }

            return false;
        }

        // REMOVED: setupMutationObserver() — its MutationObserver only logged
        // detected inputs and had no side effects beyond console.log.
        // Deleted to reduce overhead of observing the entire DOM subtree.

        showExpansionFeedback(trigger, expandedContent) {
            // Usar o novo sistema Speed Master Toast
            const level = this.level || this.calculateLevel(this.charsSaved || 0);

            // Calcular XP baseado em caracteres economizados
            const savedChars = Math.max(0, expandedContent.length - trigger.length);
            const xp = Math.min(5, Math.round(savedChars / 20));

            this.showToast(`Expansao: ${trigger}`, 'success', 4000, xp, '/trigger');
        }

        showLevelUpCelebration(level, name, message) {
            this.ensureShadowRoot();

            const overlay = document.createElement('div');
            overlay.id = 'prompto-level-up-overlay';
            overlay.style.cssText = `
                position: fixed;
                inset: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                background: rgba(5, 5, 10, 0.85);
                backdrop-filter: blur(8px);
                z-index: 1000002;
                opacity: 0;
                transition: opacity 0.5s ease;
                pointer-events: auto;
            `;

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

            overlay.innerHTML = `
                <div class="premium-level-card" style="
                    position: relative;
                    background: linear-gradient(135deg, oklch(25% 0.04 260 / 0.9), oklch(15% 0.03 260 / 0.95));
                    backdrop-filter: blur(25px) saturate(180%);
                    border: 1px solid rgba(255, 255, 255, 0.15);
                    border-radius: 32px;
                    width: 90%;
                    max-width: 420px;
                    padding: 48px 32px;
                    text-align: center;
                    box-shadow: 0 40px 100px -20px rgba(0,0,0,0.8), 0 0 40px ${glowColor};
                    transform: scale(0.8) translateY(20px);
                    transition: 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
                    transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                    color: white;
                ">
                    <!-- Top Light Beam -->
                    <div style="position: absolute; top: -100px; left: 50%; transform: translateX(-50%); width: 200px; height: 200px; background: ${accentColor}; filter: blur(80px); opacity: 0.3; pointer-events: none;"></div>

                <!-- Level Badge Hub -->
                <div style="position: relative; margin-bottom: 32px; display: inline-block;">
                    ${this.getLevelVisual(level)}
                </div>

                <h2 style="
                    font-family: var(--font-display);
                    font-size: 14px;
                    letter-spacing: 4px;
                    text-transform: uppercase;
                    color: ${accentColor};
                    margin-bottom: 4px;
                    font-weight: 800;
                    text-shadow: 0 0 15px ${glowColor};
                    margin-top: 0;
                ">
                    🚀 LEVEL UP
                </h2>

                <div style="font-size: 11px; color: ${accentColor}; opacity: 0.8; margin-bottom: 15px; font-weight: 700; font-family: 'Outfit';">
                    ${level === 10 ? '👑 STATUS: LENDA' : `PROGRESSO RUMO AO NÍVEL ${level + 1}`}
                </div>

                    <div style="
                        font-family: var(--font-display);
                        font-size: 32px;
                        font-weight: 900;
                        margin-bottom: 20px;
                        background: linear-gradient(to bottom, #fff, #aaa);
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                    ">
                        ${name}
                    </div>

                    <p style="
                        font-size: 15px;
                        color: rgba(255, 255, 255, 0.7);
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
                        font-family: var(--font-display);
                        font-size: 16px;
                        cursor: pointer;
                        transition: 0.3s ease;
                        transition-property: color, background-color, border-color, box-shadow, transform, opacity, filter, fill, stroke;
                        box-shadow: 0 10px 25px -5px ${glowColor};
                        position: relative;
                        overflow: hidden;
                    ">
                        OK! 🚀
                    </button>

                    <!-- Floating Particles -->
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
                    .confetti-dot {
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

            this.shadowRoot.appendChild(overlay);

            // Trigger animations
            setTimeout(() => {
                overlay.style.opacity = '1';
                overlay.querySelector('.premium-level-card').classList.add('show');
            }, 50);

            // Add particles
            const container = overlay.querySelector('#confetti-container');
            const particlesColors = level >= 9 ? ['#FFD700', '#FFF', '#C0C0C0'] : ['#20C997', '#007BFF', '#FFD700', '#FF4757', '#A55EEA'];

            for (let i = 0; i < 60; i++) {
                const p = document.createElement('div');
                const isStar = Math.random() > 0.7;
                p.className = isStar ? 'confetti-star' : 'confetti-dot';
                p.style.left = Math.random() * 100 + '%';
                p.style.background = particlesColors[Math.floor(Math.random() * particlesColors.length)];
                p.style.animationDuration = (Math.random() * 2 + 2) + 's';
                p.style.animationDelay = (Math.random() * 1.5) + 's';
                const size = (Math.random() * 6 + 4) + 'px';
                p.style.width = size;
                p.style.height = size;
                container.appendChild(p);
            }

            const handleClose = () => {
                overlay.style.opacity = '0';
                overlay.querySelector('.premium-level-card').style.transform = 'scale(0.9) translateY(-20px)';
                setTimeout(() => overlay.remove(), 500);
            };

            overlay.querySelector('#levelUpCloseBtn').addEventListener('click', handleClose);
            overlay.onclick = (e) => { if (e.target === overlay) handleClose(); };
        }

        calculateLevel(charsSaved) {
            const thresholds = [0, 3000, 9000, 18000, 54000, 144000, 432000, 1296000, 3024000, 12960000];
            let level = 1;
            for (let i = thresholds.length - 1; i >= 0; i--) {
                if (charsSaved >= thresholds[i]) {
                    level = i + 1;
                    break;
                }
            }
            return level;
        }

        getLevelVisual(level) {
            const accentColor = level >= 9 ? 'oklch(80% 0.22 85)' : 'var(--primary, #20C997)';

            // Desenhos divertidos para cada estágio (Agora .avif)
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
    }

    const initTextExpander = () => {
        if (window.textExpanderInstance || window.PromptInitializing) {
            if (window.textExpanderInstance) {
                window.textExpanderInstance.loadSnippets();
            }
            return;
        }

        window.PromptInitializing = true;

        try {
            window.textExpanderInstance = new TextExpander();
            console.log('🚀 Prompto otimizado iniciado!');
        } catch (error) {
            console.error('❌ Erro ao inicializar Prompto:', error);
            window.PromptInitializing = false;
        } finally {
            window.PromptInitializing = false;
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTextExpander);
    } else {
        initTextExpander();
    }

    let lastUrl = location.href;

    const checkUrlChange = () => {
        const url = location.href;
        if (url !== lastUrl) {
            lastUrl = url;
            setTimeout(initTextExpander, 500);
        }
    };

    window.addEventListener('popstate', checkUrlChange);
    window.addEventListener('hashchange', checkUrlChange);

    // Low-frequency polling for SPA navigations that pushState without
    // triggering popstate/hashchange (e.g. History API, Angular, Vue Router).
    const urlCheckInterval = setInterval(checkUrlChange, 1000);

    // Clean up the interval when the page is being unloaded to avoid
    // leaked timers in the background tab pool.
    // (Só pagehide: o Chrome bloqueia 'unload' por Permissions-Policy em vários
    // sites — ex.: expert.hcm.adp.com — e pagehide cobre bfcache também.)
    window.addEventListener('pagehide', () => clearInterval(urlCheckInterval));

})();

