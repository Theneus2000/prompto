/**
 * 📊 DASHBOARD ENTRY POINT
 * Ponto de entrada do dashboard
 * @version 1.26.0
 */

// O DashboardManager é similar ao PopupManager mas com mais funcionalidades
// Por enquanto, reutilizamos o PopupManager com extensões

if (typeof PromptoBaseManager === 'undefined') {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('src/core/PromptoBaseManager.js');
    script.onload = () => {
        const dashboardScript = document.createElement('script');
        dashboardScript.src = chrome.runtime.getURL('src/dashboard/DashboardManager.js');
        document.head.appendChild(dashboardScript);
    };
    document.head.appendChild(script);
}
