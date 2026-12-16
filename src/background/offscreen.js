/**
 * 📥 Página offscreen do Prompto
 * Existe só para o que o service worker não consegue fazer: no MV3 não há
 * URL.createObjectURL, então é aqui que o JSON do backup vira blob e vira
 * download (chrome.downloads.download).
 *
 * A página é encerrada a cada uso, e o service worker pode morrer no meio da
 * operação. Dois cuidados aqui: responder SEMPRE, mesmo se a página estiver
 * sendo fechada (sendResponse antes de qualquer trabalho pesado), e nunca
 * atender pedido vindo de content script de aba comum.
 */
(function () {
  'use strict';

  /**
   * Aviso sonoro do despertador: carrilhão de 3 notas (Dó–Mi–Sol), tocado
   * duas vezes. Cada nota = senoide + harmônico suave, ataque de 10 ms e
   * cauda longa (soa como sino, não como bipe de erro). Web Audio, sem
   * arquivo de áudio. `volume` 0–1 (as repetições tocam mais baixo).
   */
  function tocarAlarme(volume) {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    var ctx = new Ctx();
    var vol = Math.max(0.05, Math.min(1, Number(volume) || 1)) * 0.28;
    var saida = ctx.createGain();
    saida.gain.value = vol;
    saida.connect(ctx.destination);
    var notas = [1046.5, 1318.5, 1568.0]; // C6, E6, G6
    var t0 = ctx.currentTime + 0.05;
    function nota(freq, ini, dur) {
      [[1, 1], [2, 0.18], [3, 0.06]].forEach(function (h) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq * h[0];
        g.gain.setValueAtTime(0.0001, ini);
        g.gain.exponentialRampToValueAtTime(h[1], ini + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, ini + dur / h[0]);
        osc.connect(g).connect(saida);
        osc.start(ini);
        osc.stop(ini + dur + 0.05);
      });
    }
    for (var r = 0; r < 2; r++) {
      notas.forEach(function (f, i) { nota(f, t0 + r * 1.1 + i * 0.13, 0.9); });
    }
    setTimeout(function () { try { ctx.close(); } catch (e) { /* noop */ } }, 3200);
    return true;
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (msg && msg.target === 'offscreen' && msg.action === 'tocarAlarme') {
      if (sender && (sender.tab || sender.contextType === 'content_script')) return;
      var ok = false;
      try { ok = tocarAlarme(msg.volume); } catch (e) { ok = false; }
      sendResponse({ ok: ok });
      return;
    }
    if (!msg || msg.target !== 'offscreen' || msg.action !== 'baixarJson') return;

    // Pedido vindo de aba comum (content script) não gera download de backup.
    if (sender && (sender.tab || sender.contextType === 'content_script')) return;

    var url = null;
    try {
      var blob = new Blob([msg.json], { type: 'application/json' });
      url = URL.createObjectURL(blob);
      chrome.downloads.download(
        {
          url: url,
          filename: msg.filename || 'prompto-backup.json',
          // saveAs:true abre a janela "Salvar como" — única forma de gravar
          // fora da pasta de Downloads. Fica desligado por padrão.
          saveAs: msg.saveAs === true,
          conflictAction: 'overwrite'
        },
        function (id) {
          var erro = chrome.runtime.lastError && chrome.runtime.lastError.message;
          setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } }, 15000);
          // Responde já: o evento de "complete" pode nunca chegar se o worker
          // ou a própria página offscreen for encerrada antes.
          sendResponse(
            (erro || id === undefined)
              ? { ok: false, erro: erro || 'download não iniciou' }
              : { ok: true, id: id, filename: msg.filename }
          );
        }
      );
      return true; // resposta assíncrona
    } catch (e) {
      if (url) { try { URL.revokeObjectURL(url); } catch (e2) { /* noop */ } }
      sendResponse({ ok: false, erro: e.message });
    }
  });
})();
