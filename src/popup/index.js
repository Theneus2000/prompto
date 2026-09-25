/**
 * 🎨 POPUP ENTRY POINT
 * Ponto de entrada do popup
 * @version 1.26.0
 */

// Importar dependências na ordem correta
// Nota: Em produção, o Vite vai fazer o bundle correto

if (typeof PromptoBaseManager === 'undefined') {
    // Carregar classe base
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('src/core/PromptoBaseManager.js');
    script.onload = () => {
        // Carregar PopupManager
        const popupScript = document.createElement('script');
        popupScript.src = chrome.runtime.getURL('src/popup/PopupManager.js');
        document.head.appendChild(popupScript);
    };
    document.head.appendChild(script);
}
