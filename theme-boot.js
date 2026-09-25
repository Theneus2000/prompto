try {
  chrome.storage.local.get(['theme'], (d) => {
    document.documentElement.className = ((d && d.theme) || 'dark') + '-theme';
  });
} catch (e) {}
