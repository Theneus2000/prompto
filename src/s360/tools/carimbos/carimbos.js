/**
 * 🏷️ Carimbos Tool — Registration for S360 Module
 * Adapted from stamps.js to work as an S360 tool
 */
(function() {
  'use strict';

  S360Tools.register({
    id: 'carimbos',
    label: 'Gestor de Carimbos',
    icon: '🏷️',
    desc: 'Gestor de carimbos com assinatura de Carimbos.',

    init: function(container) {
      // --- Build DOM ---
      container.innerHTML = `
        <div class="stamps-search">
          <input type="text" id="buscaInput" placeholder="🔍 Buscar por CNPJ ou nome..." />
        </div>
        <div style="padding: 0 28px 8px;">
          <button class="btn-novo-carimbo" id="btnNovoCarimbo">+ Novo Carimbo</button>
        </div>
        <div class="stamps-grid" id="stampsGrid"></div>
        <div class="stamps-empty" id="stampsEmpty" style="display:none;">
          <div class="stamps-empty-icon">🏷️</div>
          <div class="stamps-empty-text">Nenhum carimbo salvo ainda</div>
          <button class="btn-novo-carimbo" id="btnNovoCarimboEmpty">+ Criar Primeiro Carimbo</button>
        </div>

        <!-- MODAL: NOVO CARIMBO -->
        <div class="stamp-modal-overlay" id="modalOverlay">
          <div class="stamp-modal">
            <div class="stamp-modal-header">
              <h2 id="modalTitle">Gerar Novo Carimbo</h2>
              <button class="stamp-modal-close" id="modalClose">&times;</button>
            </div>
            <div class="stamp-model-tabs" id="modelTabs">
              <button class="stamp-tab ativo" data-model="cantoneira">🏢 Cantoneira</button>
              <button class="stamp-tab" data-model="profissional">✍️ Profissional</button>
              <button class="stamp-tab" data-model="digital">📄 Digital</button>
            </div>

            <!-- FORMULÁRIO: CANTONEIRA -->
            <div class="stamp-form-section" id="formCantoneira">
              <div class="stamp-cnpj-row">
                <input type="text" id="inputCNPJ" placeholder="00.000.000/0000-00" maxlength="18" />
                <button id="btnBuscar">Buscar</button>
              </div>
              <div class="stamp-aviso" id="stampAviso">
                ⚠️ Não foi possível consultar a API. Preencha os dados manualmente.
              </div>
              <div class="stamp-form">
                <div class="campo-completo">
                  <label for="campoNome">Nome / Razão Social</label>
                  <input type="text" id="campoNome" placeholder="Razão Social da Empresa" />
                </div>
                <div class="campo-completo">
                  <label for="campoEndereco">Endereço</label>
                  <input type="text" id="campoEndereco" placeholder="Rua, Número, Complemento" />
                </div>
                <div>
                  <label for="campoBairro">Bairro</label>
                  <input type="text" id="campoBairro" placeholder="Bairro" />
                </div>
                <div>
                  <label for="campoCEP">CEP</label>
                  <input type="text" id="campoCEP" placeholder="00000-000" maxlength="9" />
                </div>
                <div>
                  <label for="campoCidade">Cidade</label>
                  <input type="text" id="campoCidade" placeholder="Cidade" />
                </div>
                <div>
                  <label for="campoUF">UF</label>
                  <input type="text" id="campoUF" placeholder="SP" maxlength="2" class="campo-uf" />
                </div>
              </div>
            </div>

            <!-- FORMULÁRIO: ASSINATURA PROFISSIONAL -->
            <div class="stamp-form-section" id="formProfissional" style="display:none;">
              <div class="stamp-form">
                <div class="campo-completo">
                  <label for="campoProfNome">Nome Completo</label>
                  <input type="text" id="campoProfNome" placeholder="Dr. João da Silva" />
                </div>
                <div class="campo-completo">
                  <label for="campoProfissao">Profissão</label>
                  <input type="text" id="campoProfissao" placeholder="Ex: Médico, Advogado, Dentista..." list="listaProfissoes" />
                  <datalist id="listaProfissoes">
                    <option value="Médico">
                    <option value="Advogado">
                    <option value="Dentista">
                    <option value="Farmacêutico">
                    <option value="Veterinário">
                    <option value="Nutricionista">
                    <option value="Psicólogo">
                    <option value="Engenheiro">
                    <option value="Contador">
                    <option value="Arquiteto">
                    <option value="Professor">
                    <option value="Enfermeiro">
                    <option value="Fisioterapeuta">
                    <option value="Odontólogo">
                    <option value="Biomedicino">
                    <option value="Relações Públicas">
                  </datalist>
                </div>
                <div class="campo-completo">
                  <label for="campoRegistro">Registro / Conselho</label>
                  <input type="text" id="campoRegistro" placeholder="Ex: CRM 12345 / SP" />
                </div>
                <div class="campo-completo">
                  <label for="logoUploadArea">Logo (opcional)</label>
                  <div class="logo-upload-area" id="logoUploadArea">
                    <input type="file" id="logoInput" accept="image/*" style="display:none;" />
                    <div class="logo-preview" id="logoPreview">
                      <span class="logo-placeholder">📷 Enviar logo</span>
                    </div>
                    <button class="logo-remove" id="logoRemove" title="Remover logo" style="display:none;">✕</button>
                  </div>
                </div>
                <div class="campo-completo">
                  <p class="stamp-campo-label" id="labelIcone">Ícone (quando sem logo)</p>
                  <div class="icon-picker" id="iconPicker" role="group" aria-labelledby="labelIcone"></div>
                </div>
              </div>
            </div>

            <!-- FORMULÁRIO: ASSINATURA DIGITAL -->
            <div class="stamp-form-section" id="formDigital" style="display:none;">
              <div class="stamp-form">
                <div class="campo-completo">
                  <label for="campoDigNome">Nome Completo</label>
                  <input type="text" id="campoDigNome" placeholder="Marco Antonio Bezerra" />
                </div>
                <div class="campo-completo">
                  <label for="campoCPF">CPF</label>
                  <input type="text" id="campoCPF" placeholder="000.000.000-00" maxlength="14" />
                </div>
                <div class="campo-completo">
                  <label for="campoCargo">Cargo / Função</label>
                  <input type="text" id="campoCargo" placeholder="Analista de RH" />
                </div>
                <div class="campo-completo">
                  <label for="campoOrgao">Órgão / Empresa</label>
                  <input type="text" id="campoOrgao" placeholder="Prefeitura de São Paulo" />
                </div>
                <div class="campo-completo">
                  <label for="campoTextoLegal">Texto Legal</label>
                  <input type="text" id="campoTextoLegal" placeholder="Assinado digitalmente conforme MP 2.200-2/2001" />
                </div>
              </div>
            </div>

            <!-- Preview -->
            <div class="stamp-preview" id="stampPreview">
              <canvas id="previewCanvas" width="720" height="405"></canvas>
            </div>

            <!-- Ações -->
            <div class="stamp-modal-actions">
              <button class="btn-copiar" id="btnCopiar">📋 Copiar</button>
              <button class="btn-download" id="btnDownload">⬇ Download</button>
              <button class="btn-salvar" id="btnSalvar">💾 Salvar</button>
            </div>
          </div>
        </div>

        <!-- TOAST -->
        <div class="stamp-toast" id="stampToast"></div>

        <!-- MODAL: CONFIRMAR EXCLUSÃO -->
        <div class="confirm-overlay" id="confirmOverlay">
          <div class="confirm-modal">
            <div class="confirm-icon">🗑️</div>
            <h3 class="confirm-title">Excluir carimbo?</h3>
            <p class="confirm-text">Esta ação não pode ser desfeita.</p>
            <div class="confirm-actions">
              <button class="confirm-btn-cancel" id="confirmCancel">Cancelar</button>
              <button class="confirm-btn-delete" id="confirmDelete">Excluir</button>
            </div>
          </div>
        </div>
      `;

      // --- DOM refs ---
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
      const modelTabs = document.getElementById('modelTabs');
      const tabBtns = modelTabs.querySelectorAll('.stamp-tab');
      const formCantoneira = document.getElementById('formCantoneira');
      const formProfissional = document.getElementById('formProfissional');
      const formDigital = document.getElementById('formDigital');
      const inputCNPJ = document.getElementById('inputCNPJ');
      const btnBuscar = document.getElementById('btnBuscar');
      const stampAviso = document.getElementById('stampAviso');
      const campoNome = document.getElementById('campoNome');
      const campoEndereco = document.getElementById('campoEndereco');
      const campoBairro = document.getElementById('campoBairro');
      const campoCEP = document.getElementById('campoCEP');
      const campoCidade = document.getElementById('campoCidade');
      const campoUF = document.getElementById('campoUF');
      const campoProfNome = document.getElementById('campoProfNome');
      const campoProfissao = document.getElementById('campoProfissao');
      const campoRegistro = document.getElementById('campoRegistro');
      const iconPicker = document.getElementById('iconPicker');
      const logoInput = document.getElementById('logoInput');
      const logoPreview = document.getElementById('logoPreview');
      const logoRemove = document.getElementById('logoRemove');
      const campoDigNome = document.getElementById('campoDigNome');
      const campoCPF = document.getElementById('campoCPF');
      const campoCargo = document.getElementById('campoCargo');
      const campoOrgao = document.getElementById('campoOrgao');
      const campoTextoLegal = document.getElementById('campoTextoLegal');

      // Estado
      let modeloAtual = 'cantoneira';
      let pendingDeleteId = null;
      let editandoId = null;
      let iconeSelecionado = 'medico';
      let logoDataUrl = null;
      const listeners = [];

      // Helper to add event listeners (for cleanup)
      function on(el, evt, fn, opts) {
        if (!el) return;
        el.addEventListener(evt, fn, opts);
        listeners.push([el, evt, fn, opts]);
      }

      // --- Popular icon picker ---
      function popularIconPicker() {
        if (!window.IconCatalog) return;
        iconPicker.innerHTML = Object.entries(IconCatalog).map(([key, item], i) => {
          const ativo = i === 0 ? ' ativo' : '';
          return `<button class="icon-option${ativo}" data-icon="${key}" title="${item.label}">${item.svg}</button>`;
        }).join('');
      }

      // --- Tabs / Modelo ---
      function trocarModelo(modelo) {
        modeloAtual = modelo;
        tabBtns.forEach(t => t.classList.toggle('ativo', t.dataset.model === modelo));
        formCantoneira.style.display = modelo === 'cantoneira' ? '' : 'none';
        formProfissional.style.display = modelo === 'profissional' ? '' : 'none';
        formDigital.style.display = modelo === 'digital' ? '' : 'none';
        atualizarPreview();
      }

      // --- Modal ---
      function abrirModal(stampParaEditar) {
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
            iconeSelecionado = stampParaEditar.dados.icone || 'medico';
            iconPicker.querySelectorAll('.icon-option').forEach(b => {
              b.classList.toggle('ativo', b.dataset.icon === iconeSelecionado);
            });
            logoDataUrl = stampParaEditar.dados.logo || null;
            if (logoDataUrl) {
              logoPreview.innerHTML = '<img src="' + logoDataUrl + '" alt="Logo" />';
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
        inputCNPJ.value = '';
        campoNome.value = '';
        campoEndereco.value = '';
        campoBairro.value = '';
        campoCEP.value = '';
        campoCidade.value = '';
        campoUF.value = '';
        stampAviso.classList.remove('visivel');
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

      // --- Dados do formulário ---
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
        const hasData = modeloAtual === 'cantoneira' ? (dados.nome || dados.cnpj) : dados.nome;
        if (!hasData) return;
        try {
          const canvas = await StampRenderer.gerarCanvas(dados);
          const ctx = previewCanvas.getContext('2d');
          previewCanvas.width = canvas.width;
          previewCanvas.height = canvas.height;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(canvas, 0, 0);
        } catch (e) {
          console.error('[Carimbos] Erro no preview:', e);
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
          a.download = 'carimbo-' + nomeArq.replace(/\D/g, '').slice(0, 20) + '.png';
          a.click();
          URL.revokeObjectURL(url);
          mostrarToast('Download iniciado!');
        } catch (e) {
          mostrarToast('Erro ao baixar');
        }
      }

      // --- Salvar ---
      async function salvarCarimbo() {
        const dados = obterDadosFormulario();
        if (!dados.nome) { mostrarToast('Preencha pelo menos o nome'); return; }
        try {
          const thumbnail = await StampRenderer.gerarThumbnail(dados);
          const registro = { modelo: dados.modelo, dados: dados, imagemBase64: thumbnail };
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
          console.error('[Carimbos] Erro ao salvar:', e);
          mostrarToast('Erro ao salvar');
        }
      }

      // --- Renderizar Grid ---
      async function renderizarGrid(termo) {
        termo = termo || '';
        const stamps = await StampStorage.buscar(termo);
        if (stamps.length === 0) {
          grid.innerHTML = '';
          empty.style.display = 'block';
          return;
        }
        empty.style.display = 'none';
        const MODELS_ICONS = { cantoneira: '🏢', profissional: '✍️', digital: '📄' };
        const MODELS_LABELS = { cantoneira: 'Cantoneira', profissional: 'Profissional', digital: 'Digital' };
        grid.innerHTML = stamps.map(function(s) {
          var m = s.modelo || 'cantoneira';
          return '<div class="stamp-card" data-id="' + s.id + '">' +
            '<img class="stamp-card-thumb" src="' + s.imagemBase64 + '" alt="Carimbo" />' +
            '<div class="stamp-card-info">' +
              '<span class="stamp-card-modelo">' + (MODELS_ICONS[m] || '🏢') + ' ' + (MODELS_LABELS[m] || 'Cantoneira') + '</span>' +
              '<h3 class="stamp-card-nome">' + (s.dados.nome || 'Sem nome') + '</h3>' +
            '</div>' +
            '<div class="stamp-card-actions">' +
              '<button data-action="copiar" data-id="' + s.id + '">📋 Copiar</button>' +
              '<button data-action="download" data-id="' + s.id + '">⬇ Baixar</button>' +
              '<button data-action="editar" data-id="' + s.id + '">✏️ Editar</button>' +
              '<button class="btn-excluir" data-action="excluir" data-id="' + s.id + '">🗑 Excluir</button>' +
            '</div>' +
          '</div>';
        }).join('');
      }

      // --- Ações nos stamps salvos ---
      async function copiarSalvo(id) {
        const stamps = await StampStorage.listar();
        const stamp = stamps.find(function(s) { return s.id === id; });
        if (!stamp) return;
        try {
          const blob = await StampRenderer.gerarBlob(stamp.dados);
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          mostrarToast('Carimbo copiado!');
        } catch (e) {
          mostrarToast('Erro ao copiar');
        }
      }

      async function downloadSalvo(id) {
        const stamps = await StampStorage.listar();
        const stamp = stamps.find(function(s) { return s.id === id; });
        if (!stamp) return;
        try {
          const blob = await StampRenderer.gerarBlob(stamp.dados);
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          const nomeArq = stamp.dados.nome || stamp.dados.cnpj || 'carimbo';
          a.download = 'carimbo-' + nomeArq.replace(/\D/g, '').slice(0, 20) + '.png';
          a.click();
          URL.revokeObjectURL(url);
          mostrarToast('Download iniciado!');
        } catch (e) {
          mostrarToast('Erro ao baixar');
        }
      }

      async function editarSalvo(id) {
        const stamps = await StampStorage.listar();
        const stamp = stamps.find(function(s) { return s.id === id; });
        if (!stamp) return;
        abrirModal(stamp);
      }

      // --- Modal exclusão ---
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
        var id = pendingDeleteId;
        fecharConfirmExclusao();
        await StampStorage.excluir(id);
        await renderizarGrid(buscaInput.value);
        mostrarToast('Carimbo excluído');
      }

      // --- Utilitários ---
      function formatarCNPJ(v) {
        var d = v.replace(/\D/g, '').slice(0, 14);
        return d.replace(/^(\d{2})(\d)/, '$1.$2')
          .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
          .replace(/\.(\d{3})(\d)/, '.$1/$2')
          .replace(/(\d{4})(\d)/, '$1-$2');
      }

      function formatarCEP(v) {
        var d = v.replace(/\D/g, '').slice(0, 8);
        return d.replace(/(\d{5})(\d)/, '$1-$2');
      }

      function formatarCPF(v) {
        var d = v.replace(/\D/g, '').slice(0, 11);
        return d.replace(/^(\d{3})(\d)/, '$1.$2')
          .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
          .replace(/\.(\d{3})(\d)/, '.$1.$2')
          .replace(/(\d{3})(\d)$/, '$1-$2');
      }

      function mostrarToast(msg) {
        toast.textContent = msg;
        toast.classList.add('visivel');
        setTimeout(function() { toast.classList.remove('visivel'); }, 2500);
      }

      // --- Bind Events ---
      on(document.getElementById('btnNovoCarimbo'), 'click', function() { abrirModal(); });
      on(document.getElementById('btnNovoCarimboEmpty'), 'click', function() { abrirModal(); });
      on(modalClose, 'click', fecharModal);
      on(modalOverlay, 'click', function(e) { if (e.target === modalOverlay) fecharModal(); });

      on(modelTabs, 'click', function(e) {
        var tab = e.target.closest('.stamp-tab');
        if (!tab) return;
        trocarModelo(tab.dataset.model);
      });

      on(btnBuscar, 'click', buscarCNPJ);
      on(inputCNPJ, 'keydown', function(e) { if (e.key === 'Enter') buscarCNPJ(); });
      on(inputCNPJ, 'input', function(e) { e.target.value = formatarCNPJ(e.target.value); });
      on(campoCEP, 'input', function(e) { e.target.value = formatarCEP(e.target.value); });
      on(campoCPF, 'input', function(e) { e.target.value = formatarCPF(e.target.value); });

      [campoNome, campoEndereco, campoBairro, campoCEP, campoCidade, campoUF].forEach(function(campo) {
        on(campo, 'input', atualizarPreview);
      });
      [campoProfNome, campoProfissao, campoRegistro].forEach(function(campo) {
        on(campo, 'input', atualizarPreview);
      });

      on(iconPicker, 'click', function(e) {
        var btn = e.target.closest('.icon-option');
        if (!btn) return;
        iconPicker.querySelectorAll('.icon-option').forEach(function(b) { b.classList.remove('ativo'); });
        btn.classList.add('ativo');
        iconeSelecionado = btn.dataset.icon;
        atualizarPreview();
      });

      on(logoPreview, 'click', function() { logoInput.click(); });
      on(logoInput, 'change', function(e) {
        var file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) { mostrarToast('Selecione uma imagem'); return; }
        var reader = new FileReader();
        reader.onload = function(ev) {
          logoDataUrl = ev.target.result;
          logoPreview.innerHTML = '<img src="' + logoDataUrl + '" alt="Logo" />';
          logoRemove.style.display = 'flex';
          atualizarPreview();
        };
        reader.readAsDataURL(file);
      });
      on(logoRemove, 'click', function(e) {
        e.stopPropagation();
        logoDataUrl = null;
        logoInput.value = '';
        logoPreview.innerHTML = '<span class="logo-placeholder">📷 Enviar logo</span>';
        logoRemove.style.display = 'none';
        atualizarPreview();
      });

      [campoDigNome, campoCPF, campoCargo, campoOrgao, campoTextoLegal].forEach(function(campo) {
        on(campo, 'input', atualizarPreview);
      });

      on(btnCopiar, 'click', copiarPNG);
      on(btnDownload, 'click', downloadPNG);
      on(btnSalvar, 'click', salvarCarimbo);
      on(buscaInput, 'input', async function(e) { await renderizarGrid(e.target.value); });

      on(grid, 'click', async function(e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.dataset.action;
        var id = btn.dataset.id;
        if (action === 'copiar') await copiarSalvo(id);
        else if (action === 'download') await downloadSalvo(id);
        else if (action === 'editar') await editarSalvo(id);
        else if (action === 'excluir') abrirConfirmExclusao(id);
      });

      on(confirmCancel, 'click', fecharConfirmExclusao);
      on(confirmOverlay, 'click', function(e) { if (e.target === confirmOverlay) fecharConfirmExclusao(); });
      on(confirmDelete, 'click', confirmarExclusao);

      // --- Init ---
      popularIconPicker();
      renderizarGrid();
    },

    destroy: function() {
      // Event listeners are on elements inside the container,
      // which gets cleared by the shell — no manual cleanup needed.
    }
  });

})();
