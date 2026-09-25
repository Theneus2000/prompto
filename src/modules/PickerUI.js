/**
 * 🎯 PICKER UI
 * Interface de seleção de snippets e grupos
 * @version 1.26.0
 */

class PickerUI {
    constructor(shadowRoot, options = {}) {
        this.shadowRoot = shadowRoot;
        this.options = {
            onSelect: options.onSelect || (() => { }),
            onCancel: options.onCancel || (() => { }),
            maxHeight: options.maxHeight || 300,
            maxWidth: options.maxWidth || 400
        };

        this.pickerElement = null;
        this.filteredItems = [];
        this.selectedIndex = 0;
        this.pickerState = 'groups'; // 'groups' ou 'snippets'
        this.selectedGroup = null;
        this.snippets = {};
        this.groups = [];
    }

    /**
     * Mostra o picker na posição especificada
     * @param {number} x - Posição X
     * @param {number} y - Posição Y
     * @param {Object} snippets - Snippets disponíveis
     * @param {string} filter - Texto de filtro inicial
     */
    show(x, y, snippets, filter = '') {
        this.snippets = snippets;
        this.groups = this.extractGroups(snippets);

        // Criar elemento
        this.pickerElement = this.createPickerElement();
        this.shadowRoot.appendChild(this.pickerElement);

        // Posicionar
        this.positionPicker(x, y);

        // Renderizar conteúdo
        if (filter && filter.length > 1) {
            this.pickerState = 'snippets';
            this.filterSnippets(filter);
        } else {
            this.pickerState = 'groups';
            this.renderGroups();
        }

        // Animação de entrada
        requestAnimationFrame(() => {
            this.pickerElement.style.opacity = '1';
            this.pickerElement.style.transform = 'translateY(0)';
        });

        // Event listeners
        this.attachEventListeners();
    }

    /**
     * Cria o elemento do picker
     */
    createPickerElement() {
        const picker = document.createElement('div');
        picker.className = 'prompto-picker';
        picker.innerHTML = `
            <div class="prompto-picker-header">
                <input type="text"
                       class="prompto-picker-search"
                       placeholder="Buscar..."
                       autocomplete="off">
            </div>
            <div class="prompto-picker-body">
                <div class="prompto-picker-list"></div>
            </div>
            <div class="prompto-picker-footer">
                <span class="prompto-picker-hint">↑↓ Navegar • Enter Selecionar • ESC Fechar</span>
            </div>
        `;

        this.applyStyles(picker);
        return picker;
    }

    /**
     * Aplica estilos ao picker
     */
    applyStyles(picker) {
        const style = document.createElement('style');
        style.textContent = `
            .prompto-picker {
                position: absolute;
                background: var(--bg, oklch(18% 0.04 260));
                border: 1px solid var(--border, oklch(30% 0.05 260));
                border-radius: 10px;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4);
                width: 320px;
                max-width: ${this.options.maxWidth}px;
                z-index: 99999;
                opacity: 0;
                transform: translateY(-10px);
                transition: opacity 0.15s ease, transform 0.15s ease;
                overflow: hidden;
            }

            .prompto-picker-header {
                padding: 12px;
                border-bottom: 1px solid var(--border, oklch(30% 0.05 260));
            }

            .prompto-picker-search {
                width: 100%;
                padding: 8px 12px;
                border: 1px solid var(--border, oklch(30% 0.05 260));
                border-radius: 6px;
                background: var(--input-bg, oklch(22% 0.04 260));
                color: var(--text, oklch(99% 0.01 260));
                font-size: 14px;
                box-sizing: border-box;
            }

            .prompto-picker-search:focus {
                outline: none;
                border-color: var(--primary, oklch(75% 0.18 160));
            }

            .prompto-picker-body {
                max-height: ${this.options.maxHeight}px;
                overflow-y: auto;
            }

            .prompto-picker-list {
                padding: 4px;
            }

            .prompto-picker-item {
                display: flex;
                align-items: center;
                padding: 10px 12px;
                border-radius: 6px;
                cursor: pointer;
                transition: background 0.15s;
                font-size: 14px;
                color: var(--text, oklch(99% 0.01 260));
            }

            .prompto-picker-item:hover,
            .prompto-picker-item.selected {
                background: var(--hover, oklch(25% 0.05 260));
            }

            .prompto-picker-item.selected {
                background: var(--primary-alpha, oklch(75% 0.18 160 / 0.2));
            }

            .prompto-picker-icon {
                width: 24px;
                height: 24px;
                margin-right: 10px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 16px;
            }

            .prompto-picker-info {
                flex: 1;
                min-width: 0;
            }

            .prompto-picker-title {
                font-weight: 500;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .prompto-picker-subtitle {
                font-size: 12px;
                opacity: 0.6;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .prompto-picker-badge {
                padding: 2px 8px;
                background: var(--primary, oklch(75% 0.18 160));
                color: var(--bg, oklch(18% 0.04 260));
                border-radius: 12px;
                font-size: 11px;
                font-weight: 600;
            }

            .prompto-picker-footer {
                padding: 8px 12px;
                border-top: 1px solid var(--border, oklch(30% 0.05 260));
            }

            .prompto-picker-hint {
                font-size: 11px;
                opacity: 0.5;
                color: var(--text, oklch(99% 0.01 260));
            }

            .prompto-picker-empty {
                padding: 20px;
                text-align: center;
                color: var(--text, oklch(99% 0.01 260));
                opacity: 0.6;
                font-size: 14px;
            }

            .prompto-picker-back {
                display: flex;
                align-items: center;
                padding: 8px 12px;
                border-bottom: 1px solid var(--border, oklch(30% 0.05 260));
                cursor: pointer;
                font-size: 13px;
                color: var(--primary, oklch(75% 0.18 160));
            }

            .prompto-picker-back:hover {
                background: var(--hover, oklch(25% 0.05 260));
            }

            .prompto-picker-back::before {
                content: "←";
                margin-right: 8px;
            }
        `;

        picker.appendChild(style);
    }

