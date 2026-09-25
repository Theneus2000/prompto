/**
 * 📎 Mesclador PDF Tool — Registration for S360 Module
 * Client-side PDF merging via pdf-lib, local download only
 */
(function() {
  'use strict';

  var arquivosSelecionados = [];
  var _listeners = [];
  var _dragIndex = null;

  // Helper: add event listener with tracking for cleanup
  function on(el, evt, fn) {
    if (!el) return;
    el.addEventListener(evt, fn);
    _listeners.push({ el: el, evt: evt, fn: fn });
  }

  // Helper: create element
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function(k) {
        if (k === 'className') el.className = attrs[k];
        else if (k === 'style' && typeof attrs[k] === 'object') Object.assign(el.style, attrs[k]);
        else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        else el.setAttribute(k, attrs[k]);
      });
    }
    if (children) {
      if (typeof children === 'string') el.innerHTML = children;
      else if (Array.isArray(children)) children.forEach(function(c) { if (c) el.appendChild(c); });
      else el.appendChild(children);
    }
    return el;
  }

  // Format bytes
  function fmt(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  // Toast notification
  function showToast(msg, type) {
    var existing = document.querySelector('.mesclador-toast');
    if (existing) existing.remove();
    var t = h('div', { className: 'mesclador-toast mesclador-toast--' + (type || 'success') }, msg);
    document.body.appendChild(t);
    setTimeout(function() { t.classList.add('mesclador-toast--show'); }, 10);
    setTimeout(function() { t.classList.remove('mesclador-toast--show'); }, 3000);
    setTimeout(function() { t.remove(); }, 3500);
  }

  S360Tools.register({
    id: 'mesclador',
    label: 'Mesclador de PDFs',
    icon: '📎',
    desc: 'Una múltiplos PDFs em um único arquivo.',

    init: function(container) {
      arquivosSelecionados = [];
      _listeners = [];

      // --- Build DOM ---
      container.innerHTML = '';

      // Step indicator
      var stepIndicator = h('div', { className: 'mesclador-steps', id: 'mesclador-steps' });
      stepIndicator.innerHTML =
        '<div class="mesclador-step ativo" data-step="1"><span>1</span> Nome</div>' +
        '<div class="mesclador-step-conn"></div>' +
        '<div class="mesclador-step" data-step="2"><span>2</span> Arquivos</div>' +
        '<div class="mesclador-step-conn"></div>' +
        '<div class="mesclador-step" data-step="3"><span>3</span> Resultado</div>';

      // Step 1: Name
      var step1 = h('div', { className: 'mesclador-section ativo', id: 'mesclador-etapa-1' });
      step1.innerHTML =
        '<div class="mesclador-card">' +
          '<label class="mesclador-label">Qual será o nome do arquivo mesclado?</label>' +
          '<input type="text" id="mesclador-nome" class="mesclador-input" placeholder="Ex.: CONTRATO SOCIEDADE JULHO 2026" />' +
          '<button class="mesclador-btn mesclador-btn--primary" id="mesclador-btn-1" disabled>Continuar</button>' +
        '</div>';

      // Step 2: Files
      var step2 = h('div', { className: 'mesclador-section', id: 'mesclador-etapa-2' });
      step2.innerHTML =
        '<div class="mesclador-card">' +
          '<div class="mesclador-dropzone" id="mesclador-dropzone">' +
            '<div class="mesclador-dropzone-icon">📄</div>' +
            '<div class="mesclador-dropzone-text">Clique ou arraste seus PDFs aqui</div>' +
            '<div class="mesclador-dropzone-hint">Apenas arquivos .pdf</div>' +
            '<input type="file" id="mesclador-fileinput" multiple accept=".pdf" style="display:none" />' +
          '</div>' +
          '<div class="mesclador-filelist" id="mesclador-filelist"></div>' +
          '<div class="mesclador-actions">' +
            '<button class="mesclador-btn mesclador-btn--secondary" id="mesclador-back-2">Voltar</button>' +
            '<button class="mesclador-btn mesclador-btn--primary" id="mesclador-btn-2" disabled>Continuar</button>' +
          '</div>' +
        '</div>';

      // Step 3: Result
      var step3 = h('div', { className: 'mesclador-section', id: 'mesclador-etapa-3' });
      step3.innerHTML =
        '<div class="mesclador-card">' +
          '<div class="mesclador-extrato-title">Arquivos selecionados:</div>' +
          '<div class="mesclador-extrato" id="mesclador-extrato"></div>' +
          '<div class="mesclador-result" id="mesclador-result">' +
            '<div class="mesclador-spinner"></div>' +
            '<div class="mesclador-result-text">Mesclando PDFs...</div>' +
          '</div>' +
          '<div class="mesclador-actions">' +
            '<button class="mesclador-btn mesclador-btn--secondary" id="mesclador-back-3">Voltar</button>' +
            '<button class="mesclador-btn mesclador-btn--primary" id="mesclador-btn-nova" style="display:none">Nova Mesclagem</button>' +
          '</div>' +
        '</div>';

      container.appendChild(stepIndicator);
      container.appendChild(step1);
      container.appendChild(step2);
      container.appendChild(step3);

      // --- Load pdf-lib if needed ---
      function ensurePdfLib(cb) {
        if (window.PDFLib) { cb(); return; }
        var s = document.createElement('script');
        s.src = chrome.runtime.getURL('vendor/pdf-lib.min.js');
        s.onload = cb;
        s.onerror = function() { showToast('Erro ao carregar pdf-lib', 'error'); };
        document.head.appendChild(s);
      }

      // --- Navigation ---
      function goToStep(n) {
        for (var i = 1; i <= 3; i++) {
          var sec = document.getElementById('mesclador-etapa-' + i);
          if (sec) sec.classList.toggle('ativo', i === n);
        }
        // Update pills
        var pills = document.querySelectorAll('.mesclador-step');
        pills.forEach(function(p) {
          var s = parseInt(p.dataset.step, 10);
          p.classList.remove('ativo', 'done', 'pending');
          if (s < n) p.classList.add('done');
          else if (s === n) p.classList.add('ativo');
          else p.classList.add('pending');
        });
        // On step 3, merge PDFs
        if (n === 3) mergePdfs();
      }

      // --- Step 1 validation ---
      var nomeInput = document.getElementById('mesclador-nome');
      var btn1 = document.getElementById('mesclador-btn-1');
      on(nomeInput, 'input', function() {
        btn1.disabled = nomeInput.value.trim().length === 0;
      });
      on(btn1, 'click', function() { goToStep(2); });

      // --- Step 2: file handling ---
      var dropzone = document.getElementById('mesclador-dropzone');
      var fileInput = document.getElementById('mesclador-fileinput');
      var fileList = document.getElementById('mesclador-filelist');
      var btn2 = document.getElementById('mesclador-btn-2');
      var back2 = document.getElementById('mesclador-back-2');

      on(dropzone, 'click', function() { fileInput.click(); });
      on(dropzone, 'dragover', function(e) { e.preventDefault(); dropzone.classList.add('mesclador-dropzone--over'); });
      on(dropzone, 'dragleave', function() { dropzone.classList.remove('mesclador-dropzone--over'); });
      on(dropzone, 'drop', function(e) {
        e.preventDefault();
        dropzone.classList.remove('mesclador-dropzone--over');
        addFiles(e.dataTransfer.files);
      });
      on(fileInput, 'change', function() { addFiles(fileInput.files); fileInput.value = ''; });
      on(back2, 'click', function() { goToStep(1); });
      on(btn2, 'click', function() { goToStep(3); });

      function addFiles(files) {
        for (var i = 0; i < files.length; i++) {
          var f = files[i];
          if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
            arquivosSelecionados.push(f);
          }
        }
        renderFileList();
      }

      function renderFileList() {
        fileList.innerHTML = '';
        btn2.disabled = arquivosSelecionados.length === 0;
        arquivosSelecionados.forEach(function(f, i) {
          var item = h('div', { className: 'mesclador-fileitem', draggable: 'true', 'data-index': String(i) });
          item.innerHTML =
            '<div class="mesclador-fileitem-left">' +
              '<span class="mesclador-draghandle">⠿</span>' +
              '<span class="mesclador-fileitem-name">' + f.name + '</span>' +
              '<span class="mesclador-fileitem-size">' + fmt(f.size) + '</span>' +
            '</div>' +
            '<button class="mesclador-fileitem-remove" data-idx="' + i + '">✕</button>';

          // Drag events
          on(item, 'dragstart', function(e) {
            _dragIndex = i;
            item.classList.add('mesclador-fileitem--dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(i));
          });
          on(item, 'dragend', function() {
            item.classList.remove('mesclador-fileitem--dragging');
            _dragIndex = null;
            fileList.querySelectorAll('.mesclador-fileitem--over').forEach(function(el) {
              el.classList.remove('mesclador-fileitem--over');
            });
          });
          on(item, 'dragover', function(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (_dragIndex !== null && i !== _dragIndex) {
              item.classList.add('mesclador-fileitem--over');
            }
          });
          on(item, 'dragleave', function() {
            item.classList.remove('mesclador-fileitem--over');
          });
          on(item, 'drop', function(e) {
            e.preventDefault();
            item.classList.remove('mesclador-fileitem--over');
            var from = parseInt(e.dataTransfer.getData('text/plain'), 10);
            if (isNaN(from) || from === i) return;
            var moved = arquivosSelecionados.splice(from, 1)[0];
            arquivosSelecionados.splice(i, 0, moved);
            renderFileList();
          });

          // Remove button
          var rmBtn = item.querySelector('.mesclador-fileitem-remove');
          on(rmBtn, 'click', function(e) {
            e.stopPropagation();
            arquivosSelecionados.splice(i, 1);
            renderFileList();
          });

          fileList.appendChild(item);
        });
      }

      // --- Step 3: Merge ---
      var back3 = document.getElementById('mesclador-back-3');
      var btnNova = document.getElementById('mesclador-btn-nova');
      on(back3, 'click', function() { goToStep(2); });
      on(btnNova, 'click', function() {
        arquivosSelecionados = [];
        nomeInput.value = '';
        btn1.disabled = true;
        btn2.disabled = true;
        renderFileList();
        goToStep(1);
      });

      function mergePdfs() {
        var extrato = document.getElementById('mesclador-extrato');
        var result = document.getElementById('mesclador-result');

        // Render extrato
        extrato.innerHTML = '';
        arquivosSelecionados.forEach(function(f) {
          var item = h('div', { className: 'mesclador-extrato-item' });
          item.innerHTML = '<span>' + f.name + '</span><span class="mesclador-extrato-size">' + fmt(f.size) + '</span>';
          extrato.appendChild(item);
        });

        // Show spinner
        result.innerHTML = '<div class="mesclador-spinner"></div><div class="mesclador-result-text">Mesclando PDFs...</div>';
        btnNova.style.display = 'none';
        back3.style.display = '';

        ensurePdfLib(function() {
          var PDFDocument = window.PDFLib.PDFDocument;

          PDFDocument.create().then(function(doc) {
            var chain = Promise.resolve();
            arquivosSelecionados.forEach(function(f) {
              chain = chain.then(function() {
                return f.arrayBuffer().then(function(buf) {
                  return PDFDocument.load(buf, { ignoreEncryption: true }).then(function(src) {
                    return doc.copyPages(src, src.getPageIndices()).then(function(pages) {
                      pages.forEach(function(p) { doc.addPage(p); });
                    });
                  });
                });
              });
            });
            return chain.then(function() { return doc.save(); });
          }).then(function(pdfBytes) {
            // Success — show download
            var blob = new Blob([pdfBytes], { type: 'application/pdf' });
            var url = URL.createObjectURL(blob);
            var nome = nomeInput.value.trim();
            if (!nome.toLowerCase().endsWith('.pdf')) nome += '.pdf';

            result.innerHTML =
              '<div class="mesclador-result-success">' +
                '<div class="mesclador-result-icon">✅</div>' +
                '<div class="mesclador-result-text">PDF mesclado com sucesso!</div>' +
                '<div class="mesclador-result-info">' + arquivosSelecionados.length + ' arquivos • ' + fmt(pdfBytes.length) + '</div>' +
                '<a href="' + url + '" download="' + nome + '" class="mesclador-btn mesclador-btn--primary mesclador-download-btn">' +
                  '⬇ Baixar ' + nome +
                '</a>' +
              '</div>';
            btnNova.style.display = '';
            back3.style.display = 'none';
          }).catch(function(err) {
            result.innerHTML =
              '<div class="mesclador-result-error">' +
                '<div class="mesclador-result-icon">⚠️</div>' +
                '<div class="mesclador-result-text">Erro ao mesclar: ' + (err.message || String(err)) + '</div>' +
                '<button class="mesclador-btn mesclador-btn--primary" id="mesclador-retry">Tentar novamente</button>' +
              '</div>';
            btnNova.style.display = '';
            back3.style.display = 'none';
            var retryBtn = document.getElementById('mesclador-retry');
            on(retryBtn, 'click', function() { mergePdfs(); });
          });
        });
      }
    },

    destroy: function() {
      // Clean up listeners
      _listeners.forEach(function(l) {
        try { l.el.removeEventListener(l.evt, l.fn); } catch(e) {}
      });
      _listeners = [];
      arquivosSelecionados = [];
      _dragIndex = null;
    }
  });

})();
