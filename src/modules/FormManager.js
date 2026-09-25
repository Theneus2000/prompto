/**
 * 📝 GERENCIADOR DE FORMULÁRIOS
 * Gerencia formulários modais interativos para coleta de dados
 * @version 1.26.0
 */

class FormManager {
    constructor(shadowRoot) {
        this.shadowRoot = shadowRoot;
        this.forms = new Map();
        this.currentForm = null;
        this.onSubmitCallback = null;
        this.onCancelCallback = null;
    }

    /**
     * Cria e exibe um formulário modal
     * @param {string} trigger - Atalho que disparou o formulário
     * @param {Array} fields - Campos do formulário
     * @param {Function} onSubmit - Callback quando o formulário é enviado
     * @param {Function} onCancel - Callback quando o formulário é cancelado
     */
    showForm(trigger, fields, onSubmit, onCancel) {
        this.currentForm = { trigger, fields };
        this.onSubmitCallback = onSubmit;
        this.onCancelCallback = onCancel;
        
        const modal = this.createModal(trigger, fields);
        this.shadowRoot.appendChild(modal);
        
        // Focar no primeiro campo
        const firstInput = modal.querySelector('input, textarea, select');
        if (firstInput) {
            setTimeout(() => firstInput.focus(), 100);
        }
        
        // Animar entrada
        requestAnimationFrame(() => {
            modal.style.opacity = '1';
            modal.querySelector('.prompto-form-container').style.transform = 'translateY(0)';
        });
    }

    /**
     * Cria o elemento modal
     */
    createModal(trigger, fields) {
        const modal = document.createElement('div');
        modal.className = 'prompto-form-modal';
        modal.innerHTML = `
            <div class="prompto-form-overlay"></div>
            <div class="prompto-form-container">
                <div class="prompto-form-header">
                    <h3>${trigger}</h3>
                    <button class="prompto-form-close" type="button">&times;</button>
                </div>
                <div class="prompto-form-body">
                    ${fields.map(field => this.renderField(field)).join('')}
                </div>
                <div class="prompto-form-footer">
                    <button class="prompto-btn prompto-btn-secondary" type="button" data-action="cancel">Cancelar</button>
                    <button class="prompto-btn prompto-btn-primary" type="button" data-action="submit">Inserir</button>
                </div>
            </div>
        `;
        
        // Estilos
        this.applyStyles(modal);
        
        // Event listeners
        this.attachEventListeners(modal);
        
        return modal;
    }

    /**
     * Renderiza um campo do formulário
     */
    renderField(field) {
        const { type, name, label, placeholder, options = [], required = false } = field;
        const requiredAttr = required ? 'required' : '';
        
        switch (type) {
            case 'input':
                return `
                    <div class="prompto-form-group">
                        <label for="field-${name}">${label || name}</label>
                        <input type="text" 
                               id="field-${name}" 
                               name="${name}" 
                               placeholder="${placeholder || ''}"
                               ${requiredAttr}>
                    </div>
                `;
                
            case 'textarea':
                return `
                    <div class="prompto-form-group">
                        <label for="field-${name}">${label || name}</label>
                        <textarea id="field-${name}" 
                                  name="${name}" 
                                  placeholder="${placeholder || ''}"
                                  rows="4"
                                  ${requiredAttr}></textarea>
                    </div>
                `;
                
            case 'date':
                return `
                    <div class="prompto-form-group">
                        <label for="field-${name}">${label || name}</label>
                        <input type="date" 
                               id="field-${name}" 
                               name="${name}"
                               ${requiredAttr}>
                    </div>
                `;
                
            case 'select':
                return `
                    <div class="prompto-form-group">
                        <label for="field-${name}">${label || name}</label>
                        <select id="field-${name}" name="${name}" ${requiredAttr}>
                            <option value="">Selecione...</option>
                            ${options.map(opt => `<option value="${opt}">${opt}</option>`).join('')}
                        </select>
                    </div>
                `;
                
            case 'checkbox':
                return `
                    <div class="prompto-form-group prompto-form-checkbox">
                        <label>
                            <input type="checkbox" name="${name}" ${requiredAttr}>
                            <span>${label || name}</span>
                        </label>
                    </div>
                `;
                
            default:
                return '';
        }
    }

