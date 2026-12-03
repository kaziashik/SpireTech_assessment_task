/* StockFlow – Dashboard view */
(function (SF) {
  'use strict';

  const esc = SF.utils.escapeHtml;

  function statCard(label, value, sub, extraClass) {
    return (
      '<div class="stat-card' + (extraClass ? ' ' + extraClass : '') + '">' +
        '<span class="stat-label">' + esc(label) + '</span>' +
        '<span class="stat-value">' + value + '</span>' +
        '<span class="stat-sub">' + esc(sub) + '</span>' +
      '</div>'
    );
  }

  function lowStockHtml(stats) {
    if (!stats.lowStock.length) {
      return '<div class="mini-empty"><span class="mini-empty-icon">✓</span><span>Everything is above its low-stock threshold.</span></div>';
    }

    const rows = stats.lowStock.slice(0, 6).map(function (product) {
      return (
        '<div class="list-row">' +
          '<div class="list-main"><div class="cell-title">' + esc(product.name) + '</div><div class="cell-sub">' + esc(product.sku) + '</div></div>' +
          '<div class="list-side">' + SF.ui.stockBadge(product) + '<span class="cell-sub">' + product.stock + ' in stock</span></div>' +
        '</div>'
      );
    }).join('');

    const more = stats.lowStock.length > 6
      ? '<p class="list-more">+ ' + (stats.lowStock.length - 6) + ' more needing attention</p>'
      : '';

    return '<div class="list">' + rows + '</div>' + more;
  }

  function recentOrdersHtml(stats) {
    if (!stats.recentOrders.length) {
      return '<div class="mini-empty"><span class="mini-empty-icon">○</span><span>No orders have been placed yet.</span></div>';
    }

    const rows = stats.recentOrders.map(function (order) {
      return (
        '<button type="button" class="list-row list-row-button" data-view-order="' + esc(order.id) + '">' +
          '<div class="list-main"><div class="cell-title">' + esc(order.orderNumber) + ' · ' + esc(order.customerName) + '</div>' +
          '<div class="cell-sub">' + SF.utils.formatDate(order.createdAt) + ' · ' + SF.utils.plural(order.items.length, 'item') + '</div></div>' +
          '<div class="list-side list-side-right">' + SF.ui.statusBadge(order.status) +
          '<span class="cell-sub">' + SF.utils.formatCurrency(order.totalCents) + '</span></div>' +
        '</button>'
      );
    }).join('');

    return '<div class="list">' + rows + '</div>';
  }

  function topSellingHtml(stats) {
    if (!stats.topSelling.length) {
      return '<div class="mini-empty"><span class="mini-empty-icon">○</span><span>Top sellers appear as soon as you create an order.</span></div>';
    }

    const rows = stats.topSelling.map(function (product, index) {
      return (
        '<div class="list-row top-row">' +
          '<span class="rank">' + (index + 1) + '</span>' +
          '<div class="list-main"><div class="cell-title">' + esc(product.name) + '</div><div class="cell-sub">' + esc(product.sku || '') + '</div></div>' +
          '<div class="list-side list-side-right"><span class="cell-title">' + product.qty + ' units</span>' +
          '<span class="cell-sub">' + SF.utils.formatCurrency(product.revenueCents) + '</span></div>' +
        '</div>'
      );
    }).join('');

    return '<div class="list">' + rows + '</div>';
  }

  function render(container) {
    const stats = SF.state.dashboardStats();
    const lowSub = stats.lowStock.length + ' need attention · ' + stats.outOfStock + ' out of stock';

    container.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Dashboard</h1><p class="page-sub">A live snapshot of stock, sales and orders.</p></div>' +
        '<button type="button" class="btn btn-primary" id="dash-new-order">+ New order</button>' +
      '</div>' +
      '<div class="stat-grid">' +
        statCard('Products', String(stats.totalProducts), stats.outOfStock + ' out of stock') +
        statCard('Orders', String(stats.totalOrders), stats.activeOrders + ' active · ' + stats.cancelledOrders + ' cancelled') +
        statCard('Revenue', SF.utils.formatCurrency(stats.revenueCents), 'Excludes cancelled orders', 'stat-accent') +
        statCard('Low stock', String(stats.lowStock.length), lowSub, stats.lowStock.length ? 'stat-warn' : '') +
      '</div>' +
      '<div class="dashboard-grid">' +
        '<section class="panel"><div class="panel-head panel-head-pad"><h2>Low stock</h2><button type="button" class="link-btn" data-go-inventory>View inventory</button></div><div class="panel-pad panel-pad-top">' + lowStockHtml(stats) + '</div></section>' +
        '<section class="panel"><div class="panel-head panel-head-pad"><h2>Recent orders</h2><button type="button" class="link-btn" data-go-orders>View all</button></div><div class="panel-pad panel-pad-top">' + recentOrdersHtml(stats) + '</div></section>' +
      '</div>' +
      '<section class="panel">' +
        '<div class="panel-head panel-head-pad"><h2>Top-selling products</h2><span class="panel-note">By units sold · excludes cancelled</span></div>' +
        '<div class="panel-pad panel-pad-top">' + topSellingHtml(stats) + '</div>' +
      '</section>';

    container.querySelector('#dash-new-order').addEventListener('click', function () {
      SF.views.orders.openCreate();
    });

    const inventoryLink = container.querySelector('[data-go-inventory]');
    if (inventoryLink) {
      inventoryLink.addEventListener('click', function () {
        SF.views.inventory.setFilter('low');
        window.location.hash = '#/inventory';
      });
    }

    const ordersLink = container.querySelector('[data-go-orders]');
    if (ordersLink) {
      ordersLink.addEventListener('click', function () {
        window.location.hash = '#/orders';
      });
    }

    container.querySelectorAll('[data-view-order]').forEach(function (button) {
      button.addEventListener('click', function () {
        SF.views.orders.openDetails(button.getAttribute('data-view-order'));
      });
    });
  }

  SF.views = SF.views || {};
  SF.views.dashboard = { render: render };
})(window.SF = window.SF || {});
