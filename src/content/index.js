/**
 * 🚀 PROMPTO CONTENT SCRIPT - Entry Point
 * Ponto de entrada modularizado do content script
 * @version 1.26.0
 */

(function() {
    // Evitar inicialização duplicada
    if (window.PromptoInitialized) {
        if (window.promptoExpander) {
            window.promptoExpander.loadSnippets();
        }
        return;
    }
    window.PromptoInitialized = true;

    // Carregar módulos na ordem correta
    const modules = [
        'src/modules/VariableProcessor.js',
        'src/modules/FormManager.js',
        'src/modules/PickerUI.js',
        'src/modules/TextExpander.js'
    ];

    async function loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = chrome.runtime.getURL(src);
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    async function init() {
        try {
            // Em ambiente de desenvolvimento, carregar scripts individualmente
            // Em produção, usar o bundle gerado pelo Vite
            if (typeof TextExpander === 'undefined') {
                for (const module of modules) {
                    await loadScript(module);
                }
            }

            // Inicializar o expander
            window.promptoExpander = new TextExpander();
            await window.promptoExpander.init();

            console.log('✅ Prompto inicializado com sucesso!');
        } catch (error) {
            console.error('❌ Erro ao inicializar Prompto:', error);
        }
    }

    // Iniciar quando o DOM estiver pronto
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