    /**
     * Posiciona o picker na tela
     */
    positionPicker(x, y) {
        const rect = this.pickerElement.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        // Ajustar se sair da tela (direita)
        if (x + rect.width > viewportWidth) {
            x = viewportWidth - rect.width - 10;
        }

        // Ajustar se sair da tela (baixo)
        if (y + rect.height > viewportHeight) {
            y = y - rect.height - 20; // Mostrar acima
        }

        this.pickerElement.style.left = `${Math.max(10, x)}px`;
        this.pickerElement.style.top = `${Math.max(10, y)}px`;
    }

    /**
     * Extrai grupos dos snippets
     */
    extractGroups(snippets) {
        const groupMap = new Map();

        Object.entries(snippets).forEach(([trigger, data]) => {
            const groupName = data.group || 'Geral';
            if (!groupMap.has(groupName)) {
                groupMap.set(groupName, {
                    name: groupName,
                    count: 0,
                    icon: this.getGroupIcon(groupName)
                });
            }
            groupMap.get(groupName).count++;
        });

        return Array.from(groupMap.values()).sort((a, b) => b.count - a.count);
    }

    /**
     * Retorna ícone para um grupo
     */
    getGroupIcon(groupName) {
        const icons = {
            'Geral': '📄',
            'Contato': '📧',
            'Pessoal': '👤',
            'Vendas': '💼',
            'Suporte': '🎧',
            'RH': '👥',
            'Marketing': '📢',
            'Técnico': '⚙️',
            'Padrão': '📝'
        };

        // Procurar correspondência parcial
        for (const [key, icon] of Object.entries(icons)) {
            if (groupName.toLowerCase().includes(key.toLowerCase())) {
                return icon;
            }
        }

        return '📁';
    }

    /**
     * Renderiza lista de grupos
     */
    renderGroups() {
        const list = this.pickerElement.querySelector('.prompto-picker-list');

        if (this.groups.length === 0) {
            list.innerHTML = '<div class="prompto-picker-empty">Nenhum grupo encontrado</div>';
            return;
        }

        list.innerHTML = this.groups.map((group, index) => `
            <div class="prompto-picker-item ${index === 0 ? 'selected' : ''}" data-group="${this.escapeHtml(group.name)}">
                <div class="prompto-picker-icon">${group.icon}</div>
                <div class="prompto-picker-info">
                    <div class="prompto-picker-title">${this.escapeHtml(group.name)}</div>
                </div>
                <div class="prompto-picker-badge">${group.count}</div>
            </div>
        `).join('');

        this.filteredItems = this.groups;
        this.selectedIndex = 0;
    }

    renderSnippets(groupName) {
        const list = this.pickerElement.querySelector('.prompto-picker-list');
        const groupSnippets = Object.entries(this.snippets)
            .filter(([_, data]) => (data.group || 'Geral') === groupName)
            .map(([trigger, data]) => ({ trigger, ...data }));

        let html = `<div class="prompto-picker-back" data-action="back">${this.escapeHtml(groupName)}</div>`;

        if (groupSnippets.length === 0) {
            html += '<div class="prompto-picker-empty">Nenhum snippet neste grupo</div>';
        } else {
            html += groupSnippets.map((snippet, index) => `
                <div class="prompto-picker-item ${index === 0 ? 'selected' : ''}" data-trigger="${this.escapeHtml(snippet.trigger)}">
                    <div class="prompto-picker-icon">⚡</div>
                    <div class="prompto-picker-info">
                        <div class="prompto-picker-title">${this.escapeHtml(snippet.trigger)}</div>
                        <div class="prompto-picker-subtitle">${this.escapeHtml(this.truncate(snippet.expansion, 40))}</div>
                    </div>
                </div>
            `).join('');
        }

        list.innerHTML = html;
        this.filteredItems = groupSnippets;
        this.selectedIndex = 0;

        list.querySelector('.prompto-picker-back')?.addEventListener('click', () => {
            this.pickerState = 'groups';
            this.selectedGroup = null;
            this.renderGroups();
        });
    }

