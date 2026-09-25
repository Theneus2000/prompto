/**
 * 🏷️ Stamps Dashboard — Controller principal (3 modelos)
 */
(function() {
  'use strict';

  // DOM refs — Geral
  const grid = document.getElementById('stampsGrid');
  const empty = document.getElementById('stampsEmpty');
  const buscaInput = document.getElementById('buscaInput');
  const modalOverlay = document.getElementById('modalOverlay');
  const modalClose = document.getElementById('modalClose');
  const modalTitle = document.getElementById('modalTitle');
  const previewCanvas = document.getElementById('previewCanvas');
  const btnCopiar = document.getElementById('btnCopiar');
  const btnDownload = document.getElementById('btnDownload');
  const btnSalvar = document.getElementById('btnSalvar');
  const toast = document.getElementById('stampToast');
  const confirmOverlay = document.getElementById('confirmOverlay');
  const confirmCancel = document.getElementById('confirmCancel');
  const confirmDelete = document.getElementById('confirmDelete');

  // DOM refs — Tabs
  const modelTabs = document.getElementById('modelTabs');
  const tabBtns = modelTabs.querySelectorAll('.stamp-tab');
  const formCantoneira = document.getElementById('formCantoneira');
  const formProfissional = document.getElementById('formProfissional');
  const formDigital = document.getElementById('formDigital');

  // DOM refs — Cantoneira
  const inputCNPJ = document.getElementById('inputCNPJ');
  const btnBuscar = document.getElementById('btnBuscar');
  const stampAviso = document.getElementById('stampAviso');
  const campoNome = document.getElementById('campoNome');
  const campoEndereco = document.getElementById('campoEndereco');
  const campoBairro = document.getElementById('campoBairro');
  const campoCEP = document.getElementById('campoCEP');
  const campoCidade = document.getElementById('campoCidade');
  const campoUF = document.getElementById('campoUF');

  // DOM refs — Profissional
  const campoProfNome = document.getElementById('campoProfNome');
  const campoProfissao = document.getElementById('campoProfissao');
  const campoRegistro = document.getElementById('campoRegistro');
  const iconPicker = document.getElementById('iconPicker');
  const logoInput = document.getElementById('logoInput');
  const logoPreview = document.getElementById('logoPreview');
  const logoRemove = document.getElementById('logoRemove');
  let iconeSelecionado = 'medico';
  let logoDataUrl = null;

  // DOM refs — Digital
  const campoDigNome = document.getElementById('campoDigNome');
  const campoCPF = document.getElementById('campoCPF');
  const campoCargo = document.getElementById('campoCargo');
  const campoOrgao = document.getElementById('campoOrgao');
  const campoTextoLegal = document.getElementById('campoTextoLegal');

  // Estado
  let modeloAtual = 'cantoneira';
  let pendingDeleteId = null;
  let editandoId = null;

  // --- Inicialização ---
  async function init() {
    popularIconPicker();
    await renderizarGrid();
    setupEventListeners();
  }

  // --- Popular icon picker com SVGs ---
  function popularIconPicker() {
    if (!window.IconCatalog) return;
    iconPicker.innerHTML = Object.entries(IconCatalog).map(([key, item], i) => {
      const ativo = i === 0 ? ' ativo' : '';
      return `<button class="icon-option${ativo}" data-icon="${key}" title="${item.label}">${item.svg}</button>`;
    }).join('');
  }

  // --- Event Listeners ---
  function setupEventListeners() {
    // Botões "Novo Carimbo"
    const btnNovo = document.getElementById('btnNovoCarimbo');
    const btnNovoEmpty = document.getElementById('btnNovoCarimboEmpty');
    if (btnNovo) btnNovo.addEventListener('click', () => abrirModal());
    if (btnNovoEmpty) btnNovoEmpty.addEventListener('click', () => abrirModal());

    // Modal
    modalClose.addEventListener('click', fecharModal);
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) fecharModal();
    });

    // Tabs de modelo
    modelTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.stamp-tab');
      if (!tab) return;
      trocarModelo(tab.dataset.model);
    });

    // Busca CNPJ
    btnBuscar.addEventListener('click', buscarCNPJ);
    inputCNPJ.addEventListener('keydown', (e) => { if (e.key === 'Enter') buscarCNPJ(); });

    // Máscaras
    inputCNPJ.addEventListener('input', (e) => { e.target.value = formatarCNPJ(e.target.value); });
    campoCEP.addEventListener('input', (e) => { e.target.value = formatarCEP(e.target.value); });
    campoCPF.addEventListener('input', (e) => { e.target.value = formatarCPF(e.target.value); });

    // Preview em tempo real — Cantoneira
    [campoNome, campoEndereco, campoBairro, campoCEP, campoCidade, campoUF].forEach(campo => {
      campo.addEventListener('input', atualizarPreview);
    });

    // Preview em tempo real — Profissional
    [campoProfNome, campoProfissao, campoRegistro].forEach(campo => {
      campo.addEventListener('input', atualizarPreview);
    });

    // Icon picker
    iconPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.icon-option');
      if (!btn) return;
      iconPicker.querySelectorAll('.icon-option').forEach(b => b.classList.remove('ativo'));
      btn.classList.add('ativo');
      iconeSelecionado = btn.dataset.icon;
      atualizarPreview();
    });

    // Logo upload
    logoPreview.addEventListener('click', () => logoInput.click());
    logoInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        mostrarToast('Selecione uma imagem');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        logoDataUrl = ev.target.result;
        logoPreview.innerHTML = `<img src="${logoDataUrl}" alt="Logo" />`;
        logoRemove.style.display = 'flex';
        atualizarPreview();
      };
      reader.readAsDataURL(file);
    });
    logoRemove.addEventListener('click', (e) => {
      e.stopPropagation();
      logoDataUrl = null;
      logoInput.value = '';
      logoPreview.innerHTML = '<span class="logo-placeholder">📷 Enviar logo</span>';
      logoRemove.style.display = 'none';
      atualizarPreview();
    });

    // Preview em tempo real — Digital
    [campoDigNome, campoCPF, campoCargo, campoOrgao, campoTextoLegal].forEach(campo => {
      campo.addEventListener('input', atualizarPreview);
    });

    // Ações
    btnCopiar.addEventListener('click', copiarPNG);
    btnDownload.addEventListener('click', downloadPNG);
    btnSalvar.addEventListener('click', salvarCarimbo);

    // Busca
    buscaInput.addEventListener('input', async (e) => { await renderizarGrid(e.target.value); });

    // Event delegation — cards do grid
    grid.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      if (action === 'copiar') await copiarSalvo(id);
      else if (action === 'download') await downloadSalvo(id);
      else if (action === 'editar') await editarSalvo(id);
      else if (action === 'excluir') abrirConfirmExclusao(id);
    });

    // Modal de confirmação
    confirmCancel.addEventListener('click', fecharConfirmExclusao);
    confirmOverlay.addEventListener('click', (e) => {
      if (e.target === confirmOverlay) fecharConfirmExclusao();
    });
    confirmDelete.addEventListener('click', confirmarExclusao);
  }

  // --- Tabs / Modelo ---
  function trocarModelo(modelo) {
    modeloAtual = modelo;

    // Atualizar tabs
    tabBtns.forEach(t => t.classList.toggle('ativo', t.dataset.model === modelo));

    // Mostrar/esconder formulários
    formCantoneira.style.display = modelo === 'cantoneira' ? '' : 'none';
    formProfissional.style.display = modelo === 'profissional' ? '' : 'none';
    formDigital.style.display = modelo === 'digital' ? '' : 'none';

    atualizarPreview();
  }

  // --- Modal ---
  function abrirModal(stampParaEditar = null) {
    limparFormulario();
    if (stampParaEditar) {
      editandoId = stampParaEditar.id;
      modalTitle.textContent = 'Editar Carimbo';
      btnSalvar.textContent = '💾 Atualizar';
      const m = stampParaEditar.modelo || stampParaEditar.dados?.modelo || 'cantoneira';
      trocarModelo(m);

      if (m === 'cantoneira') {
        inputCNPJ.value = stampParaEditar.dados.cnpj || '';
        campoNome.value = stampParaEditar.dados.nome || '';
        campoEndereco.value = stampParaEditar.dados.endereco || '';
        campoBairro.value = stampParaEditar.dados.bairro || '';
        campoCEP.value = stampParaEditar.dados.cep || '';
        campoCidade.value = stampParaEditar.dados.cidade || '';
        campoUF.value = stampParaEditar.dados.uf || '';
      } else if (m === 'profissional') {
        campoProfNome.value = stampParaEditar.dados.nome || '';
        campoProfissao.value = stampParaEditar.dados.profissao || '';
        campoRegistro.value = stampParaEditar.dados.registro || '';
        // Restaurar ícone selecionado
        iconeSelecionado = stampParaEditar.dados.icone || 'medico';
        iconPicker.querySelectorAll('.icon-option').forEach(b => {
          b.classList.toggle('ativo', b.dataset.icon === iconeSelecionado);
        });
        // Restaurar logo
        logoDataUrl = stampParaEditar.dados.logo || null;
        if (logoDataUrl) {
          logoPreview.innerHTML = `<img src="${logoDataUrl}" alt="Logo" />`;
          logoRemove.style.display = 'flex';
        } else {
          logoPreview.innerHTML = '<span class="logo-placeholder">📷 Enviar logo</span>';
          logoRemove.style.display = 'none';
        }
      } else if (m === 'digital') {
        campoDigNome.value = stampParaEditar.dados.nome || '';
        campoCPF.value = stampParaEditar.dados.cpf || '';
        campoCargo.value = stampParaEditar.dados.cargo || '';
        campoOrgao.value = stampParaEditar.dados.orgao || '';
        campoTextoLegal.value = stampParaEditar.dados.textoLegal || '';
      }
    } else {
      editandoId = null;
      modalTitle.textContent = 'Gerar Novo Carimbo';
      btnSalvar.textContent = '💾 Salvar';
      trocarModelo('cantoneira');
    }

    modalOverlay.classList.add('ativo');

    // Focar no primeiro input visível
    if (modeloAtual === 'cantoneira') inputCNPJ.focus();
    else if (modeloAtual === 'profissional') campoProfNome.focus();
    else campoDigNome.focus();

    atualizarPreview();
  }

  function fecharModal() {
    modalOverlay.classList.remove('ativo');
    editandoId = null;
  }

  function limparFormulario() {
    // Cantoneira
    inputCNPJ.value = '';
    campoNome.value = '';
    campoEndereco.value = '';
    campoBairro.value = '';
    campoCEP.value = '';
    campoCidade.value = '';
    campoUF.value = '';
    stampAviso.classList.remove('visivel');

    // Profissional
    campoProfNome.value = '';
    campoProfissao.value = '';
    campoRegistro.value = '';
    iconeSelecionado = 'medico';
    iconPicker.querySelectorAll('.icon-option').forEach(b => {
      b.classList.toggle('ativo', b.dataset.icon === 'medico');
    });
    logoDataUrl = null;
    logoInput.value = '';
    logoPreview.innerHTML = '<span class="logo-placeholder">📷 Enviar logo</span>';
    logoRemove.style.display = 'none';

    // Digital
    campoDigNome.value = '';
    campoCPF.value = '';
    campoCargo.value = '';
    campoOrgao.value = '';
    campoTextoLegal.value = '';

    modalTitle.textContent = 'Gerar Novo Carimbo';
    btnSalvar.textContent = '💾 Salvar';
    editandoId = null;
  }

  // --- Busca CNPJ ---
  async function buscarCNPJ() {
    const cnpj = inputCNPJ.value.replace(/\D/g, '');
    if (cnpj.length !== 14) { mostrarToast('CNPJ inválido'); return; }

    btnBuscar.textContent = '...';
    btnBuscar.disabled = true;

    try {
      const dados = await StampAPI.consultar(cnpj);
      if (dados) {
        campoNome.value = dados.nome;
        campoEndereco.value = dados.endereco;
        campoBairro.value = dados.bairro;
        campoCEP.value = dados.cep;
        campoCidade.value = dados.cidade;
        campoUF.value = dados.uf;
        stampAviso.classList.remove('visivel');
      } else {
        stampAviso.classList.add('visivel');
      }
    } catch (e) {
      stampAviso.classList.add('visivel');
    }

    btnBuscar.textContent = 'Buscar';
    btnBuscar.disabled = false;
    atualizarPreview();
  }

  // --- Dados do formulário (conforme modelo) ---
  function obterDadosFormulario() {
    if (modeloAtual === 'cantoneira') {
      return {
        modelo: 'cantoneira',
        cnpj: inputCNPJ.value || '',
        nome: campoNome.value || '',
        endereco: campoEndereco.value || '',
        bairro: campoBairro.value || '',
        cep: campoCEP.value || '',
        cidade: campoCidade.value || '',
        uf: campoUF.value || ''
      };
    }
    if (modeloAtual === 'profissional') {
      return {
        modelo: 'profissional',
        nome: campoProfNome.value || '',
        profissao: campoProfissao.value || '',
        icone: iconeSelecionado,
        registro: campoRegistro.value || '',
        logo: logoDataUrl || null
      };
    }
    // digital
    return {
      modelo: 'digital',
      nome: campoDigNome.value || '',
      cpf: campoCPF.value || '',
      cargo: campoCargo.value || '',
      orgao: campoOrgao.value || '',
      textoLegal: campoTextoLegal.value || 'Assinado digitalmente conforme MP 2.200-2/2001'
    };
  }

  // --- Preview ---
  async function atualizarPreview() {
    const dados = obterDadosFormulario();
    const hasData = modeloAtual === 'cantoneira'
      ? (dados.nome || dados.cnpj)
      : dados.nome;
    if (!hasData) return;

    try {
      const canvas = await StampRenderer.gerarCanvas(dados);
      const ctx = previewCanvas.getContext('2d');
      previewCanvas.width = canvas.width;
      previewCanvas.height = canvas.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(canvas, 0, 0);
    } catch (e) {
      console.error('[Stamps] Erro no preview:', e);
    }
  }

  // --- Copiar PNG ---
  async function copiarPNG() {
    const dados = obterDadosFormulario();
    try {
      const blob = await StampRenderer.gerarBlob(dados);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      mostrarToast('Carimbo copiado!');
    } catch (e) {
      mostrarToast('Erro ao copiar');
    }
  }

  // --- Download PNG ---
  async function downloadPNG() {
    const dados = obterDadosFormulario();
    try {
      const blob = await StampRenderer.gerarBlob(dados);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const nomeArq = dados.nome || dados.cnpj || 'carimbo';
      a.download = `carimbo-${nomeArq.replace(/\D/g, '').slice(0, 20)}.png`;
      a.click();
      URL.revokeObjectURL(url);
      mostrarToast('Download iniciado!');
    } catch (e) {
      mostrarToast('Erro ao baixar');
    }
  }

  // --- Salvar no histórico ---
  async function salvarCarimbo() {
    const dados = obterDadosFormulario();
    if (!dados.nome) {
      mostrarToast('Preencha pelo menos o nome');
      return;
    }

    try {
      const thumbnail = await StampRenderer.gerarThumbnail(dados);
      const registro = {
        modelo: dados.modelo,
        dados: dados,
        imagemBase64: thumbnail
      };

      if (editandoId) {
        await StampStorage.excluir(editandoId);
        registro.id = editandoId;
        await StampStorage.salvar(registro);
        mostrarToast('Carimbo atualizado!');
      } else {
        await StampStorage.salvar(registro);
        mostrarToast('Carimbo salvo no histórico!');
      }

      fecharModal();
      await renderizarGrid(buscaInput.value);
    } catch (e) {
      console.error('[Stamps] Erro ao salvar:', e);
      mostrarToast('Erro ao salvar');
    }
  }

  // --- Renderizar Grid ---
  async function renderizarGrid(termo = '') {
    const stamps = await StampStorage.buscar(termo);

    if (stamps.length === 0) {
      grid.innerHTML = '';
      empty.style.display = 'block';
      return;
    }

    empty.style.display = 'none';

    const MODELS_ICONS = { cantoneira: '🏢', profissional: '✍️', digital: '📄' };
    const MODELS_LABELS = { cantoneira: 'Cantoneira', profissional: 'Profissional', digital: 'Digital' };

    grid.innerHTML = stamps.map(s => {
      const m = s.modelo || 'cantoneira';
      return `
      <div class="stamp-card" data-id="${s.id}">
        <img class="stamp-card-thumb" src="${s.imagemBase64}" alt="Carimbo" />
        <div class="stamp-card-info">
          <span class="stamp-card-modelo">${MODELS_ICONS[m] || '🏢'} ${MODELS_LABELS[m] || 'Cantoneira'}</span>
          <h3 class="stamp-card-nome">${s.dados.nome || 'Sem nome'}</h3>
        </div>
        <div class="stamp-card-actions">
          <button data-action="copiar" data-id="${s.id}">📋 Copiar</button>
          <button data-action="download" data-id="${s.id}">⬇ Baixar</button>
          <button data-action="editar" data-id="${s.id}">✏️ Editar</button>
          <button class="btn-excluir" data-action="excluir" data-id="${s.id}">🗑 Excluir</button>
        </div>
      </div>
    `}).join('');
  }

  // --- Ações nos stamps salvos ---
  window.copiarSalvo = async function(id) {
    const stamps = await StampStorage.listar();
    const stamp = stamps.find(s => s.id === id);
    if (!stamp) return;
    try {
      const blob = await StampRenderer.gerarBlob(stamp.dados);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      mostrarToast('Carimbo copiado!');
    } catch (e) {
      mostrarToast('Erro ao copiar');
    }
  };

  window.downloadSalvo = async function(id) {
    const stamps = await StampStorage.listar();
    const stamp = stamps.find(s => s.id === id);
    if (!stamp) return;
    try {
      const blob = await StampRenderer.gerarBlob(stamp.dados);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const nomeArq = stamp.dados.nome || stamp.dados.cnpj || 'carimbo';
      a.download = `carimbo-${nomeArq.replace(/\D/g, '').slice(0, 20)}.png`;
      a.click();
      URL.revokeObjectURL(url);
      mostrarToast('Download iniciado!');
    } catch (e) {
      mostrarToast('Erro ao baixar');
    }
  };

  window.editarSalvo = async function(id) {
    const stamps = await StampStorage.listar();
    const stamp = stamps.find(s => s.id === id);
    if (!stamp) return;
    abrirModal(stamp);
  };

  // --- Modal de confirmação de exclusão ---
  function abrirConfirmExclusao(id) {
    pendingDeleteId = id;
    confirmOverlay.classList.add('ativo');
  }

  function fecharConfirmExclusao() {
    confirmOverlay.classList.remove('ativo');
    pendingDeleteId = null;
  }

  async function confirmarExclusao() {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    fecharConfirmExclusao();
    await StampStorage.excluir(id);
    await renderizarGrid(buscaInput.value);
    mostrarToast('Carimbo excluído');
  }

  // --- Utilitários ---
  function formatarCNPJ(v) {
    const d = v.replace(/\D/g, '').slice(0, 14);
    return d
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }

  function formatarCEP(v) {
    const d = v.replace(/\D/g, '').slice(0, 8);
    return d.replace(/(\d{5})(\d)/, '$1-$2');
  }

  function formatarCPF(v) {
    const d = v.replace(/\D/g, '').slice(0, 11);
    return d
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1.$2')
      .replace(/(\d{3})(\d)$/, '$1-$2');
  }

  function mostrarToast(msg) {
    toast.textContent = msg;
    toast.classList.add('visivel');
    setTimeout(() => toast.classList.remove('visivel'), 2500);
  }

  // Iniciar
  init();
})();
