/**
 * 🔗 Central de Links — tool S360
 * Lançador de links salvos: páginas, web apps e programas (protocolo custom)
 * Registro via S360Tools.register — contrato em src/s360/s360-controller.js
 */
(function() {
  'use strict';

  var STORAGE_KEY = 's360_links_v1';
  var BLOCKED_SCHEMES = ['javascript', 'data', 'vbscript', 'file'];

  var SEED = [
    { id: 'seed-cnpj-receita', nome: 'Consulta CNPJ (Receita)', url: 'https://solucoes.receita.fazenda.gov.br/servicos/cnpjreva/cnpjreva_solicit.asp', emoji: '\u{1F50E}', categoria: 'Consultas' },
    { id: 'seed-transparencia', nome: 'Portal da Transparência', url: 'https://portaldatransparencia.gov.br/', emoji: '\u{1F30D}', categoria: 'Consultas' },
    { id: 'seed-brasilapi', nome: 'Consulta CNPJ — BrasilAPI', url: 'https://brasilapi.com.br/', emoji: '\u{1F4E6}', categoria: 'Consultas' },
    { id: 'seed-agenda', nome: 'Google Agenda', url: 'https://calendar.google.com/', emoji: '\u{1F4C5}', categoria: 'Reuniões' },
    { id: 'seed-zoom', nome: 'Zoom', url: 'zoommtg://zoom.us/join', emoji: '\u{1F3A5}', categoria: 'Reuniões' },
    { id: 'seed-drive', nome: 'Google Drive', url: 'https://drive.google.com/', emoji: '\u{1F4C1}', categoria: 'Ferramentas' }
  ];

  var state = { links: [], categoriasOrdem: [], busca: '', storageOk: true, editId: null, pendingDeleteId: null };
  var refs = {};

  // ---------- utils ----------
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'lnk-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  function cloneSeed() {
    return SEED.map(function(s) { return Object.assign({}, s); });
  }

  function sanitizeLinks(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function(item) {
      if (!item || typeof item.nome !== 'string' || typeof item.url !== 'string') return;
      if (!item.nome.trim() || !item.url.trim()) return;
      out.push({
        id: typeof item.id === 'string' && item.id ? item.id : uuid(),
        nome: item.nome.trim(),
        url: item.url.trim(),
        emoji: typeof item.emoji === 'string' && item.emoji.trim() ? item.emoji.trim() : '\u{1F517}',
        categoria: typeof item.categoria === 'string' && item.categoria.trim() ? item.categoria.trim() : 'Sem categoria',
        bang: typeof item.bang === 'string' && /^[a-z0-9._-]{1,20}$/.test(item.bang.trim())
          ? item.bang.trim().toLowerCase() : ''
      });
    });
    return out;
  }

  function extrairDominio(url) {
    try { return new URL(url).hostname || url; } catch (e) { return url; }
  }

  // ---------- ordem das categorias ----------
  // Ordem personalizada persistida em categoriasOrdem; categorias ainda não
  // listadas entram depois, em ordem alfabética.
  function ordenarCategorias(cats) {
    var pos = Object.create(null);
    state.categoriasOrdem.forEach(function(c, i) { pos[c] = i; });
    return cats.slice().sort(function(a, b) {
      var pa = pos[a] === undefined ? Infinity : pos[a];
      var pb = pos[b] === undefined ? Infinity : pos[b];
      if (pa !== pb) return pa - pb;
      return a.localeCompare(b, 'pt-BR');
    });
  }

  function categoriasOrdenadas() {
    var set = Object.create(null);
    state.links.forEach(function(l) { set[l.categoria] = true; });
    return ordenarCategorias(Object.keys(set));
  }

  function moverCategoria(cat, dir) {
    if (!cat || (dir !== 1 && dir !== -1)) return;
    var cats = categoriasOrdenadas();
    var i = cats.indexOf(cat);
    if (i === -1) return;
    var j = i + dir;
    if (j < 0 || j >= cats.length) return;
    var tmp = cats[i]; cats[i] = cats[j]; cats[j] = tmp;
    state.categoriasOrdem = cats;
    saveLinks();
    renderGrid();
    showToast('Categoria reordenada');
  }

  // ---------- storage ----------
  async function loadLinks() {
    try {
      var data = await chrome.storage.local.get([STORAGE_KEY]);
      if (!data[STORAGE_KEY]) {
        var seed = { links: cloneSeed(), categoriasOrdem: [] };
        await chrome.storage.local.set({ [STORAGE_KEY]: seed });
        return { links: seed.links, ordem: [] };
      }
      var stored = data[STORAGE_KEY];
      var ordem = Array.isArray(stored.categoriasOrdem)
        ? stored.categoriasOrdem.filter(function(c) { return typeof c === 'string' && c; })
        : [];
      return { links: sanitizeLinks(stored.links), ordem: ordem };
    } catch (e) {
      console.error('[S360 Links] Falha ao ler storage:', e);
      state.storageOk = false;
      return { links: cloneSeed(), ordem: [] };
    }
  }

  async function saveLinks() {
    if (!state.storageOk) { showToast('Alterações não puderam ser salvas'); return; }
    try {
      await chrome.storage.local.set({
        [STORAGE_KEY]: { links: state.links, categoriasOrdem: state.categoriasOrdem }
      });
    } catch (e) {
      console.error('[S360 Links] Falha ao gravar storage:', e);
      state.storageOk = false;
      showToast('Alterações não puderam ser salvas');
    }
  }

  // ---------- URL / abertura ----------
  function normalizeUrl(raw) {
    var u = String(raw || '').trim();
    if (!u) return null;
    if (!/^[a-z][a-z0-9+.\-]*:/i.test(u)) u = 'https://' + u;
    var m = u.match(/^([a-z][a-z0-9+.\-]*):/i);
    if (!m) return null;
    var scheme = m[1].toLowerCase();
    if (BLOCKED_SCHEMES.indexOf(scheme) !== -1) return null;
    if (scheme === 'http' || scheme === 'https') {
      try {
        var parsed = new URL(u);
        if (!parsed.hostname) return null;
        return parsed.href;
      } catch (e) { return null; }
    }
    // esquema custom: exige "://" (ex.: zoommtg://zoom.us/join)
    if (!/^[a-z][a-z0-9+.\-]*:\/\//i.test(u)) return null;
    return u;
  }

  function openLink(url) {
    var safe = normalizeUrl(url);
    if (!safe) { showToast('Link inválido ou bloqueado'); return; }
    try {
      chrome.tabs.create({ url: safe }, function() {
        if (chrome.runtime.lastError) {
          console.warn('[S360 Links] tabs.create falhou:', chrome.runtime.lastError.message);
          try { window.open(safe, '_blank'); } catch (e) { showToast('Não foi possível abrir o link'); }
        }
      });
    } catch (e) {
      try { window.open(safe, '_blank'); } catch (e2) { showToast('Não foi possível abrir o link'); }
    }
  }

  // ---------- toast ----------
  function showToast(msg) {
    var toast = document.getElementById('linksToast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('visivel');
    setTimeout(function() { toast.classList.remove('visivel'); }, 2500);
  }

  // ---------- render ----------
  function renderGrid() {
    if (!refs.grid) return;
    var q = state.busca.trim().toLowerCase();
    var qb = q.charAt(0) === '!' ? q.slice(1) : q;
    var filtrados = state.links.filter(function(l) {
      if (!q) return true;
      return l.nome.toLowerCase().indexOf(q) !== -1 ||
        l.categoria.toLowerCase().indexOf(q) !== -1 ||
        l.url.toLowerCase().indexOf(q) !== -1 ||
        (l.bang && l.bang.indexOf(qb) !== -1);
    });

    if (!filtrados.length) {
      refs.grid.innerHTML = '';
      refs.empty.style.display = 'block';
      var emptyText = refs.empty.querySelector('.stamps-empty-text');
      if (emptyText) {
        emptyText.textContent = state.links.length
          ? 'Nenhum link corresponde à busca'
          : 'Nenhum link salvo ainda';
      }
      var btnEmpty = document.getElementById('btnNovoLinkEmpty');
      if (btnEmpty) btnEmpty.style.display = state.links.length ? 'none' : '';
      return;
    }
    refs.empty.style.display = 'none';

    var grupos = Object.create(null);
    filtrados.forEach(function(l) {
      if (!grupos[l.categoria]) grupos[l.categoria] = [];
      grupos[l.categoria].push(l);
    });
    var categorias = ordenarCategorias(Object.keys(grupos));
    var todas = categoriasOrdenadas();
    var buscaAtiva = !!q;

    var html = [];
    categorias.forEach(function(cat) {
      var idx = todas.indexOf(cat);
      var podeSubir = !buscaAtiva && idx > 0;
      var podeDescer = !buscaAtiva && idx !== -1 && idx < todas.length - 1;
      html.push('<section class="links-categoria">');
      html.push('<h3 class="links-categoria-titulo">' +
        '<span class="links-categoria-nome">' + escapeHtml(cat) + '</span>' +
        '<span class="links-categoria-contagem">' + grupos[cat].length + '</span>' +
        '<span class="links-categoria-mover">' +
          '<button type="button" data-action="mover-cat" data-dir="-1" data-cat="' + escapeHtml(cat) + '"' +
            (podeSubir ? '' : ' disabled') +
            ' title="Mover para cima" aria-label="Mover ' + escapeHtml(cat) + ' para cima">▲</button>' +
          '<button type="button" data-action="mover-cat" data-dir="1" data-cat="' + escapeHtml(cat) + '"' +
            (podeDescer ? '' : ' disabled') +
            ' title="Mover para baixo" aria-label="Mover ' + escapeHtml(cat) + ' para baixo">▼</button>' +
        '</span>' +
      '</h3>');
      html.push('<div class="links-grid">');
      grupos[cat].forEach(function(l) {
        html.push(
          '<article class="links-card" data-action="abrir" data-id="' + escapeHtml(l.id) +
            '" title="Abrir ' + escapeHtml(l.nome) + '">' +
            '<div class="links-card-emoji">' + escapeHtml(l.emoji) + '</div>' +
            '<div class="links-card-info">' +
              '<div class="links-card-nome">' + escapeHtml(l.nome) +
                (l.bang ? ' <span class="links-card-bang">' + escapeHtml(l.bang) + '</span>' : '') + '</div>' +
              '<div class="links-card-url">' + escapeHtml(extrairDominio(l.url)) + '</div>' +
            '</div>' +
            '<div class="links-card-actions">' +
              '<button data-action="editar" data-id="' + escapeHtml(l.id) + '" title="Editar">\u{270F}\u{FE0F}</button>' +
              '<button data-action="excluir" data-id="' + escapeHtml(l.id) + '" title="Excluir">\u{1F5D1}</button>' +
            '</div>' +
          '</article>'
        );
      });
      html.push('</div></section>');
    });
    refs.grid.innerHTML = html.join('');
  }

  function atualizarDatalistCategorias() {
    var dl = document.getElementById('linksCategoriasDatalist');
    if (!dl) return;
    var cats = Object.create(null);
    state.links.forEach(function(l) { cats[l.categoria] = true; });
    dl.innerHTML = Object.keys(cats).sort(function(a, b) { return a.localeCompare(b, 'pt-BR'); })
      .map(function(c) { return '<option value="' + escapeHtml(c) + '">'; }).join('');
  }

  // ---------- form ----------
  function mostrarErro(msg) {
    var erro = document.getElementById('linksErro');
    if (!erro) return;
    erro.textContent = msg;
    erro.style.display = 'block';
  }

  function abrirForm(id) {
    state.editId = id;
    atualizarDatalistCategorias();
    var erro = document.getElementById('linksErro');
    if (erro) erro.style.display = 'none';
    var overlay = document.getElementById('linksModalOverlay');
    if (id) {
      var link = state.links.find(function(l) { return l.id === id; });
      if (!link) return;
      document.getElementById('linksModalTitle').textContent = 'Editar Link';
      document.getElementById('linksCampoNome').value = link.nome;
      document.getElementById('linksCampoUrl').value = link.url;
      document.getElementById('linksCampoEmoji').value = link.emoji;
      document.getElementById('linksCampoCategoria').value = link.categoria;
      document.getElementById('linksCampoBang').value = link.bang || '';
    } else {
      document.getElementById('linksModalTitle').textContent = 'Novo Link';
      document.getElementById('linksCampoNome').value = '';
      document.getElementById('linksCampoUrl').value = '';
      document.getElementById('linksCampoEmoji').value = '\u{1F517}';
      document.getElementById('linksCampoCategoria').value = '';
      document.getElementById('linksCampoBang').value = '';
    }
    overlay.classList.add('ativo');
    setTimeout(function() {
      var nome = document.getElementById('linksCampoNome');
      if (nome) nome.focus();
    }, 50);
  }

  function fecharForm() {
    var overlay = document.getElementById('linksModalOverlay');
    if (overlay) overlay.classList.remove('ativo');
    state.editId = null;
  }

  function salvarForm() {
    var nome = document.getElementById('linksCampoNome').value.trim();
    var urlRaw = document.getElementById('linksCampoUrl').value.trim();
    var emoji = document.getElementById('linksCampoEmoji').value.trim() || '\u{1F517}';
    var categoria = document.getElementById('linksCampoCategoria').value.trim() || 'Sem categoria';
    // Aceita "eso", "!eso", " ESO " — o "!" é só da barra Ctrl+Space, não do campo
    var bangRaw = document.getElementById('linksCampoBang').value.trim().toLowerCase().replace(/^!+/, '').trim();
    var bang = '';
    if (bangRaw) {
      if (!/^[a-z0-9._-]{1,20}$/.test(bangRaw)) {
        mostrarErro('Gatilho inválido: use letras minúsculas, números, hífen, ponto ou underline (máx. 20 caracteres).');
        return;
      }
      var bangDuplicado = state.links.some(function(l) { return l.bang === bangRaw && l.id !== state.editId; });
      if (bangDuplicado) {
        mostrarErro('Já existe um link com o gatilho "' + bangRaw + '".');
        return;
      }
      bang = bangRaw;
    }

    if (!nome) { mostrarErro('Informe um nome.'); return; }
    var url = normalizeUrl(urlRaw);
    if (!url) {
      mostrarErro('URL inválida. Use https://... ou protocolo como zoommtg:// (javascript:, data: e file: são bloqueados).');
      return;
    }

    if (state.editId) {
      var idx = state.links.findIndex(function(l) { return l.id === state.editId; });
      if (idx !== -1) state.links[idx] = { id: state.editId, nome: nome, url: url, emoji: emoji, categoria: categoria, bang: bang };
    } else {
      state.links.push({ id: uuid(), nome: nome, url: url, emoji: emoji, categoria: categoria, bang: bang });
    }
    saveLinks();
    fecharForm();
    renderGrid();
    showToast('Link salvo');
  }

  // ---------- exclusão ----------
  function abrirConfirm(id) {
    state.pendingDeleteId = id;
    var overlay = document.getElementById('linksConfirmOverlay');
    if (overlay) overlay.classList.add('ativo');
  }

  function fecharConfirm() {
    state.pendingDeleteId = null;
    var overlay = document.getElementById('linksConfirmOverlay');
    if (overlay) overlay.classList.remove('ativo');
  }

  function confirmarExcluir() {
    if (state.pendingDeleteId) {
      state.links = state.links.filter(function(l) { return l.id !== state.pendingDeleteId; });
      saveLinks();
      renderGrid();
      showToast('Link excluído');
    }
    fecharConfirm();
  }

  // ---------- delegação de eventos ----------
  function onContainerClick(e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var action = el.dataset.action;
    var id = el.dataset.id || null;
    if (action === 'abrir') {
      var link = state.links.find(function(l) { return l.id === id; });
      if (link) openLink(link.url);
    } else if (action === 'editar') {
      abrirForm(id);
    } else if (action === 'excluir') {
      abrirConfirm(id);
    } else if (action === 'novo') {
      abrirForm(null);
    } else if (action === 'mover-cat') {
      moverCategoria(el.dataset.cat, parseInt(el.dataset.dir, 10));
    }
  }

  // ---------- registro ----------
  S360Tools.register({
    id: 'links',
    label: 'Central de Links',
    icon: '\u{1F517}',
    desc: 'Abra páginas, web apps e programas salvos.',

    init: function(container) {
      container.innerHTML = [
        '<div class="links-toolbar">',
          '<div class="stamps-search">',
            '<input type="text" id="linksBusca" placeholder="Buscar por nome, URL, gatilho ou categoria..." />',
          '</div>',
          '<button class="btn-novo-carimbo" data-action="novo">+ Novo link</button>',
        '</div>',
        '<div class="links-categorias" id="linksGrid"></div>',
        '<div class="stamps-empty" id="linksEmpty" style="display:none;">',
          '<div class="stamps-empty-icon">\u{1F517}</div>',
          '<div class="stamps-empty-text">Nenhum link salvo ainda</div>',
          '<button class="btn-novo-carimbo" data-action="novo" id="btnNovoLinkEmpty">+ Adicionar primeiro link</button>',
        '</div>',

        '<div class="stamp-modal-overlay" id="linksModalOverlay">',
          '<div class="stamp-modal">',
            '<div class="stamp-modal-header">',
              '<h2 id="linksModalTitle">Novo Link</h2>',
              '<button class="stamp-modal-close" id="linksModalClose">&times;</button>',
            '</div>',
            '<div class="stamp-form">',
              '<div class="campo-completo">',
                '<label>Nome</label>',
                '<input type="text" id="linksCampoNome" placeholder="Ex: Reunião semanal" />',
              '</div>',
              '<div class="campo-completo">',
                '<label>URL</label>',
                '<input type="text" id="linksCampoUrl" placeholder="https://... ou zoommtg://..." />',
                '<small class="links-erro" id="linksErro" style="display:none;"></small>',
              '</div>',
              '<div class="campo-completo">',
                '<label>Emoji</label>',
                '<input type="text" id="linksCampoEmoji" maxlength="4" placeholder="\u{1F517}" />',
              '</div>',
              '<div class="campo-completo">',
                '<label>Categoria</label>',
                '<input type="text" id="linksCampoCategoria" list="linksCategoriasDatalist" placeholder="Ex: Consultas" />',
                '<datalist id="linksCategoriasDatalist"></datalist>',
              '</div>',
              '<div class="campo-completo">',
                '<label>Gatilho (bang) — opcional</label>',
                '<input type="text" id="linksCampoBang" maxlength="20" placeholder="Ex: eso, agente_consignado — digite na barra Ctrl+Space" />',
              '</div>',
            '</div>',
            '<div class="stamp-modal-actions">',
              '<button class="btn-salvar" id="linksSalvar">\u{1F4BE} Salvar</button>',
            '</div>',
          '</div>',
        '</div>',

        '<div class="stamp-toast" id="linksToast"></div>',

        '<div class="confirm-overlay" id="linksConfirmOverlay">',
          '<div class="confirm-modal">',
            '<div class="confirm-icon">\u{1F5D1}\u{FE0F}</div>',
            '<h3 class="confirm-title">Excluir link?</h3>',
            '<p class="confirm-text">Esta ação não pode ser desfeita.</p>',
            '<div class="confirm-actions">',
              '<button class="confirm-btn-cancel" id="linksConfirmCancel">Cancelar</button>',
              '<button class="confirm-btn-delete" id="linksConfirmDelete">Excluir</button>',
            '</div>',
          '</div>',
        '</div>'
      ].join('');

      refs = {
        grid: document.getElementById('linksGrid'),
        empty: document.getElementById('linksEmpty'),
        busca: document.getElementById('linksBusca')
      };

      state.busca = '';
      state.editId = null;
      state.pendingDeleteId = null;

      container.addEventListener('click', onContainerClick);
      refs.busca.addEventListener('input', function() {
        state.busca = refs.busca.value;
        renderGrid();
      });
      document.getElementById('linksModalClose').addEventListener('click', fecharForm);
      document.getElementById('linksModalOverlay').addEventListener('click', function(e) {
        if (e.target === e.currentTarget) fecharForm();
      });
      document.getElementById('linksSalvar').addEventListener('click', salvarForm);
      document.getElementById('linksConfirmCancel').addEventListener('click', fecharConfirm);
      document.getElementById('linksConfirmDelete').addEventListener('click', confirmarExcluir);
      document.getElementById('linksConfirmOverlay').addEventListener('click', function(e) {
        if (e.target === e.currentTarget) fecharConfirm();
      });

      refs.grid.innerHTML = '<div class="links-loading">Carregando links…</div>';
      loadLinks().then(function(res) {
        state.links = res.links;
        state.categoriasOrdem = res.ordem;
        if (!state.storageOk) showToast('Alterações não puderam ser salvas');
        renderGrid();
      });
    },

    destroy: function() {
      refs = {};
      state.busca = '';
      state.editId = null;
      state.pendingDeleteId = null;
    }
  });

})();