    /**
     * Aplica estilos ao modal
     */
    applyStyles(modal) {
        const style = document.createElement('style');
        style.textContent = `
            .prompto-form-modal {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                z-index: 100000;
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: 0;
                transition: opacity 0.2s ease;
            }
            
            .prompto-form-overlay {
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.5);
                backdrop-filter: blur(4px);
            }
            
            .prompto-form-container {
                position: relative;
                background: var(--bg, oklch(18% 0.04 260));
                border-radius: 12px;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
                width: 90%;
                max-width: 480px;
                max-height: 90vh;
                overflow: hidden;
                transform: translateY(20px);
                transition: transform 0.3s ease;
            }
            
            .prompto-form-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 16px 20px;
                border-bottom: 1px solid var(--border, oklch(30% 0.05 260));
            }
            
            .prompto-form-header h3 {
                margin: 0;
                font-size: 18px;
                color: var(--text, oklch(99% 0.01 260));
            }
            
            .prompto-form-close {
                background: none;
                border: none;
                font-size: 24px;
                cursor: pointer;
                color: var(--text, oklch(99% 0.01 260));
                opacity: 0.6;
                transition: opacity 0.2s;
            }
            
            .prompto-form-close:hover {
                opacity: 1;
            }
            
            .prompto-form-body {
                padding: 20px;
                overflow-y: auto;
                max-height: 60vh;
            }
            
            .prompto-form-group {
                margin-bottom: 16px;
            }
            
            .prompto-form-group label {
                display: block;
                margin-bottom: 6px;
                font-size: 14px;
                font-weight: 500;
                color: var(--text, oklch(99% 0.01 260));
            }
            
            .prompto-form-group input,
            .prompto-form-group textarea,
            .prompto-form-group select {
                width: 100%;
                padding: 10px 12px;
                border: 1px solid var(--border, oklch(30% 0.05 260));
                border-radius: 8px;
                background: var(--input-bg, oklch(22% 0.04 260));
                color: var(--text, oklch(99% 0.01 260));
                font-size: 14px;
                box-sizing: border-box;
            }
            
            .prompto-form-group input:focus,
            .prompto-form-group textarea:focus,
            .prompto-form-group select:focus {
                outline: none;
                border-color: var(--primary, oklch(75% 0.18 160));
                box-shadow: 0 0 0 3px var(--primary-alpha, oklch(75% 0.18 160 / 0.2));
            }
            
            .prompto-form-checkbox label {
                display: flex;
                align-items: center;
                cursor: pointer;
            }
            
            .prompto-form-checkbox input {
                width: auto;
                margin-right: 8px;
            }
            
            .prompto-form-footer {
                display: flex;
                justify-content: flex-end;
                gap: 12px;
                padding: 16px 20px;
                border-top: 1px solid var(--border, oklch(30% 0.05 260));
            }
            
            .prompto-btn {
                padding: 10px 20px;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
                border: none;
            }
            
            .prompto-btn-primary {
                background: var(--primary, oklch(75% 0.18 160));
                color: var(--bg, oklch(18% 0.04 260));
            }
            
            .prompto-btn-primary:hover {
                filter: brightness(1.1);
            }
            
            .prompto-btn-secondary {
                background: transparent;
                color: var(--text, oklch(99% 0.01 260));
                border: 1px solid var(--border, oklch(30% 0.05 260));
            }
            
            .prompto-btn-secondary:hover {
                background: var(--hover, oklch(25% 0.05 260));
            }
        `;
        
        modal.appendChild(style);
    }

    /**
     * Anexa event listeners ao modal
     */
    attachEventListeners(modal) {
        // Fechar
        modal.querySelector('.prompto-form-close').addEventListener('click', () => {
            this.closeModal(modal, false);
        });
        
        // Overlay
        modal.querySelector('.prompto-form-overlay').addEventListener('click', () => {
            this.closeModal(modal, false);
        });
        
        // Cancelar
        modal.querySelector('[data-action="cancel"]').addEventListener('click', () => {
            this.closeModal(modal, false);
        });
        
        // Enviar
        modal.querySelector('[data-action="submit"]').addEventListener('click', () => {
            const formData = this.collectFormData(modal);
            if (this.validateForm(modal, formData)) {
                this.closeModal(modal, true, formData);
            }
        });
        
        // Enter para submit
        modal.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
                e.preventDefault();
                modal.querySelector('[data-action="submit"]').click();
            }
            if (e.key === 'Escape') {
                this.closeModal(modal, false);
            }
        });
    }

    /**
     * Coleta dados do formulário
     */
    collectFormData(modal) {
        const data = {};
        const inputs = modal.querySelectorAll('input, textarea, select');
        
        inputs.forEach(input => {
            const name = input.name;
            if (input.type === 'checkbox') {
                data[name] = input.checked;
            } else {
                data[name] = input.value.trim();
            }
        });
        
        return data;
    }

    /**
     * Valida o formulário
     */
    validateForm(modal, data) {
        const requiredFields = modal.querySelectorAll('[required]');
        let isValid = true;
        
        requiredFields.forEach(field => {
            const name = field.name;
            const value = data[name];
            
            if (!value || (typeof value === 'string' && value.trim() === '')) {
                isValid = false;
                field.style.borderColor = 'oklch(60% 0.25 25)'; // Vermelho
                
                setTimeout(() => {
                    field.style.borderColor = '';
                }, 2000);
            }
        });
        
        return isValid;
    }

    /**
     * Fecha o modal
     */
    closeModal(modal, submitted, data = null) {
        modal.style.opacity = '0';
        modal.querySelector('.prompto-form-container').style.transform = 'translateY(20px)';
        
        setTimeout(() => {
            modal.remove();
            
            if (submitted && this.onSubmitCallback) {
                this.onSubmitCallback(data);
            } else if (!submitted && this.onCancelCallback) {
                this.onCancelCallback();
            }
            
            this.currentForm = null;
        }, 200);
    }

    /**
     * Processa campos de formulário em um snippet
     * @param {string} text - Texto do snippet
     * @returns {Object} Campos extraídos e texto processado
     */
    parseFormFields(text) {
        const fields = [];
        let processedText = text;
        
        // Padrão: {{form:input|nome|placeholder}}
        const formPattern = /\{\{form:(\w+)\|([^}|]+)(?:\|([^}]*))?\}\}/g;
        let match;
        
        while ((match = formPattern.exec(text)) !== null) {
            const [fullMatch, type, name, placeholder] = match;
            
            fields.push({
                type,
                name: name.trim(),
                label: this.formatLabel(name.trim()),
                placeholder: placeholder || ''
            });
            
            // Substituir no texto por placeholder
            processedText = processedText.replace(fullMatch, `{{${name.trim()}}}`);
        }
        
        return { fields, processedText };
    }

    /**
     * Formata um nome de campo para label
     */
    formatLabel(name) {
        return name
            .replace(/_/g, ' ')
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, str => str.toUpperCase())
            .trim();
    }

    /**
     * Verifica se o texto contém campos de formulário
     */
    hasFormFields(text) {
        return /\{\{form:/.test(text);
    }
}

// Exportar
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FormManager;
} else {
    window.FormManager = FormManager;
}
