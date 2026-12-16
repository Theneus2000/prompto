/**
 * ⏰ Página do Despertador (src/lembretes/lembretes.html)
 * Lista/cria/cancela lembretes e mostra o aviso quando um toca. Também é o
 * único lugar onde a permissão opcional `notifications` é pedida (exige gesto
 * do usuário numa página da extensão). Toda a lógica de agenda fica no
 * background (src/background/lembretes.js); aqui só UI + mensagens.
 */
(function () {
  'use strict';

  var S = window.PromptoShared;
  var lang = 'pt-BR';
  var params = new URLSearchParams(location.search);
  var tocandoId = params.get('tocando') || '';
  var ehJanela = !!tocandoId; // aberta como janelinha de aviso
  var cache = [];

  var $ = function (id) { return document.getElementById(id); };

  function t(chave, reserva) {
    try {
      var d = (typeof translations !== 'undefined') && (translations[lang] || translations['pt-BR']);
      var v = d && d[chave];
      return (typeof v === 'string' && v) ? v : reserva;
    } catch (e) { return reserva; }
  }

  function aplicarIdioma() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'), el.textContent);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      el.placeholder = t(el.getAttribute('data-i18n-placeholder'), el.placeholder);
    });
    document.title = 'Prompto - ' + t('lem_titulo', 'Despertador');
  }

  function enviar(msg) {
    return new Promise(function (resolve) {
      try {
        chrome.runtime.sendMessage(msg, function (resp) {
          void chrome.runtime.lastError;
          resolve(resp || {});
        });
      } catch (e) { resolve({}); }
    });
  }

  function hora(ts) { return S.formatarHoraLembrete(ts, Date.now(), lang); }

  function el(tag, cls, texto) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  function botao(texto, cls, fn) {
    var b = el('button', 'lem-btn' + (cls ? ' ' + cls : ''), texto);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }

  // Ícones de traço único (mesmo desenho do relógio) — no lugar de emojis,
  // que mudam de aparência conforme o sistema.
  var ICONES = {
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    abrir: '<path d="M14 5h5v5"/><path d="M19 5l-8 8"/><path d="M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>',
    soneca: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'
  };
  function icone(nome) {
    var span = document.createElement('span');
    span.className = 'lem-ico';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONES[nome] + '</svg>';
    return span;
  }
  function botaoIcone(nome, texto, cls, fn) {
    var b = botao('', cls, fn);
    b.appendChild(icone(nome));
    b.appendChild(document.createTextNode(texto));
    return b;
  }
  function kbd(tecla) { return el('kbd', 'lem-kbd', tecla); }

  /** Amanhã às 9:00 (horário local). */
  function amanhaNove() {
    var d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d.getTime();
  }

  function hostDe(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }

  // ── render ────────────────────────────────────────────────────────────

  function descricao(l) {
    var box = el('div', 'lem-desc');
    box.appendChild(el('strong', 'lem-texto', l.texto || l.titulo || t('lem_padrao', 'Lembrete do Prompto')));
    if (l.url) {
      var a = el('span', 'lem-url', (l.titulo && l.texto ? l.titulo + ' · ' : '') + hostDe(l.url));
      a.title = l.url;
      box.appendChild(a);
    }
    return box;
  }

  // Ações comuns do aviso (cartão e lista)
  function okLembrete(l) { return enviar({ action: 'lembreteCancelar', id: l.id }).then(fecharSeJanela); }
  function abrirLembrete(l) { return enviar({ action: 'lembreteAbrir', id: l.id }).then(fecharSeJanela); }
  function sonecaLembrete(l, min) { return enviar({ action: 'lembreteSoneca', id: l.id, minutos: min }).then(fecharSeJanela); }

  var cartaoAtual = null; // lembrete exibido no cartão (atalhos de teclado)
  var chaveCartao = '';   // evita redesenhar (e reanimar) o mesmo cartão

  /** Cartão premium da janelinha: um lembrete por vez, fila "1 / N". */
  function renderCartao(tocados) {
    var box = $('tocandoBox');
    var chave = tocados.length ? tocados[0].id + '|' + tocados[0].quando + '|' + tocados.length : '';
    // O render roda a cada 30 s e a cada mudança no storage: só redesenha
    // quando o cartão muda de fato, para a entrada não repetir.
    if (chave === chaveCartao && !box.hidden === !!chave) return;
    var novo = !tocados.length || !cartaoAtual || cartaoAtual.id !== tocados[0].id;
    chaveCartao = chave;

    box.innerHTML = '';
    box.className = 'lem-alarme';
    if (!tocados.length) { box.hidden = true; cartaoAtual = null; return; }
    box.hidden = false;
    var l = tocados[0];
    cartaoAtual = l;
    if (l.atrasado) box.classList.add('lem-alarme-atrasado');
    if (novo) box.classList.add('lem-entrando');
    var textoTarefa = l.texto || l.titulo || t('lem_padrao', 'Lembrete do Prompto');

    // Título da janela = o que aparece na barra de tarefas e no Alt+Tab.
    document.title = '⏰ ' + hora(l.quando) + ' · ' + textoTarefa;

    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-labelledby', 'lemCartaoHora');
    box.setAttribute('aria-describedby', 'lemCartaoTarefa');
    box.removeAttribute('aria-live');

    var anel = el('div', 'lem-anel lem-passo');
    anel.setAttribute('aria-hidden', 'true');
    anel.innerHTML = '<svg viewBox="0 0 64 64" width="36" height="36"><circle cx="32" cy="34" r="20" fill="none" stroke="currentColor" stroke-width="4"/>' +
      '<path d="M32 22v12l8 5" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M12 16l8-6M52 16l-8-6" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
    box.appendChild(anel);

    var topo = el('div', 'lem-passo lem-topo');
    topo.appendChild(el('span', 'lem-selo' + (l.atrasado ? ' lem-selo-atrasado' : ''),
      l.atrasado ? t('lem_atrasado', 'Atrasado') : t('lem_selo', 'Lembrete')));
    var h = el('div', 'lem-hora', hora(l.quando));
    h.id = 'lemCartaoHora';
    topo.appendChild(h);
    box.appendChild(topo);

    var corpo = el('div', 'lem-passo lem-corpo');
    var tarefa = el('p', 'lem-tarefa', textoTarefa);
    tarefa.id = 'lemCartaoTarefa';
    corpo.appendChild(tarefa);
    if (l.url) {
      var pag = el('button', 'lem-pagina');
      pag.type = 'button';
      pag.title = l.url;
      var host = el('span', 'lem-pagina-host');
      host.appendChild(icone('link'));
      host.appendChild(document.createTextNode(hostDe(l.url)));
      pag.appendChild(host);
      if (l.titulo && l.titulo !== l.texto) pag.appendChild(el('span', 'lem-pagina-titulo', l.titulo));
      pag.addEventListener('click', function () { abrirLembrete(l); });
      corpo.appendChild(pag);
    }
    box.appendChild(corpo);

    var acoes = el('div', 'lem-passo lem-rodape-acoes');
    var botoes = el('div', 'lem-botoes');
    var ok = botaoIcone('ok', t('lem_ok', 'OK'), 'lem-btn-primario lem-btn-grande', function () { okLembrete(l); });
    botoes.appendChild(ok);
    if (l.url) botoes.appendChild(botaoIcone('abrir', t('lem_abrir_pagina', 'Abrir página'), 'lem-btn-grande', function () { abrirLembrete(l); }));
    acoes.appendChild(botoes);

    var son = el('div', 'lem-soneca');
    var rot = el('span', 'lem-soneca-rotulo');
    rot.appendChild(icone('soneca'));
    rot.appendChild(el('span', 'lem-sr', t('lem_soneca', 'Soneca')));
    rot.title = t('lem_soneca', 'Soneca');
    son.appendChild(rot);
    [[5, '5 min'], [15, '15 min'], [60, '1 h']].forEach(function (op) {
      son.appendChild(botao(op[1], 'lem-chip', function () { sonecaLembrete(l, op[0]); }));
    });
    var am = amanhaNove();
    son.appendChild(botao(t('lem_amanha', 'Amanhã') + ' ' +
      new Date(am).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }), 'lem-chip', function () {
      sonecaLembrete(l, Math.ceil((amanhaNove() - Date.now()) / 60000));
    }));
    acoes.appendChild(son);

    var rodape = el('p', 'lem-teclas');
    if (tocados.length > 1) rodape.appendChild(document.createTextNode('1 / ' + tocados.length + '  ·  '));
    rodape.appendChild(kbd('Enter'));
    rodape.appendChild(document.createTextNode(' ' + t('lem_ok', 'OK') + '  ·  '));
    if (l.url) {
      rodape.appendChild(kbd('A'));
      rodape.appendChild(document.createTextNode(' ' + t('lem_k_abrir', 'abrir') + '  ·  '));
    }
    rodape.appendChild(kbd('S'));
    rodape.appendChild(document.createTextNode(' ' + t('lem_k_soneca', 'soneca 15 min')));
    acoes.appendChild(rodape);
    box.appendChild(acoes);

    if (novo) setTimeout(function () { ok.focus(); }, 30);
  }

  function renderTocando(tocados) {
    if (ehJanela) { renderCartao(tocados); return; }
    var box = $('tocandoBox');
    box.innerHTML = '';
    box.className = 'lem-tocando';
    if (!tocados.length) { box.hidden = true; return; }
    box.hidden = false;
    box.appendChild(el('h2', 'lem-tocando-titulo', t('lem_hora_de_ver', 'Hora de conferir!')));
    var ul = el('ul', 'lem-lista');
    tocados.forEach(function (l) {
      var li = el('li', 'lem-item lem-item-tocando');
      li.appendChild(descricao(l));
      li.appendChild(el('span', 'lem-quando', (l.atrasado ? t('lem_atrasado', 'Atrasado') + ' · ' : '') +
        t('lem_marcado_para', 'Marcado para') + ' ' + hora(l.quando)));
      var acoes = el('div', 'lem-acoes');
      acoes.appendChild(botaoIcone('ok', t('lem_ok', 'OK'), 'lem-btn-primario', function () { okLembrete(l); }));
      if (l.url) acoes.appendChild(botaoIcone('abrir', t('lem_abrir_pagina', 'Abrir página'), '', function () { abrirLembrete(l); }));
      acoes.appendChild(botaoIcone('soneca', '5 min', '', function () { sonecaLembrete(l, 5); }));
      acoes.appendChild(botaoIcone('soneca', '15 min', '', function () { sonecaLembrete(l, 15); }));
      acoes.appendChild(botaoIcone('soneca', t('lem_amanha', 'Amanhã') + ' 9:00', '', function () {
        sonecaLembrete(l, Math.ceil((amanhaNove() - Date.now()) / 60000));
      }));
      li.appendChild(acoes);
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  function renderAtivos(ativos) {
    var ul = $('listaAtivos');
    ul.innerHTML = '';
    $('vazioAtivos').hidden = ativos.length > 0;
    ativos.forEach(function (l) {
      var li = el('li', 'lem-item');
      li.appendChild(descricao(l));
      var falta = l.quando - Date.now();
      li.appendChild(el('span', 'lem-quando', hora(l.quando) + ' · ' + t('lem_em', 'em') + ' ' + S.formatarDuracao(falta)));
      var acoes = el('div', 'lem-acoes');
      acoes.appendChild(botao('+15 min', '', function () {
        enviar({ action: 'lembreteSoneca', id: l.id, minutos: Math.ceil(falta / 60000) + 15 }).then(carregar);
      }));
      acoes.appendChild(botao(t('lem_cancelar', 'Cancelar'), 'lem-btn-fantasma', function () {
        enviar({ action: 'lembreteCancelar', id: l.id }).then(carregar);
      }));
      li.appendChild(acoes);
      ul.appendChild(li);
    });
  }

  function render() {
    var tocados = cache.filter(function (l) { return l.status !== 'ativo'; });
    var ativos = cache.filter(function (l) { return l.status === 'ativo'; });
    if (ehJanela) {
      // Janelinha: só o que está tocando (o resto fica na página completa).
      tocados = tocados.filter(function (l) { return l.id === tocandoId; }).concat(
        tocados.filter(function (l) { return l.id !== tocandoId; }));
    }
    renderTocando(tocados);
    renderAtivos(ativos);
  }

  function carregar() {
    return enviar({ action: 'lembreteListar' }).then(function (resp) {
      cache = Array.isArray(resp.lembretes) ? resp.lembretes : [];
      if (resp.prefs) {
        $('prefSom').checked = resp.prefs.som !== false;
        $('prefEstilo').value = resp.prefs.estilo === 'cartao' ? 'cartao' : 'sistema';
      }
      render();
    });
  }

  function fecharSeJanela() {
    return carregar().then(function () {
      if (ehJanela && !cache.some(function (l) { return l.status !== 'ativo'; })) {
        window.close();
      }
    });
  }

  // ── criar ─────────────────────────────────────────────────────────────

  function lerForm() {
    var v = $('novoTexto').value.trim();
    if (!v) return null;
    // Sem tempo reconhecido, tenta como "timer <texto>" para dar a dica certa.
    return S.lerLembrete(v) || S.lerLembrete('timer ' + v);
  }

  function atualizarPrevia() {
    var r = lerForm();
    var p = $('novoPrevia');
    p.classList.remove('lem-erro');
    if (!r) { p.textContent = ''; return; }
    if (r.incompleto) {
      p.classList.add('lem-erro');
      p.textContent = r.foraDoLimite ? t('lem_fora_limite', 'Use de 1 minuto a 7 dias')
        : t('lem_dica', 'Lembrete: digite um tempo — 2h, 30m, 1h30 ou 14:30');
      return;
    }
    p.textContent = '⏰ ' + hora(r.quando) + ' · ' + t('lem_em', 'em') + ' ' + S.formatarDuracao(r.ms) +
      (r.texto ? ' — ' + r.texto : '');
  }

  function criar(ev) {
    if (ev) ev.preventDefault();
    var r = lerForm();
    if (!r || r.incompleto) { atualizarPrevia(); $('novoTexto').focus(); return; }
    var url = $('novoUrl').value.trim();
    enviar({ action: 'lembreteCriar', quando: r.quando, texto: r.texto, url: url, titulo: '', origem: 'pagina' })
      .then(function (resp) {
        var p = $('novoPrevia');
        if (!resp.ok) {
          p.classList.add('lem-erro');
          p.textContent = t('lem_erro_criar', 'Não foi possível criar o lembrete');
          return;
        }
        $('novoTexto').value = '';
        $('novoUrl').value = '';
        p.classList.remove('lem-erro');
        p.textContent = t('lem_criado', 'Lembrete criado para') + ' ' + hora(resp.lembrete.quando);
        carregar();
      });
  }

  // ── notificações (permissão opcional) ─────────────────────────────────

  function atualizarNotif() {
    chrome.permissions.contains({ permissions: ['notifications'] }, function (tem) {
      void chrome.runtime.lastError;
      $('notifStatus').textContent = tem
        ? '✅ ' + t('lem_notif_ok', 'Notificações do sistema ativadas')
        : '🔕 ' + t('lem_notif_off', 'Notificações desativadas — aviso em janela');
      $('ativarNotif').hidden = !!tem;
    });
  }

  // ── início ────────────────────────────────────────────────────────────

  function iniciar() {
    aplicarIdioma();
    if (ehJanela) document.body.classList.add('lem-janela');

    var texto = params.get('texto');
    var url = params.get('url');
    if (params.get('novo')) {
      if (url && /^https?:\/\//i.test(url)) $('novoUrl').value = url;
      if (texto) $('novoTexto').value = ' ' + texto;
      setTimeout(function () {
        var i = $('novoTexto');
        i.focus();
        i.setSelectionRange(0, 0);
      }, 50);
    }

    $('novoForm').addEventListener('submit', criar);
    $('novoTexto').addEventListener('input', atualizarPrevia);
    document.querySelectorAll('.lem-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = $('novoTexto');
        var resto = i.value.trim();
        var r = S.lerLembrete(resto);
        if (r && !r.incompleto) resto = r.texto; // troca o tempo, mantém o texto
        var min = Number(b.getAttribute('data-min'));
        var tempo = min % 60 ? min + 'm' : (min / 60) + 'h';
        i.value = tempo + (resto ? ' ' + resto : ' ');
        i.focus();
        atualizarPrevia();
      });
    });

    var prefsAtuais = function () { return { som: $('prefSom').checked, estilo: $('prefEstilo').value }; };
    $('prefSom').addEventListener('change', function () {
      enviar({ action: 'lembretePrefs', prefs: prefsAtuais() });
    });
    $('prefEstilo').addEventListener('change', function () {
      enviar({ action: 'lembretePrefs', prefs: prefsAtuais() });
    });
    $('testarSom').addEventListener('click', function () {
      enviar({ action: 'lembretePrefs', prefs: prefsAtuais(), testarSom: true });
    });
    $('testarAviso').addEventListener('click', function () {
      enviar({ action: 'lembretePrefs', prefs: prefsAtuais() }).then(function () {
        return enviar({ action: 'lembreteTestarAviso', texto: t('lem_exemplo', 'Conferir o retorno da SEFAZ'), url: 'https://www.sefaz.rs.gov.br/' });
      });
    });

    // Atalhos do cartão (janelinha de aviso)
    document.addEventListener('keydown', function (e) {
      if (!ehJanela || !cartaoAtual || e.ctrlKey || e.altKey || e.metaKey) return;
      var k = e.key.toLowerCase();
      if (k === 'escape' || (k === 'enter' && (!document.activeElement || document.activeElement.tagName !== 'BUTTON'))) {
        e.preventDefault(); okLembrete(cartaoAtual);
      } else if (k === 'a' && cartaoAtual.url) {
        e.preventDefault(); abrirLembrete(cartaoAtual);
      } else if (k === 's') {
        e.preventDefault(); sonecaLembrete(cartaoAtual, 15);
      }
    });
    $('ativarNotif').addEventListener('click', function () {
      // Precisa ser chamado direto no clique (gesto do usuário).
      chrome.permissions.request({ permissions: ['notifications'] }, function () {
        void chrome.runtime.lastError;
        atualizarNotif();
      });
    });

    chrome.storage.onChanged.addListener(function (mud, area) {
      if (area === 'local' && mud.lembretes_v1) carregar();
    });
    // Contagem regressiva da lista
    setInterval(function () { if (!document.hidden) render(); }, 30000);

    atualizarNotif();
    carregar();
  }

  chrome.storage.local.get(['language'], function (d) {
    lang = (d && d.language) || 'pt-BR';
    iniciar();
  });
})();
