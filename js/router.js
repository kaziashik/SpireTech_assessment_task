/* StockFlow – hash router */
(function (SF) {
  'use strict';

  const routes = {
    dashboard: function (view) { SF.views.dashboard.render(view); },
    products: function (view) { SF.views.products.render(view); },
    inventory: function (view) { SF.views.inventory.render(view); },
    orders: function (view) { SF.views.orders.render(view); },
    activity: function (view) { SF.views.activity.render(view); }
  };

  const titles = {
    dashboard: 'Dashboard',
    products: 'Products',
    inventory: 'Inventory',
    orders: 'Orders',
    activity: 'Activity'
  };

  let current = null;

  function nameFromHash() {
    const raw = String(window.location.hash || '').replace(/^#\/?/, '').split('?')[0].split('/')[0];
    return Object.prototype.hasOwnProperty.call(routes, raw) ? raw : 'dashboard';
  }

  function updateNav(name) {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      const active = link.getAttribute('data-nav') === name;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function render() {
    const view = document.getElementById('view');
    if (!view) return;

    const name = nameFromHash();
    current = name;
    view.innerHTML = '';
    routes[name](view);
    updateNav(name);
    document.title = titles[name] + ' · StockFlow';
  }

  function init() {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/dashboard');
    }

    window.addEventListener('hashchange', function () {
      render();
      window.scrollTo(0, 0);
    });

    render();
  }

  SF.router = {
    init: init,
    render: render,
    updateNav: updateNav,
    current: function () { return current; }
  };
})(window.SF = window.SF || {});
