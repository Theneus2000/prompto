/**
 * ⚡ TEXT EXPANDER - Módulo Principal
 * Coordena expansão de texto, variáveis, forms e UI
 * @version 1.26.0
 */

class TextExpander {
    constructor() {
        // Estado
        this.snippets = {};
        this.isEnabled = true;
        this.formattingEnabled = true;
        this.debugMode = false;

        // Buffer de digitação
        this.typingBuffer = '';
        this.maxBufferLength = 50;
        this.bufferTimeout = null;

        // Componentes
        this.shadowRoot = null;
        this.variableProcessor = null;
        this.formManager = null;
        this.pickerUI = null;

        // Contexto
        this.currentElement = null;
        this.currentRange = null;
        this.isExpanding = false;

        // Configurações
        this.geminiApiKey = '';
        this.geminiModel = 'gemini-1.5-flash';
        this.currentTheme = 'dark';
    }

    /**
     * Inicializa o expander
     */
    async init() {
        await this.createShadowDOM();
        await this.loadSnippets();
        this.setupEventListeners();
        this.setupMutationObserver();

        if (this.debugMode) {
            console.log('🚀 Prompto TextExpander inicializado!');
        }
    }

    /**
     * Cria Shadow DOM para isolamento
     */
    async createShadowDOM() {
        const host = document.createElement('div');
        host.id = 'prompto-host';
        host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:99999;';

        document.body.appendChild(host);
        this.shadowRoot = host.attachShadow({ mode: 'open' });

        // Estilos base do shadow DOM
        const style = document.createElement('style');
        style.textContent = `
            :host {
                all: initial;
            }

            :host * {
                box-sizing: border-box;
            }
        `;
        this.shadowRoot.appendChild(style);

        // Inicializar módulos
        if (typeof VariableProcessor !== 'undefined') {
            this.variableProcessor = new VariableProcessor();
        }
        if (typeof FormManager !== 'undefined') {
            this.formManager = new FormManager(this.shadowRoot);
        }
    }

    /**
     * Carrega snippets do storage
     */
    async loadSnippets() {
        try {
            const data = await chrome.storage.local.get([
                'snippets', 'isEnabled', 'formattingEnabled',
                'geminiApiKey', 'geminiModel', 'theme'
            ]);

            this.snippets = this.decompressSnippets(data.snippets || this.getDefaultSnippets());
            this.isEnabled = data.isEnabled !== false;
            this.formattingEnabled = data.formattingEnabled !== false;
            this.geminiApiKey = data.geminiApiKey || '';
            this.geminiModel = data.geminiModel || 'gemini-1.5-flash';
            this.currentTheme = data.theme || 'dark';

        } catch (error) {
            console.error('Erro ao carregar snippets:', error);
            this.snippets = this.getDefaultSnippets();
        }
    }

