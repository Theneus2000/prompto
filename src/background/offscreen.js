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

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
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
