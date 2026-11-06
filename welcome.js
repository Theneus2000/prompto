// Mostra a versão do manifest na tela de boas-vindas (CSP proíbe <script> inline).
try { document.getElementById('ver').textContent = 'v' + chrome.runtime.getManifest().version; } catch (e) { }
