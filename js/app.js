/* StockFlow – application bootstrap */
(function (SF) {
  'use strict';

  const KEYS = SF.storage.KEYS;
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function storedTheme() {
    const value = SF.storage.read(KEYS.theme, null);
    return value === 'dark' || value === 'light' ? value : null;
  }

  function systemTheme() {
    return darkQuery && darkQuery.matches ? 'dark' : 'light';
  }

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') || storedTheme() || systemTheme();
  }

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) SF.storage.write(KEYS.theme, theme);

    const button = document.getElementById('theme-toggle');
    if (button) {
      const next = theme === 'dark' ? 'light' : 'dark';
      button.setAttribute('aria-label', 'Switch to ' + next + ' mode');
      button.setAttribute('title', 'Switch to ' + next + ' mode');
      button.innerHTML =
        (theme === 'dark'
          ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
          : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>') +
        '<span class="theme-label">' + (theme === 'dark' ? 'Light mode' : 'Dark mode') + '</span>';
    }
  }

  function updateLowStockBadge() {
    const badge = document.getElementById('low-badge');
    if (!badge) return;
    const count = SF.state.products.filter(function (product) {
      return product.stock <= product.threshold;
    }).length;

    badge.textContent = count > 9 ? '9+' : String(count);
    badge.hidden = count === 0;
  }

  function bindTheme() {
    applyTheme(storedTheme() || systemTheme(), false);

    const button = document.getElementById('theme-toggle');
    if (button) {
      button.addEventListener('click', function () {
        applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
      });
    }

    if (darkQuery) {
      const onChange = function () {
        if (!storedTheme()) applyTheme(systemTheme(), false);
      };
      if (typeof darkQuery.addEventListener === 'function') darkQuery.addEventListener('change', onChange);
      else if (typeof darkQuery.addListener === 'function') darkQuery.addListener(onChange);
    }
  }

  function bindStorageSync() {
    window.addEventListener('storage', function (event) {
      if (!event.key || event.key.indexOf('sf_') !== 0) return;
      if (event.key === KEYS.theme) {
        applyTheme(storedTheme() || systemTheme(), false);
        return;
      }
      SF.state.reload();
      updateLowStockBadge();
      SF.ui.toast('Data refreshed from another tab.', 'success');
    });
  }

  function start() {
    bindTheme();
    bindStorageSync();

    const view = document.getElementById('view');
    if (view) view.innerHTML = SF.ui.skeleton();

    window.setTimeout(function () {
      SF.state.init();

      SF.state.subscribe(function () {
        SF.router.render();
        updateLowStockBadge();
      });

      SF.router.init();
      updateLowStockBadge();
    }, 220);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})(window.SF = window.SF || {});
