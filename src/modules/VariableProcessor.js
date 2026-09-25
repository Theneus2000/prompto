/**
 * 🧠 PROCESSADOR DE VARIÁVEIS
 * Processa todas as variáveis dinâmicas do Prompto
 * @version 1.26.0
 */

class VariableProcessor {
    constructor() {
        this.cache = new Map();
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutos
        this.variableUsage = {};
    }

    /**
     * Processa todas as variáveis em um texto
     * @param {string} text - Texto com variáveis
     * @param {Object} context - Contexto adicional (elemento ativo, etc)
 * @returns {Promise<string>} Texto processado
     */
    async process(text, context = {}) {
        let result = text;

        // Processar em ordem de prioridade (aninhadas primeiro)
        result = await this.processNestedVariables(result, context);

        // Variáveis simples
        result = await this.processSimpleVariables(result, context);

        // Variáveis de função
        result = await this.processFunctionVariables(result, context);

        return result;
    }

    /**
     * Processa variáveis aninhadas (ex: {{upper:{{nome}}}})
     */
    async processNestedVariables(text, context) {
        let result = text;
        let hasNested = true;
        let iterations = 0;
        const maxIterations = 10;

        while (hasNested && iterations < maxIterations) {
            hasNested = false;
            iterations++;
            const nestedPattern = /\{\{(\w+):([^}]*\{\{[^}]+\}[^}]*)\}\}/g;
            const matches = [...result.matchAll(nestedPattern)];
            if (matches.length === 0) break;
            for (const match of matches) {
                hasNested = true;
                const [fullMatch, funcName, innerContent] = match;
                const processedInner = await this.process(innerContent, context);
                const replacement = await this.applyFunction(funcName, processedInner, context);
                result = result.replace(fullMatch, replacement);
            }
        }
        return result;
    }

    async processSimpleVariables(text, context) {
        const variablePattern = /\{\{(\w+)\}\}/g;
        const matches = [...text.matchAll(variablePattern)];
        let result = text;
        for (const match of matches) {
            const [fullMatch, varName] = match;
            const value = await this.getVariableValue(varName, context);
            this.trackVariableUsage(varName);
            result = result.replace(fullMatch, value);
        }
        return result;
    }

    async processFunctionVariables(text, context) {
        const funcPattern = /\{\{(\w+):([^}]+)\}\}/g;
        const matches = [...text.matchAll(funcPattern)];
        let result = text;
        for (const match of matches) {
            const [fullMatch, funcName, params] = match;
            const value = await this.applyFunction(funcName, params, context);
            this.trackVariableUsage(`${funcName}:${params}`);
            result = result.replace(fullMatch, value);
        }
        return result;
    }

    /**
     * Obtém o valor de uma variável simples
     */
    async getVariableValue(varName, context) {
        const now = new Date();

        switch (varName.toLowerCase()) {
            // Data e Hora
            case 'data':
                return this.formatDate(now, 'DD/MM/YYYY');
            case 'hora':
                return this.formatTime(now, 'HH:mm');
            case 'datasemana':
            case 'diasemana':
                return this.getDayOfWeek(now);
            case 'saudacao':
                return this.getGreeting(now);
            case 'mes':
                return (now.getMonth() + 1).toString().padStart(2, '0');
            case 'ano':
                return now.getFullYear().toString();

            // Contexto do sistema
            case 'clipboard':
                return await this.getClipboardContent();
            case 'pagetitle':
            case 'page_title':
                return document.title || '';
            case 'pageurl':
            case 'page_url':
                return window.location.href || '';
            case 'uuid':
                return this.generateUUID();

            // Contexto de email (quando disponível)
            case 'nomedestinatario':
            case 'nome_destinatario':
                return context.recipientName || await this.detectGmailRecipient() || '[Destinatário]';
            case 'assuntoemail':
            case 'assunto_email':
                return context.emailSubject || await this.detectGmailSubject() || '[Assunto]';
            case 'tratamento':
                return this.getTreatment(context.recipientName);

            // Usuário
            case 'username':
            case 'user_name':
                return context.userName || 'Usuário';
            case 'useremail':
            case 'user_email':
                return context.userEmail || '';

            // Datas personalizadas (prazos)
            case 'primeira_data':
                return await this.showDateInputDialog('Primeira Data');
            case 'segunda_data':
                return await this.showDateInputDialog('Segunda Data');
            case 'terceira_data':
                return await this.showDateInputDialog('Terceira Data');

            default:
                // Tentar encontrar no contexto personalizado
                if (context.customVars && context.customVars[varName] !== undefined) {
                    return context.customVars[varName];
                }
                return match; // Retorna a variável original se não encontrada
        }
    }

    /**
     * Aplica funções às variáveis
     */
    async applyFunction(funcName, params, context) {
        const func = funcName.toLowerCase();

        switch (func) {
            // Formatação de texto
            case 'upper':
            case 'maiusculo':
                return params.toUpperCase();
            case 'lower':
            case 'minusculo':
                return params.toLowerCase();
            case 'capitalize':
            case 'capitalizar':
                return this.capitalize(params);
            case 'trim':
                return params.trim();

            // Data/Hora com formatação
            case 'data':
                return this.processDateVariable(params);
            case 'hora':
                return this.processTimeVariable(params);

            // Condicional
            case 'if':
            case 'se':
                return this.processConditional(params);
            case 'ifempty':
            case 'sevazio':
                return this.processIfEmpty(params, context);

            // Matemática
            case 'calc':
            case 'calculo':
                return this.calculate(params);

            // Seleção
            case 'select':
            case 'selecionar':
                return this.showSelectionDialog(params);
            case 'random':
            case 'aleatorio':
                return this.getRandomOption(params);

            // Input
            case 'input':
            case 'entrada':
                return await this.showInputDialog(params);
            case 'calendar':
            case 'calendario':
                return await this.showCalendarDialog(params);

            // Cálculo de data com input
            case 'datecalc':
            case 'datacalc':
            case 'calcdata':
                return await this.processDateCalc(params);

            // Formulários
            case 'form':
                return await this.processFormField(params, context);

            // IA
            case 'gemini':
            case 'ia':
                return await this.callGeminiAPI(params, context);

            // Contador
            case 'counter':
            case 'contador':
                return this.incrementCounter(params);

            default:
                return `{{${funcName}:${params}}}`;
        }
    }

    // ========================================
    // 📅 DATA E HORA
    // ========================================

    formatDate(date, format) {
        const day = date.getDate().toString().padStart(2, '0');
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const year = date.getFullYear();

        return format
            .replace('DD', day)
            .replace('MM', month)
            .replace('YYYY', year)
            .replace('YY', year.toString().slice(-2));
    }

    formatTime(date, format) {
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const seconds = date.getSeconds().toString().padStart(2, '0');

        return format
            .replace('HH', hours)
            .replace('mm', minutes)
            .replace('ss', seconds);
    }

    getDayOfWeek(date) {
        const days = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
        return days[date.getDay()];
    }

    getGreeting(date) {
        const hour = date.getHours();
        if (hour < 12) return 'Bom dia';
        if (hour < 18) return 'Boa tarde';
        return 'Boa noite';
    }

    processDateVariable(params) {
        const parts = params.split('|');
        const now = new Date();

        // Verificar se tem cálculo de dias (+X_dias)
        const daysMatch = parts[0].match(/([+-])(\d+)_dias?/);
        if (daysMatch) {
            const days = parseInt(daysMatch[2]) * (daysMatch[1] === '+' ? 1 : -1);
            now.setDate(now.getDate() + days);
        }

        const format = parts[1] || 'DD/MM/YYYY';
        return this.formatDate(now, format);
    }

    processTimeVariable(params) {
        const parts = params.split('|');
        const now = new Date();

        // Verificar se tem cálculo de horas
        const hoursMatch = parts[0].match(/([+-])(\d+)_horas?/);
        if (hoursMatch) {
            const hours = parseInt(hoursMatch[2]) * (hoursMatch[1] === '+' ? 1 : -1);
            now.setHours(now.getHours() + hours);
        }

        const format = parts[1] || 'HH:mm';
        return this.formatTime(now, format);
    }

    // ========================================
    // 📋 FUNÇÕES UTILITÁRIAS
    // ========================================

    capitalize(text) {
        return text.toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
    }

    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    async getClipboardContent() {
        try {
            const text = await navigator.clipboard.readText();
            return text || '';
        } catch (e) {
            return '[Clipboard não acessível]';
        }
    }

    calculate(expression) {
        try {
            const sanitized = expression.replace(/[^0-9+\-*/().\s]/g, '').trim();
            if (!sanitized) return '[Expressão inválida]';
            const result = Function('"use strict"; return (' + sanitized + ')')();
            if (!isFinite(result)) return '[Resultado inválido]';
            return parseFloat(result.toFixed(10)).toString();
        } catch (e) {
            return '[Erro no cálculo]';
        }
    }

    getTreatment(name) {
        if (!name) return 'Prezado(a)';

        // Detectar se é plural
        if (name.includes(' e ') || name.includes(',')) {
            return 'Prezados';
        }

        // Tentar detectar gênero (simplificado)
        const femaleEndings = ['a', 'e', 'i'];
        const lastChar = name.trim().slice(-1).toLowerCase();

        if (femaleEndings.includes(lastChar)) {
            return 'Prezada';
        }
        return 'Prezado';
    }

    getRandomOption(params) {
        const options = params.split('|').map(s => s.trim());
        const randomIndex = Math.floor(Math.random() * options.length);
        return options[randomIndex];
    }

    // ========================================
    // 📧 DETECÇÃO DE GMAIL
    // ========================================

    async detectGmailRecipient() {
        // Procura por campos de email no Gmail
        const emailField = document.querySelector('[email]');
        if (emailField) {
            const email = emailField.getAttribute('email');
            const name = emailField.getAttribute('name');
            return name || email.split('@')[0];
        }

        // Alternativa: procurar em spans específicos do Gmail
        const recipientSpan = document.querySelector('.vT, .vU, .vV');
        if (recipientSpan) {
            return recipientSpan.textContent.trim();
        }

        return null;
    }

    async detectGmailSubject() {
        const subjectInput = document.querySelector('input[name="subjectbox"]');
        if (subjectInput) {
            return subjectInput.value;
        }

        // Alternativa
        const subjectHeader = document.querySelector('.hP');
        if (subjectHeader) {
            return subjectHeader.textContent.trim();
        }

        return null;
    }

    // ========================================
    // 📝 FORMULÁRIOS E INPUTS
    // ========================================

    async showInputDialog(prompt) {
        // Será implementado pelo FormManager
        return `[Input: ${prompt}]`;
    }

    async showCalendarDialog(prompt) {
        // Será implementado pelo FormManager
        return `[Data: ${prompt}]`;
    }

    // ========================================
    // 📅 CÁLCULO DE DATA COM INPUT
    // ========================================

    /**
     * Processa {{datecalc:input|+14|dias}}
     * Formatos de unidade aceitos: dias, meses, anos, semanas
     * Operadores: + ou -
     */
    async processDateCalc(params) {
        const parts = params.split('|').map(s => s.trim());
        // parts[0] = 'input' ou data fixa 'DD/MM/YYYY'
        // parts[1] = '+14' ou '-7'
        // parts[2] = 'dias' | 'meses' | 'anos' | 'semanas'

        const source = parts[0] || 'input';
        const amountStr = parts[1] || '+0';
        const unit = (parts[2] || 'dias').toLowerCase();

        // Parsear quantidade e sinal
        const sign = amountStr.startsWith('-') ? -1 : 1;
        const amount = parseInt(amountStr.replace(/[^0-9]/g, ''), 10) * sign;

        // Obter data base
        let baseDate;
        if (source === 'input') {
            const inputValue = await this.showDateInputDialog('Informe a data base (DD/MM/AAAA)');
            if (!inputValue) return '[Data cancelada]';
            baseDate = this.parseDateBR(inputValue);
            if (!baseDate) return '[Data inválida]';
        } else {
            baseDate = this.parseDateBR(source);
            if (!baseDate) return '[Data inválida]';
        }

        // Aplicar cálculo
        const result = new Date(baseDate);
        switch (unit) {
            case 'dias':
            case 'dia':
                result.setDate(result.getDate() + amount);
                break;
            case 'semanas':
            case 'semana':
                result.setDate(result.getDate() + amount * 7);
                break;
            case 'meses':
            case 'mes':
            case 'mês':
                result.setMonth(result.getMonth() + amount);
                break;
            case 'anos':
            case 'ano':
                result.setFullYear(result.getFullYear() + amount);
                break;
            default:
                result.setDate(result.getDate() + amount);
        }

        return this.formatDate(result, 'DD/MM/YYYY');
    }

    /**
     * Converte string DD/MM/YYYY para Date
     */
    parseDateBR(str) {
        if (!str) return null;
        // Aceita DD/MM/YYYY ou DD-MM-YYYY
        const clean = str.replace(/-/g, '/').trim();
        const parts = clean.split('/');
        if (parts.length !== 3) return null;
        const [day, month, year] = parts.map(Number);
        if (!day || !month || !year) return null;
        const date = new Date(year, month - 1, day);
        // Validar se a data é real
        if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
        return date;
    }

    /**
     * Mostra um input dialog inline para digitar uma data
     */
    showDateInputDialog(label) {
        return new Promise((resolve) => {
            // Criar overlay no Shadow DOM se disponível, senão no body
            const container = document.createElement('div');
            container.style.cssText = `
                position: fixed; top: 0; left: 0; right: 0; bottom: 0;
                z-index: 2147483647; display: flex; align-items: center;
                justify-content: center; background: rgba(0,0,0,0.55);
                backdrop-filter: blur(4px); font-family: 'Segoe UI', sans-serif;
            `;

            const box = document.createElement('div');
            box.style.cssText = `
                background: oklch(18% 0.04 260); border: 1px solid oklch(35% 0.05 260);
                border-radius: 14px; padding: 28px 32px; min-width: 320px;
                box-shadow: 0 20px 60px rgba(0,0,0,0.5); text-align: center;
            `;

            box.innerHTML = `
                <div style="font-size:13px;color:oklch(70% 0.02 260);margin-bottom:8px;text-transform:uppercase;letter-spacing:1px;">📅 Cálculo de Data</div>
                <div style="font-size:15px;color:oklch(99% 0.01 260);margin-bottom:18px;font-weight:500;">${label}</div>
                <input id="__prompto_date_input__" type="text" placeholder="DD/MM/AAAA"
                    style="width:100%;padding:12px 16px;border-radius:8px;border:1px solid oklch(35% 0.05 260);
                    background:oklch(12% 0.03 260);color:oklch(99% 0.01 260);font-size:16px;
                    text-align:center;letter-spacing:2px;outline:none;box-sizing:border-box;">
                <div style="display:flex;gap:10px;margin-top:16px;">
                    <button id="__prompto_date_cancel__" style="flex:1;padding:10px;border-radius:8px;border:1px solid oklch(35% 0.05 260);
                        background:transparent;color:oklch(70% 0.02 260);cursor:pointer;font-size:13px;">Cancelar</button>
                    <button id="__prompto_date_ok__" style="flex:1;padding:10px;border-radius:8px;border:none;
                        background:oklch(70% 0.20 250);color:white;cursor:pointer;font-size:13px;font-weight:600;">Confirmar</button>
                </div>
            `;

            container.appendChild(box);
            document.body.appendChild(container);

            const input = box.querySelector('#__prompto_date_input__');
            const okBtn = box.querySelector('#__prompto_date_ok__');
            const cancelBtn = box.querySelector('#__prompto_date_cancel__');

            // Auto-formatar enquanto digita (adiciona / automaticamente)
            input.addEventListener('input', () => {
                let v = input.value.replace(/\D/g, '');
                if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2);
                if (v.length > 5) v = v.slice(0, 5) + '/' + v.slice(5, 9);
                input.value = v;
            });

            const confirm = () => {
                const val = input.value.trim();
                document.body.removeChild(container);
                resolve(val || null);
            };

            const cancel = () => {
                document.body.removeChild(container);
                resolve(null);
            };

            okBtn.addEventListener('click', confirm);
            cancelBtn.addEventListener('click', cancel);
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') confirm();
                if (e.key === 'Escape') cancel();
            });

            setTimeout(() => input.focus(), 50);
        });
    }

    async showSelectionDialog(options) {
        // Será implementado pelo FormManager
        return `[Seleção: ${options}]`;
    }

    async processFormField(params, context) {
        // Será implementado pelo FormManager
        const parts = params.split('|');
        const type = parts[0];
        const name = parts[1] || 'campo';
        const placeholder = parts[2] || '';

        return `[Form ${type}: ${name}]`;
    }

    // ========================================
    // 🤖 INTEGRAÇÃO COM IA
    // ========================================

    async callGeminiAPI(prompt, context) {
        // Será implementado - requer API key
        if (!context.geminiApiKey) {
            return '[Gemini API Key não configurada]';
        }

        try {
            // Implementação básica
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${context.geminiModel}:generateContent?key=${context.geminiApiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }]
                })
            });

            const data = await response.json();
            return data.candidates?.[0]?.content?.parts?.[0]?.text || '[Sem resposta da IA]';
        } catch (e) {
            return '[Erro na chamada Gemini]';
        }
    }

    // ========================================
    // 📊 RASTREAMENTO
    // ========================================

    trackVariableUsage(varName) {
        if (!this.variableUsage[varName]) {
            this.variableUsage[varName] = 0;
        }
        this.variableUsage[varName]++;
    }

    getVariableUsage() {
        return this.variableUsage;
    }

    incrementCounter(name) {
        const storageKey = `counter_${name}`;
        const current = parseInt(localStorage.getItem(storageKey) || '0');
        const next = current + 1;
        localStorage.setItem(storageKey, next.toString());
        return next.toString();
    }

    processConditional(params) {
        // Formato: condição|valor_se_verdadeiro|valor_se_falso
        // Exemplos:
        //   {{se:yes|Aprovado|Reprovado}}
        //   {{se:valor==esperado|Sim|Não}}
        //   {{se:numero>10|Grande|Pequeno}}
        const parts = params.split('|');
        if (parts.length < 2) return '';

        const condition = parts[0].trim();
        const ifTrue = parts[1] ?? '';
        const ifFalse = parts[2] ?? '';

        const isTrue = this.evaluateCondition(condition);
        return isTrue ? ifTrue : ifFalse;
    }

    evaluateCondition(condition) {
        const c = condition.trim();

        // Booleanos literais
        if (c === 'yes' || c === 'true' || c === '1' || c === 'sim') return true;
        if (c === 'no' || c === 'false' || c === '0' || c === 'nao' || c === 'não') return false;

        // Comparações: ==, !=, >=, <=, >, <
        const opMatch = c.match(/^(.+?)\s*(===?|!==?|>=|<=|>|<)\s*(.+)$/);
        if (opMatch) {
            const left = opMatch[1].trim();
            const op = opMatch[2].trim();
            const right = opMatch[3].trim();

            // Tentar comparação numérica primeiro
            const lNum = parseFloat(left);
            const rNum = parseFloat(right);
            const bothNum = !isNaN(lNum) && !isNaN(rNum);

            switch (op) {
                case '==':
                case '===':
                    return bothNum ? lNum === rNum : left.toLowerCase() === right.toLowerCase();
                case '!=':
                case '!==':
                    return bothNum ? lNum !== rNum : left.toLowerCase() !== right.toLowerCase();
                case '>': return bothNum && lNum > rNum;
                case '<': return bothNum && lNum < rNum;
                case '>=': return bothNum && lNum >= rNum;
                case '<=': return bothNum && lNum <= rNum;
            }
        }

        // Verificar se string não está vazia
        return c !== '' && c !== 'undefined' && c !== 'null';
    }
}

// Exportar
if (typeof module !== 'undefined' && module.exports) {
    module.exports = VariableProcessor;
} else {
    window.VariableProcessor = VariableProcessor;
}
