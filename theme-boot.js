try {
  // Páginas podem declarar uma chave preferida via data-theme-key no <html>
  // (nenhuma usa hoje; existe para temas por página no futuro).
  var preferida = document.documentElement.getAttribute('data-theme-key') || '';
  var chaves = preferida ? ['theme', preferida] : ['theme'];
  chrome.storage.local.get(chaves, (d) => {
    var tema = (preferida && d && d[preferida]) || (d && d.theme) || 'dark';
    document.documentElement.className = tema + '-theme';
  });
} catch (e) {}