    filterSnippets(query) {
        const list = this.pickerElement.querySelector('.prompto-picker-list');
        query = query.toLowerCase();

        const filtered = Object.entries(this.snippets)
            .filter(([trigger, data]) => {
                return trigger.toLowerCase().includes(query) ||
                    data.expansion.toLowerCase().includes(query) ||
                    (data.group || '').toLowerCase().includes(query);
            })
            .map(([trigger, data]) => ({ trigger, ...data }));

        if (filtered.length === 0) {
            list.innerHTML = '<div class="prompto-picker-empty">Nenhum resultado encontrado</div>';
            this.filteredItems = [];
            return;
        }

        list.innerHTML = filtered.map((snippet, index) => `
            <div class="prompto-picker-item ${index === 0 ? 'selected' : ''}" data-trigger="${this.escapeHtml(snippet.trigger)}">
                <div class="prompto-picker-icon">⚡</div>
                <div class="prompto-picker-info">
                    <div class="prompto-picker-title">${this.escapeHtml(snippet.trigger)}</div>
                    <div class="prompto-picker-subtitle">${this.escapeHtml(snippet.group || 'Geral')}</div>
                </div>
            </div>
        `).join('');

        this.filteredItems = filtered;
        this.selectedIndex = 0;
    }

    /**
     * Anexa event listeners
     */
    attachEventListeners() {
        const searchInput = this.pickerElement.querySelector('.prompto-picker-search');

        // Busca
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim();
            if (query) {
                this.pickerState = 'snippets';
                this.filterSnippets(query);
            } else {
                this.pickerState = 'groups';
                this.renderGroups();
            }
        });

        // Click em itens
        this.pickerElement.querySelector('.prompto-picker-list').addEventListener('click', (e) => {
            const item = e.target.closest('.prompto-picker-item');
            if (!item) return;

            if (this.pickerState === 'groups' && item.dataset.group) {
                this.pickerState = 'snippets';
                this.selectedGroup = item.dataset.group;
                this.renderSnippets(this.selectedGroup);
            } else if (item.dataset.trigger) {
                this.select(item.dataset.trigger);
            }
        });

        // Focar na busca
        searchInput.focus();
    }

    /**
     * Navegação por teclado
     */
    handleKeyDown(e) {
        if (!this.pickerElement) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                this.moveSelection(1);
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.moveSelection(-1);
                break;
            case 'Enter':
                e.preventDefault();
                this.confirmSelection();
                break;
            case 'Escape':
                e.preventDefault();
                this.hide();
                break;
            case 'Backspace':
                if (this.pickerState === 'snippets' && !this.selectedGroup) {
                    const search = this.pickerElement.querySelector('.prompto-picker-search');
                    if (search.value === '') {
                        this.pickerState = 'groups';
                        this.renderGroups();
                    }
                }
                break;
        }
    }

    /**
     * Move a seleção
     */
    moveSelection(direction) {
        const items = this.pickerElement.querySelectorAll('.prompto-picker-item');
        if (items.length === 0) return;

        items[this.selectedIndex]?.classList.remove('selected');
        this.selectedIndex = (this.selectedIndex + direction + items.length) % items.length;
        items[this.selectedIndex]?.classList.add('selected');

        // Scroll para o item selecionado
        items[this.selectedIndex]?.scrollIntoView({ block: 'nearest' });
    }

    /**
     * Confirma a seleção atual
     */
    confirmSelection() {
        const selectedItem = this.pickerElement.querySelector('.prompto-picker-item.selected');
        if (!selectedItem) return;

        if (this.pickerState === 'groups' && selectedItem.dataset.group) {
            this.pickerState = 'snippets';
            this.selectedGroup = selectedItem.dataset.group;
            this.renderSnippets(this.selectedGroup);
        } else if (selectedItem.dataset.trigger) {
            this.select(selectedItem.dataset.trigger);
        }
    }

    /**
     * Seleciona um snippet
     */
    select(trigger) {
        this.options.onSelect(trigger, this.snippets[trigger]);
        this.hide();
    }

    /**
     * Esconde o picker
     */
    hide() {
        if (!this.pickerElement) return;

        this.pickerElement.style.opacity = '0';
        this.pickerElement.style.transform = 'translateY(-10px)';

        setTimeout(() => {
            this.pickerElement?.remove();
            this.pickerElement = null;
            this.options.onCancel();
        }, 150);
    }

    /**
     * Verifica se o picker está visível
     */
    isVisible() {
        return !!this.pickerElement;
    }

    /**
     * Trunca texto
     */
    truncate(text, maxLength) {
        if (!text) return '';
        const clean = text.replace(/<[^>]*>/g, '').replace(/\\n/g, ' ');
        if (clean.length <= maxLength) return clean;
        return clean.substring(0, maxLength) + '...';
    }

    escapeHtml(text) {
        if (!text) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

// Exportar
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PickerUI;
} else {
    window.PickerUI = PickerUI;
}
