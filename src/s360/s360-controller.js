/**
 * 🏗️ S360 Controller — Shell do módulo Societário 360°
 * Gerencia registro e navegação entre tools via sidebar de cards
 */
(function() {
  'use strict';

  const tools = {};
  let activeToolId = null;

  // Tools futuras (aparecem no sidebar mas estão desabilitadas)
  const FUTURE_TOOLS = [
    { id: 'contratos', label: 'Gerador de Contratos', icon: '📋', desc: 'Gere contratos com assinatura de Contratos.' },
    { id: 'checklist', label: 'Checklist de Registro', icon: '✅', desc: 'Contratos com checklist de registro.' },
    { id: 'brasilapi', label: 'Visualizador BrasilAPI', icon: '🔍', desc: 'Visualize e consulte o Visualizador BrasilAPI.' },
    { id: 'workflow', label: 'Workflow de Assinatura', icon: '✍️', desc: 'Workflow de assinatura com integração de assinatura.' },
    { id: 'automacao', label: 'Automação 360°', icon: '⚙️', desc: 'Automação 360° com processos automatizados.' }
  ];

  const S360Tools = {
    /**
     * Registra uma tool no módulo S360
     * @param {Object} config
     * @param {string} config.id - Identificador único
     * @param {string} config.label - Label exibido no card
     * @param {string} config.icon - Emoji/ícone para o card
     * @param {string} config.desc - Descrição curta
     * @param {Function} config.init - Chamado quando a tool é ativada
     * @param {Function} config.destroy - Chamado quando a tool é desativada
     */
    register(config) {
      if (!config || !config.id || !config.init) {
        console.error('[S360] Tool registration requires id and init');
        return;
      }
      tools[config.id] = {
        id: config.id,
        label: config.label || config.id,
        icon: config.icon || '🔧',
        desc: config.desc || '',
        init: config.init,
        destroy: config.destroy || function() {},
        _initialized: false
      };
      renderSidebar();
      // Auto-activate first registered tool
      if (activeToolId === null) {
        this.activate(config.id);
      }
    },

    /**
     * Ativa uma tool
     * @param {string} toolId
     */
    activate(toolId) {
      if (!tools[toolId]) return;
      if (activeToolId === toolId) return;

      // Destroy previous
      if (activeToolId && tools[activeToolId]) {
        const prev = tools[activeToolId];
        try { prev.destroy(); } catch(e) { console.error('[S360] destroy error:', e); }
        prev._initialized = false;
      }

      // Update sidebar active state
      document.querySelectorAll('.s360-tool-card').forEach(card => {
        card.classList.toggle('ativo', card.dataset.tool === toolId);
      });

      // Get container
      const main = document.getElementById('s360-tool-container');
      if (!main) return;

      // Clear and init new tool
      main.innerHTML = '';
      activeToolId = toolId;
      const tool = tools[toolId];

      // Render tool header with name
      var header = document.createElement('div');
      header.className = 's360-tool-header';
      header.innerHTML = '<h2 class="s360-tool-header-title">' + tool.icon + ' ' + tool.label + '</h2>';
      main.appendChild(header);

      // Tool content container
      var container = document.createElement('div');
      container.className = 's360-tool-content';
      main.appendChild(container);

      try {
        tool.init(container);
        tool._initialized = true;
      } catch(e) {
        console.error('[S360] init error for', toolId, e);
        container.innerHTML = '<div class="s360-error">Erro ao carregar tool: ' + toolId + '</div>';
      }
    },

    getActive() { return activeToolId; },
    getTools() { return Object.values(tools); }
  };

  window.S360Tools = S360Tools;

  // --- Sidebar Rendering ---
  function renderSidebar() {
    const sidebar = document.getElementById('s360-sidebar');
    if (!sidebar) return;

    const registeredIds = Object.keys(tools);
    const html = [];

    // 1) Tools registradas (ativas)
    registeredIds.forEach(id => {
      const tool = tools[id];
      const ativo = id === activeToolId ? ' ativo' : '';
      html.push(
        '<div class="s360-tool-card' + ativo + '" data-tool="' + id + '">' +
          '<div class="s360-tool-card-icon">' + tool.icon + '</div>' +
          '<div class="s360-tool-card-info">' +
            '<div class="s360-tool-card-title">' + tool.label + '</div>' +
            '<div class="s360-tool-card-desc">' + (tool.desc || 'Ferramenta societária') + '</div>' +
          '</div>' +
        '</div>'
      );
    });

    // 2) Tools futuras (desabilitadas)
    FUTURE_TOOLS.forEach(ft => {
      html.push(
        '<div class="s360-tool-card s360-tool-card--soon" data-tool="' + ft.id + '">' +
          '<div class="s360-tool-card-icon">' + ft.icon + '</div>' +
          '<div class="s360-tool-card-info">' +
            '<div class="s360-tool-card-title">' + ft.label + '</div>' +
            '<div class="s360-tool-card-desc">' + ft.desc + '</div>' +
          '</div>' +
          '<span class="s360-tool-card-badge">Em breve</span>' +
        '</div>'
      );
    });

    sidebar.innerHTML = html.join('');

    // Event delegation — only for registered tools
    sidebar.onclick = function(e) {
      var card = e.target.closest('.s360-tool-card');
      if (!card || card.classList.contains('s360-tool-card--soon')) return;
      var toolId = card.dataset.tool;
      if (tools[toolId]) {
        S360Tools.activate(toolId);
      }
    };
  }

})();
