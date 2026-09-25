// Drawer toggle handlers for popup.html
// Loaded before popup.js to ensure drawers work even if PopupManager fails.
(function () {
  function setupDrawer(toggleId, contentId) {
    const toggle = document.getElementById(toggleId);
    const content = document.getElementById(contentId);
    if (!toggle || !content) return;
    toggle.addEventListener('click', () => {
      const icon = toggle.querySelector('i');
      const isOpen = content.style.display === 'flex';
      content.style.display = isOpen ? 'none' : 'flex';
      if (icon) icon.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setupDrawer('toggleGeminiDrawer', 'geminiDrawerContent');
      setupDrawer('toggleBackupDrawer', 'backupDrawerContent');
    });
  } else {
    setupDrawer('toggleGeminiDrawer', 'geminiDrawerContent');
    setupDrawer('toggleBackupDrawer', 'backupDrawerContent');
  }
})();