    /**
     * Retorna snippets padrão
     */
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
            },
            '/prazo': {
                expansion: 'Prazo de entrega: {{datecalc:input|+14|dias}}',
                group: '⚙️ Utilitários'
            },
            '/vencimento': {
                expansion: 'Data de vencimento: {{datecalc:input|+1|meses}}',
                group: '⚙️ Utilitários'
            }
        };
    }

    /**
     * Configura event listeners
     */
    setupEventListeners() {
        // Eventos de teclado
        document.addEventListener('keydown', (e) => this.handleKeyDown(e), true);
        document.addEventListener('keyup', (e) => this.handleKeyUp(e), true);
        document.addEventListener('input', (e) => this.handleInput(e), true);
        document.addEventListener('focusin', (e) => this.handleFocusIn(e), true);

        // Atalho para picker
        document.addEventListener('keydown', (e) => {
            if (e.shiftKey && e.ctrlKey && e.code === 'Space') {
                e.preventDefault();
                this.showQuickPicker();
            }
        }, true);

        // Mensagens do background
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            this.handleMessage(request, sender, sendResponse);
            return true;
        });
    }

    /**
     * Observa mudanças no DOM
     */
    setupMutationObserver() {
        const observer = new MutationObserver((mutations) => {
            // Re-injectar em novos campos de texto se necessário
            for (const mutation of mutations) {
                if (mutation.type === 'childList') {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            this.scanForTextInputs(node);
                        }
                    }
                }
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    /**
     * Escaneia por inputs de texto
     */
    scanForTextInputs(root) {
        // Implementação para detectar novos campos dinâmicos
        // Usado por frameworks como React/Vue que criam elementos dinamicamente
    }

    /**
     * Handler de keydown
     */
    handleKeyDown(e) {
        if (!this.isEnabled || this.isExpanding) return;

        // Picker visível - delegar para ele
        if (this.pickerUI?.isVisible()) {
            this.pickerUI.handleKeyDown(e);
            return;
        }

        // Tab para expandir
        if (e.key === 'Tab') {
            const match = this.findMatch(this.typingBuffer);
            if (match) {
                e.preventDefault();
                this.expand(match.trigger, match.data);
            }
        }
    }

    /**
     * Handler de keyup
     */
    handleKeyUp(e) {
        if (!this.isEnabled) return;

        // Limpar buffer após timeout
        clearTimeout(this.bufferTimeout);
        this.bufferTimeout = setTimeout(() => {
            this.typingBuffer = '';
        }, 2000);
    }

    /**
     * Handler de input
     */
    handleInput(e) {
        if (!this.isEnabled || this.isExpanding) return;

        const target = e.target;
        if (!this.isTextInput(target)) return;

        // Atualizar buffer
        const char = e.data || '';
        if (char) {
            this.typingBuffer += char;
            if (this.typingBuffer.length > this.maxBufferLength) {
                this.typingBuffer = this.typingBuffer.slice(-this.maxBufferLength);
            }
        }

        // Verificar se deve mostrar picker
        if (this.typingBuffer.startsWith('/') && this.typingBuffer.length > 1) {
            this.maybeShowPicker(target);
        }

        this.currentElement = target;
    }

    /**
     * Handler de focus
     */
    handleFocusIn(e) {
        if (this.isTextInput(e.target)) {
            this.currentElement = e.target;
        }
    }

    /**
     * Verifica se é um input de texto
     */
    isTextInput(element) {
        if (!element) return false;

        const tag = element.tagName?.toLowerCase();
        const type = element.type?.toLowerCase();

        // Input de texto
        if (tag === 'input') {
            return ['text', 'email', 'search', 'url', 'tel'].includes(type);
        }

        // Textarea
        if (tag === 'textarea') return true;

        // Content editable
        if (element.isContentEditable) return true;

        // Gmail e outros editores ricos
        if (element.getAttribute('role') === 'textbox') return true;
        if (element.classList?.contains('editable')) return true;

        return false;
    }

    /**
     * Encontra match no buffer
     */
    findMatch(buffer) {
        // Procurar pelo trigger mais longo que corresponda
        let bestMatch = null;
        let bestLength = 0;

        for (const [trigger, data] of Object.entries(this.snippets)) {
            if (buffer.endsWith(trigger) && trigger.length > bestLength) {
                bestMatch = { trigger, data };
                bestLength = trigger.length;
            }
        }

        return bestMatch;
    }

    /**
     * Mostra picker se apropriado
     */
    maybeShowPicker(element) {
        // Debounce para não ficar piscando
        if (this.pickerDebounce) return;
        this.pickerDebounce = true;

        setTimeout(() => {
            this.pickerDebounce = false;
        }, 100);

        // Criar picker se não existir
        if (!this.pickerUI && typeof PickerUI !== 'undefined') {
            this.pickerUI = new PickerUI(this.shadowRoot, {
                onSelect: (trigger, data) => {
                    this.expand(trigger, data);
                },
                onCancel: () => {
                    this.typingBuffer = '';
                }
            });
        }

        if (!this.pickerUI?.isVisible()) {
            const rect = this.getCaretRect(element);
            const filter = this.typingBuffer.slice(1); // Remove o /
            this.pickerUI.show(rect.x, rect.y + 20, this.snippets, filter);
        }
    }

    /**
     * Mostra picker rápido (atalho Ctrl+Shift+Space)
     */
    showQuickPicker() {
        const element = document.activeElement;
        if (!this.isTextInput(element)) return;

        if (!this.pickerUI && typeof PickerUI !== 'undefined') {
            this.pickerUI = new PickerUI(this.shadowRoot, {
                onSelect: (trigger, data) => {
                    this.expand(trigger, data);
                },
                onCancel: () => { }
            });
        }

        const rect = this.getCaretRect(element);
        this.pickerUI.show(rect.x, rect.y + 20, this.snippets, '');
    }

    /**
     * Obtém posição do cursor
     */
    getCaretRect(element) {
        // Para contentEditable
        if (element.isContentEditable) {
            const selection = window.getSelection();
            if (selection.rangeCount > 0) {
                return selection.getRangeAt(0).getBoundingClientRect();
            }
        }

        // Para inputs normais
        if (element.selectionStart !== undefined) {
            // Criar mirror element para calcular posição
            return this.getInputCaretRect(element);
        }

        // Fallback
        return element.getBoundingClientRect();
    }

    /**
     * Calcula posição do cursor em input
     */
    getInputCaretRect(input) {
        const rect = input.getBoundingClientRect();

        // Estimativa baseada no texto antes do cursor
        const textBeforeCaret = input.value.substring(0, input.selectionStart);
        const lines = textBeforeCaret.split('\n');
        const currentLine = lines[lines.length - 1];

        // Criar elemento temporário para medir
        const span = document.createElement('span');
        span.style.cssText = window.getComputedStyle(input);
        span.style.position = 'absolute';
        span.style.visibility = 'hidden';
        span.style.whiteSpace = 'pre';
        span.textContent = currentLine;

        document.body.appendChild(span);
        const width = span.offsetWidth;
        document.body.removeChild(span);

        return {
            x: rect.left + Math.min(width, rect.width),
            y: rect.top + (lines.length - 1) * parseInt(getComputedStyle(input).lineHeight || 20)
        };
    }

    /**
     * Expande um snippet
     */
    async expand(trigger, data) {
        if (this.isExpanding) return;
        this.isExpanding = true;

        try {
            const element = this.currentElement || document.activeElement;
            if (!this.isTextInput(element)) {
                this.isExpanding = false;
                return;
            }

            // Verificar se tem formulários
            if (this.formManager?.hasFormFields(data.expansion)) {
                const { fields, processedText } = this.formManager.parseFormFields(data.expansion);

                this.formManager.showForm(trigger, fields, async (formData) => {
                    let text = processedText;

                    // Substituir valores do formulário
                    for (const [key, value] of Object.entries(formData)) {
                        text = text.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
                    }

                    // Processar variáveis restantes
                    text = await this.processVariables(text, element);

                    this.insertText(element, trigger, text);
                    this.isExpanding = false;
                }, () => {
                    this.isExpanding = false;
                });

                return;
            }

            // Processar variáveis
            let text = await this.processVariables(data.expansion, element);

            // Inserir texto
            this.insertText(element, trigger, text);

            // Atualizar estatísticas
            this.updateStats(trigger, text.length - trigger.length);

        } catch (error) {
            console.error('Erro na expansão:', error);
        } finally {
            this.typingBuffer = '';
            this.isExpanding = false;
        }
    }

    /**
     * Processa variáveis no texto
     */
    async processVariables(text, element) {
        if (!this.variableProcessor) {
            return text;
        }

        const context = {
            element,
            geminiApiKey: this.geminiApiKey,
            geminiModel: this.geminiModel,
            userEmail: '',
            userName: ''
        };

        return await this.variableProcessor.process(text, context);
    }

    /**
     * Insere texto no elemento
     */
    insertText(element, trigger, text) {
        // Content editable (Gmail, etc)
        if (element.isContentEditable) {
            this.insertIntoContentEditable(element, trigger, text);
            return;
        }

        // Input/textarea normal
        this.insertIntoInput(element, trigger, text);
    }

    /**
     * Insere em contentEditable
     */
    insertIntoContentEditable(element, trigger, text) {
        const selection = window.getSelection();
        if (!selection.rangeCount) return;

        const range = selection.getRangeAt(0);

        // Encontrar e remover o trigger
        const textNode = range.startContainer;
        if (textNode.nodeType === Node.TEXT_NODE) {
            const content = textNode.textContent;
            const triggerIndex = content.lastIndexOf(trigger);

            if (triggerIndex !== -1) {
                // Remover trigger
                const before = content.substring(0, triggerIndex);
                const after = content.substring(triggerIndex + trigger.length);

                textNode.textContent = before + after;

                // Inserir novo texto formatado
                range.setStart(textNode, triggerIndex);
                range.setEnd(textNode, triggerIndex);

                if (this.formattingEnabled && text.includes('<')) {
                    // Inserir como HTML
                    const fragment = range.createContextualFragment(text);
                    range.insertNode(fragment);
                } else {
                    // Inserir como texto
                    textNode.textContent = before + text + after;
                }

                // Mover cursor para o final
                range.collapse(false);
                selection.removeAllRanges();
                selection.addRange(range);
            }
        }
    }

    /**
     * Insere em input/textarea
     */
    insertIntoInput(input, trigger, text) {
        const start = input.selectionStart || 0;
        const end = input.selectionEnd || 0;
        const value = input.value;

        // Encontrar trigger antes do cursor
        const beforeCursor = value.substring(0, start);
        const triggerIndex = beforeCursor.lastIndexOf(trigger);

        if (triggerIndex === -1) return;

        // Construir novo valor
        const before = value.substring(0, triggerIndex);
        const after = value.substring(end);

        // Strip HTML se não suportado
        let cleanText = text;
        if (!this.formattingEnabled || !input.dataset.allowHtml) {
            cleanText = text.replace(/<[^>]*>/g, '');
        }

        input.value = before + cleanText + after;

        // Posicionar cursor
        const newCursor = triggerIndex + cleanText.length;
        input.setSelectionRange(newCursor, newCursor);

        // Disparar eventos
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
    }

    /**
     * Atualiza estatísticas
     */
    async updateStats(trigger, charsSaved) {
        try {
            const data = await chrome.storage.local.get(['expansionCount', 'charsSaved', 'dailyStats']);

            const newCount = (data.expansionCount || 0) + 1;
            const newChars = (data.charsSaved || 0) + charsSaved;

            await chrome.storage.local.set({
                expansionCount: newCount,
                charsSaved: newChars
            });

            // Notificar background
            chrome.runtime.sendMessage({
                action: 'incrementExpansion',
                charsSaved: charsSaved
            });

        } catch (error) {
            console.error('Erro ao atualizar stats:', error);
        }
    }

    /**
     * Handler de mensagens
     */
    handleMessage(request, sender, sendResponse) {
        switch (request.action) {
            case 'toggleExpander':
                this.isEnabled = request.enabled;
                sendResponse({ success: true });
                break;
            case 'toggleFormatting':
                this.formattingEnabled = request.enabled;
                sendResponse({ success: true });
                break;
            case 'reloadSnippets':
                this.loadSnippets();
                sendResponse({ success: true });
                break;
            case 'openCaptureModal':
                // Abrir modal para capturar seleção
                sendResponse({ success: true });
                break;
            default:
                sendResponse({ error: 'Ação desconhecida' });
        }
    }

    /**
     * Descomprime snippets
     */
    decompressSnippets(rawSnippets) {
        const decompressed = {};

        for (const [trigger, value] of Object.entries(rawSnippets)) {
            if (!value) continue;

            if (typeof value === 'object' && value.e !== undefined) {
                decompressed[trigger] = {
                    expansion: value.e,
                    group: value.g || 'Geral',
                    type: value.t || 'text',
                    usage: value.u || 0,
                    pinned: value.p || false
                };
            } else if (typeof value === 'string') {
                decompressed[trigger] = {
                    expansion: value,
                    group: 'Geral',
                    type: 'text',
                    usage: 0,
                    pinned: false
                };
            } else if (typeof value === 'object' && value.expansion) {
                decompressed[trigger] = value;
            }
        }

        return decompressed;
    }
}

// Exportar
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TextExpander;
} else {
    window.TextExpander = TextExpander;
}
