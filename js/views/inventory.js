/* StockFlow – Inventory view */
(function (SF) {
  'use strict';

  const esc = SF.utils.escapeHtml;
  const filters = { status: 'all' };

  function inFilter(product) {
    if (filters.status === 'low') return product.stock > 0 && product.stock <= product.threshold;
    if (filters.status === 'out') return product.stock <= 0;
    return true;
  }

  function productsForView() {
    return SF.state.products
      .filter(inFilter)
      .slice()
      .sort(function (a, b) {
        const aState = SF.ui.stockState(a).key;
        const bState = SF.ui.stockState(b).key;
        const rank = { out: 0, low: 1, in: 2 };
        return (rank[aState] - rank[bState]) || (a.stock - b.stock) || a.name.localeCompare(b.name);
      });
  }

  function stockTableHtml() {
    if (!SF.state.products.length) {
      return SF.ui.emptyState(
        'No products in inventory',
        'Add products first, then you can receive stock, remove stock and set low-stock thresholds.',
        '<button class="btn btn-primary" data-go-products>Go to products</button>'
      );
    }

    const list = productsForView();
    if (!list.length) {
      return SF.ui.emptyState(
        filters.status === 'out' ? 'Nothing is out of stock' : 'No low-stock products',
        filters.status === 'out'
          ? 'Every product currently has stock available.'
          : 'Every product is above its low-stock threshold right now.',
        '<button class="btn" data-show-all>Show all products</button>'
      );
    }

    const rows = list.map(function (product) {
      return (
        '<tr>' +
          '<td class="cell-product" data-label="Product">' +
            '<div class="cell-title">' + esc(product.name) + '</div>' +
            '<div class="cell-sub">' + esc(product.sku) + ' · ' + esc(product.category) + '</div>' +
          '</td>' +
          '<td data-label="Stock"><span class="stock-number">' + product.stock + '</span> <span class="muted">units</span></td>' +
          '<td data-label="Status">' + SF.ui.stockBadge(product) + '</td>' +
          '<td data-label="Threshold">' +
            '<div class="threshold-control">' +
              '<input type="number" min="0" step="1" inputmode="numeric" value="' + product.threshold + '" data-threshold-input="' + esc(product.id) + '" aria-label="Low-stock threshold for ' + esc(product.name) + '">' +
              '<button type="button" class="btn btn-ghost btn-sm" data-save-threshold="' + esc(product.id) + '">Save</button>' +
            '</div>' +
          '</td>' +
          '<td class="row-actions" data-label="Adjust">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-adjust="' + esc(product.id) + '" data-direction="increase">+ Add</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-adjust="' + esc(product.id) + '" data-direction="decrease">− Remove</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="table-wrap"><table class="table">' +
        '<thead><tr>' +
          '<th>Product</th><th>Stock</th><th>Status</th><th>Low-stock threshold</th><th class="actions-col">Adjust</th>' +
        '</tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>'
    );
  }

  function historyHtml() {
    const list = SF.state.adjustmentHistory();
    if (!list.length) {
      return SF.ui.emptyState(
        'No stock adjustments yet',
        'Every increase, decrease, order and cancellation will appear here with the before and after stock.',
        ''
      );
    }

    const rows = list.map(function (entry) {
      const direction = entry.change > 0 ? 'positive' : 'negative';
      const sign = entry.change > 0 ? '+' : '';
      return (
        '<tr>' +
          '<td class="cell-product" data-label="Product"><div class="cell-title">' + esc(entry.productName) + '</div><div class="cell-sub">' + SF.utils.formatRelative(entry.createdAt) + '</div></td>' +
          '<td data-label="Change"><span class="change ' + direction + '">' + sign + entry.change + '</span></td>' +
          '<td data-label="Reason">' + esc(entry.reason) + '</td>' +
          '<td data-label="Stock">' + entry.before + ' → ' + entry.after + '</td>' +
          '<td data-label="When">' + SF.utils.formatDateTime(entry.createdAt) + '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="table-wrap"><table class="table">' +
        '<thead><tr><th>Product</th><th>Change</th><th>Reason</th><th>Stock</th><th>When</th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>'
    );
  }

  function openAdjust(product, direction) {
    const increasing = direction === 'increase';
    const title = increasing ? 'Increase stock' : 'Decrease stock';
    const reasons = ['Supplier delivery', 'Customer return', 'Damaged units removed', 'Stocktake correction', 'Sample or demo use'];

    const body =
      '<form id="adjust-form" class="form-stack" novalidate>' +
        '<div class="adjust-summary">' +
          '<div><span class="cell-sub">Product</span><div class="cell-title">' + esc(product.name) + '</div></div>' +
          '<div class="summary-stock"><span class="cell-sub">In stock</span><b>' + product.stock + ' units</b></div>' +
        '</div>' +
        '<div class="field">' +
          '<label for="af-qty">Quantity to ' + (increasing ? 'add' : 'remove') + '</label>' +
          '<input id="af-qty" name="qty" type="number" min="1" step="1" inputmode="numeric" value="1">' +
          '<p class="field-error" data-error-for="qty"></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="af-reason">Reason</label>' +
          '<input id="af-reason" name="reason" type="text" maxlength="120" list="adjust-reasons" placeholder="e.g. Supplier delivery">' +
          '<datalist id="adjust-reasons">' + reasons.map(function (reason) { return '<option value="' + esc(reason) + '"></option>'; }).join('') + '</datalist>' +
          '<p class="field-error" data-error-for="reason"></p>' +
        '</div>' +
        (increasing ? '' : '<p class="field-hint">Stock cannot go below 0. Current stock: ' + product.stock + '.</p>') +
      '</form>';

    const modal = SF.ui.openModal({
      title: title,
      body: body,
      footer:
        '<button type="button" class="btn" data-close>Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="save-adjustment">' + (increasing ? 'Add stock' : 'Remove stock') + '</button>'
    });

    const form = modal.body.querySelector('#adjust-form');
    const qty = form.querySelector('[name="qty"]');
    const reason = form.querySelector('[name="reason"]');

    form.addEventListener('input', function (event) {
      event.target.classList.remove('invalid');
      const slot = form.querySelector('[data-error-for="' + event.target.name + '"]');
      if (slot) slot.textContent = '';
    });

    modal.foot.querySelector('#save-adjustment').addEventListener('click', function () {
      const errors = {};
      const quantity = SF.utils.parseInteger(qty.value);
      const why = reason.value.trim();

      if (!Number.isInteger(quantity) || quantity <= 0) {
        errors.qty = 'Enter a whole number of 1 or more.';
      }
      if (!why) {
        errors.reason = 'A reason is required.';
      }

      if (Object.keys(errors).length) {
        SF.ui.showFieldErrors(form, errors);
        return;
      }

      const result = SF.state.adjustStock(product.id, increasing ? quantity : -quantity, why);
      if (!result.ok) {
        SF.ui.showFieldErrors(form, { qty: result.message });
        SF.ui.toast(result.message, 'error');
        return;
      }

      modal.close();
      SF.ui.toast('Stock ' + (increasing ? 'increased' : 'decreased') + ' by ' + quantity + '.', 'success');
    });
  }

  function saveThreshold(productId, input) {
    const value = SF.utils.parseInteger(input.value);
    const result = SF.state.setThreshold(productId, value);
    if (!result.ok) {
      SF.ui.toast(result.message, 'error');
      input.focus();
      return;
    }
    if (!result.unchanged) SF.ui.toast('Low-stock threshold updated.', 'success');
  }

  function render(container) {
    const lowCount = SF.state.products.filter(function (p) { return p.stock > 0 && p.stock <= p.threshold; }).length;
    const outCount = SF.state.products.filter(function (p) { return p.stock <= 0; }).length;

    container.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Inventory</h1><p class="page-sub">Receive stock, write stock off and keep the full adjustment history.</p></div>' +
      '</div>' +
      '<div class="mini-stats">' +
        '<span><b>' + SF.state.products.length + '</b> products tracked</span>' +
        '<span class="mini-low"><b>' + lowCount + '</b> low stock</span>' +
        '<span class="mini-out"><b>' + outCount + '</b> out of stock</span>' +
      '</div>' +
      '<section class="panel">' +
        '<div class="toolbar toolbar-between">' +
          '<div class="segmented" role="group" aria-label="Filter inventory">' +
            '<button type="button" data-stock-filter="all">All</button>' +
            '<button type="button" data-stock-filter="low">Low stock</button>' +
            '<button type="button" data-stock-filter="out">Out of stock</button>' +
          '</div>' +
        '</div>' +
        '<div id="inventory-table"></div>' +
      '</section>' +
      '<section class="panel panel-history">' +
        '<div class="panel-head"><h2>Adjustment history</h2><span class="panel-note">Newest first</span></div>' +
        '<div id="adjustment-table"></div>' +
      '</section>';

    const table = container.querySelector('#inventory-table');
    const filterButtons = Array.from(container.querySelectorAll('[data-stock-filter]'));

    function paintFilters() {
      filterButtons.forEach(function (button) {
        button.classList.toggle('active', button.getAttribute('data-stock-filter') === filters.status);
      });
    }

    function paint() {
      table.innerHTML = stockTableHtml();
      paintFilters();
    }

    filterButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        filters.status = button.getAttribute('data-stock-filter');
        paint();
      });
    });

    table.addEventListener('click', function (event) {
      const adjust = event.target.closest('[data-adjust]');
      if (adjust) {
        const product = SF.state.productById(adjust.getAttribute('data-adjust'));
        if (product) openAdjust(product, adjust.getAttribute('data-direction'));
        return;
      }

      const threshold = event.target.closest('[data-save-threshold]');
      if (threshold) {
        const id = threshold.getAttribute('data-save-threshold');
        const input = table.querySelector('[data-threshold-input="' + id + '"]');
        if (input) saveThreshold(id, input);
        return;
      }

      if (event.target.closest('[data-show-all]')) {
        filters.status = 'all';
        paint();
        return;
      }

      if (event.target.closest('[data-go-products]')) {
        window.location.hash = '#/products';
      }
    });

    table.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      const input = event.target.closest('[data-threshold-input]');
      if (!input) return;
      event.preventDefault();
      saveThreshold(input.getAttribute('data-threshold-input'), input);
    });

    container.querySelector('#adjustment-table').innerHTML = historyHtml();
    paint();
  }

  function setFilter(status) {
    if (['all', 'low', 'out'].indexOf(status) === -1) return;
    filters.status = status;
    if (window.location.hash === '#/inventory') SF.router.render();
  }

  SF.views = SF.views || {};
  SF.views.inventory = { render: render, setFilter: setFilter };
})(window.SF = window.SF || {});
