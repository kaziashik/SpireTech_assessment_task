/* StockFlow – Orders view */
(function (SF) {
  'use strict';

  const esc = SF.utils.escapeHtml;
  const filters = { search: '', status: 'all' };
  const STATUS_OPTIONS = [
    ['pending', 'Pending'],
    ['processing', 'Processing'],
    ['shipped', 'Shipped'],
    ['completed', 'Completed'],
    ['cancelled', 'Cancelled']
  ];

  function visibleOrders() {
    let list = SF.state.orders.slice();
    const query = filters.search.trim().toLowerCase();

    if (query) {
      list = list.filter(function (order) {
        return order.customerName.toLowerCase().includes(query) ||
          order.orderNumber.toLowerCase().includes(query) ||
          String(order.contact || '').toLowerCase().includes(query);
      });
    }

    if (filters.status !== 'all') {
      list = list.filter(function (order) { return order.status === filters.status; });
    }

    return list.sort(function (a, b) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  function ordersTableHtml() {
    if (!SF.state.orders.length) {
      return SF.ui.emptyState(
        'No orders yet',
        'Create an order and StockFlow will reserve the stock, calculate totals and start the status timeline.',
        '<button class="btn btn-primary" data-new-order>Create your first order</button>'
      );
    }

    const list = visibleOrders();
    if (!list.length) {
      return SF.ui.emptyState(
        'No matching orders',
        'Nothing matches this search or status filter.',
        '<button class="btn" data-clear-filters>Clear filters</button>'
      );
    }

    const rows = list.map(function (order) {
      return (
        '<tr>' +
          '<td class="cell-product" data-label="Order">' +
            '<div class="cell-title">' + esc(order.orderNumber) + '</div>' +
            '<div class="cell-sub">' + SF.utils.formatDate(order.createdAt) + '</div>' +
          '</td>' +
          '<td data-label="Customer">' +
            '<div class="cell-title">' + esc(order.customerName) + '</div>' +
            '<div class="cell-sub">' + esc(order.contact) + '</div>' +
          '</td>' +
          '<td data-label="Items">' + SF.utils.plural(order.items.length, 'item') + '</td>' +
          '<td class="num" data-label="Total">' + SF.utils.formatCurrency(order.totalCents) + '</td>' +
          '<td data-label="Status">' + SF.ui.statusBadge(order.status) + '</td>' +
          '<td class="row-actions" data-label="Actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-view="' + esc(order.id) + '">View</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="table-wrap"><table class="table">' +
        '<thead><tr>' +
          '<th>Order</th><th>Customer</th><th>Items</th><th class="num">Total</th><th>Status</th><th class="actions-col">Actions</th>' +
        '</tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>'
    );
  }

  function lineHtml(selectedId) {
    const products = SF.state.products;
    const options = products.map(function (product) {
      const out = product.stock <= 0;
      return '<option value="' + esc(product.id) + '"' +
        (product.id === selectedId ? ' selected' : '') +
        (out ? ' disabled' : '') + '>' +
        esc(product.name) + ' — ' + SF.utils.formatCurrency(product.priceCents) +
        (out ? ' (out of stock)' : ' (' + product.stock + ' in stock)') +
        '</option>';
    }).join('');

    return (
      '<div class="order-line" data-line>' +
        '<select data-product aria-label="Product">' +
          '<option value="">Select product…</option>' + options +
        '</select>' +
        '<input type="number" data-qty min="1" step="1" inputmode="numeric" value="1" aria-label="Quantity">' +
        '<span class="line-total" data-line-total>$0.00</span>' +
        '<button type="button" class="icon-btn" data-remove-line aria-label="Remove item">&times;</button>' +
      '</div>'
    );
  }

  function openCreateOrder() {
    if (!SF.state.products.length) {
      SF.ui.toast('Add at least one product before creating an order.', 'error');
      return;
    }

    const body =
      '<form id="order-form" class="form-stack" novalidate>' +
        '<div class="form-grid">' +
          '<div class="field">' +
            '<label for="of-name">Customer name</label>' +
            '<input id="of-name" name="customerName" type="text" maxlength="80" autocomplete="off" placeholder="e.g. Amara Okafor">' +
            '<p class="field-error" data-error-for="customerName"></p>' +
          '</div>' +
          '<div class="field">' +
            '<label for="of-contact">Email or phone</label>' +
            '<input id="of-contact" name="contact" type="text" maxlength="80" autocomplete="off" placeholder="name@example.com or +1 555 0100">' +
            '<p class="field-error" data-error-for="contact"></p>' +
          '</div>' +
        '</div>' +
        '<div class="order-items">' +
          '<div class="order-items-head">' +
            '<div><h3>Items</h3><p class="field-hint">Stock is checked and reserved when the order is created.</p></div>' +
            '<button type="button" class="btn btn-sm" id="add-line">+ Add item</button>' +
          '</div>' +
          '<div id="order-lines" class="order-lines">' + lineHtml() + '</div>' +
          '<p class="field-error" data-error-for="items"></p>' +
        '</div>' +
        '<div class="order-total-row"><span>Order total</span><b id="order-total">$0.00</b></div>' +
        '<p class="form-error" id="order-error" role="alert"></p>' +
      '</form>';

    const modal = SF.ui.openModal({
      title: 'Create order',
      wide: true,
      body: body,
      footer:
        '<button type="button" class="btn" data-close>Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="create-order">Create order</button>'
    });

    const form = modal.body.querySelector('#order-form');
    const lines = modal.body.querySelector('#order-lines');
    const totalEl = modal.body.querySelector('#order-total');
    const errorEl = modal.body.querySelector('#order-error');

    function updateTotals() {
      let total = 0;
      Array.from(lines.querySelectorAll('[data-line]')).forEach(function (line) {
        const select = line.querySelector('[data-product]');
        const qtyInput = line.querySelector('[data-qty]');
        const product = SF.state.productById(select.value);
        const qty = SF.utils.parseInteger(qtyInput.value);
        const lineTotal = product && Number.isInteger(qty) && qty > 0 ? product.priceCents * qty : 0;
        line.querySelector('[data-line-total]').textContent = SF.utils.formatCurrency(lineTotal);
        total += lineTotal;
      });
      totalEl.textContent = SF.utils.formatCurrency(total);
    }

    function addLine() {
      lines.insertAdjacentHTML('beforeend', lineHtml());
      updateTotals();
      const selects = lines.querySelectorAll('[data-product]');
      if (selects.length) selects[selects.length - 1].focus();
    }

    lines.addEventListener('change', updateTotals);
    lines.addEventListener('input', updateTotals);

    lines.addEventListener('click', function (event) {
      const remove = event.target.closest('[data-remove-line]');
      if (!remove) return;
      const line = remove.closest('[data-line]');
      if (lines.children.length === 1) {
        line.querySelector('[data-product]').value = '';
        line.querySelector('[data-qty]').value = '1';
      } else {
        line.remove();
      }
      updateTotals();
    });

    modal.body.querySelector('#add-line').addEventListener('click', addLine);

    form.addEventListener('input', function (event) {
      if (!event.target.name) return;
      event.target.classList.remove('invalid');
      const slot = form.querySelector('[data-error-for="' + event.target.name + '"]');
      if (slot) slot.textContent = '';
      errorEl.textContent = '';
    });

    modal.foot.querySelector('#create-order').addEventListener('click', function () {
      errorEl.textContent = '';

      const rows = Array.from(lines.querySelectorAll('[data-line]'))
        .map(function (line) {
          return {
            productId: line.querySelector('[data-product]').value,
            qty: SF.utils.parseInteger(line.querySelector('[data-qty]').value)
          };
        })
        .filter(function (row) { return row.productId; });

      const result = SF.state.createOrder({
        customerName: form.querySelector('[name="customerName"]').value,
        contact: form.querySelector('[name="contact"]').value,
        items: rows
      });

      if (!result.ok) {
        SF.ui.showFieldErrors(form, result.errors);
        errorEl.textContent = result.message;
        SF.ui.toast(result.message, 'error');
        return;
      }

      modal.close();
      SF.ui.toast('Order ' + result.order.orderNumber + ' created.', 'success');
      openOrderDetails(result.order.id);
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      modal.foot.querySelector('#create-order').click();
    });

    updateTotals();
  }

  function openOrderDetails(id) {
    const order = SF.state.orderById(id);
    if (!order) {
      SF.ui.toast('That order could not be found.', 'error');
      return;
    }

    const itemRows = order.items.map(function (line) {
      return (
        '<tr>' +
          '<td class="cell-product" data-label="Product"><div class="cell-title">' + esc(line.name) + '</div><div class="cell-sub">' + esc(line.sku) + '</div></td>' +
          '<td class="num" data-label="Price">' + SF.utils.formatCurrency(line.unitPriceCents) + '</td>' +
          '<td data-label="Qty">' + line.qty + '</td>' +
          '<td class="num" data-label="Line total">' + SF.utils.formatCurrency(line.lineTotalCents) + '</td>' +
        '</tr>'
      );
    }).join('');

    const timeline = order.statusHistory.map(function (entry, index) {
      const latest = index === order.statusHistory.length - 1;
      return '<li' + (latest ? ' class="latest"' : '') + '>' +
        '<div>' + SF.ui.statusBadge(entry.status) + '</div>' +
        '<div class="cell-sub">' + SF.utils.formatDateTime(entry.at) + '</div>' +
      '</li>';
    }).join('');

    const allowed = SF.state.allowedStatuses(order.status);
    const nextStatuses = allowed.filter(function (status) { return status !== 'cancelled'; });
    const canCancel = allowed.includes('cancelled');

    let footer = '<button type="button" class="btn" data-close>Close</button>';
    if (canCancel) {
      footer += '<button type="button" class="btn btn-danger" data-cancel-order>Cancel order</button>';
    }
    nextStatuses.forEach(function (status) {
      footer += '<button type="button" class="btn btn-primary" data-next="' + esc(status) + '">Mark as ' + esc(SF.utils.titleCase(status)) + '</button>';
    });

    const body =
      '<div class="details-top">' +
        '<div><span class="cell-sub">Order</span><h3>' + esc(order.orderNumber) + '</h3><p class="cell-sub">Placed ' + SF.utils.formatDateTime(order.createdAt) + '</p></div>' +
        '<div>' + SF.ui.statusBadge(order.status) + '</div>' +
      '</div>' +
      '<div class="detail-grid">' +
        '<div><span class="cell-sub">Customer</span><div class="cell-title">' + esc(order.customerName) + '</div></div>' +
        '<div><span class="cell-sub">Contact</span><div>' + esc(order.contact) + '</div></div>' +
        '<div><span class="cell-sub">Items</span><div>' + SF.utils.plural(order.items.length, 'item') + '</div></div>' +
        '<div><span class="cell-sub">Total</span><div class="cell-title">' + SF.utils.formatCurrency(order.totalCents) + '</div></div>' +
      '</div>' +
      '<div class="table-wrap detail-items"><table class="table table-compact">' +
        '<thead><tr><th>Product</th><th class="num">Price</th><th>Qty</th><th class="num">Line total</th></tr></thead>' +
        '<tbody>' + itemRows + '</tbody>' +
      '</table></div>' +
      '<div class="order-total-row"><span>Order total</span><b>' + SF.utils.formatCurrency(order.totalCents) + '</b></div>' +
      '<h4 class="detail-subhead">Status history</h4>' +
      '<ol class="timeline">' + timeline + '</ol>';

    const modal = SF.ui.openModal({
      title: 'Order details',
      wide: true,
      body: body,
      footer: footer
    });

    modal.foot.querySelectorAll('[data-next]').forEach(function (button) {
      button.addEventListener('click', function () {
        const next = button.getAttribute('data-next');
        const result = SF.state.updateOrderStatus(order.id, next);
        if (!result.ok) {
          SF.ui.toast(result.message, 'error');
          return;
        }
        modal.close();
        SF.ui.toast('Order moved to ' + SF.utils.titleCase(next) + '.', 'success');
      });
    });

    const cancelButton = modal.foot.querySelector('[data-cancel-order]');
    if (cancelButton) {
      cancelButton.addEventListener('click', function () {
        SF.ui.confirm({
          title: 'Cancel order?',
          message: 'Order ' + order.orderNumber + ' will be cancelled and every item will be returned to stock. This can only happen once.',
          confirmLabel: 'Cancel order',
          danger: true
        }).then(function (confirmed) {
          if (!confirmed) return;
          const result = SF.state.cancelOrder(order.id);
          if (!result.ok) {
            SF.ui.toast(result.message, 'error');
            return;
          }
          modal.close();
          SF.ui.toast(result.warning || 'Order cancelled and stock restored.', result.warning ? 'error' : 'success');
        });
      });
    }
  }

  function exportOrders() {
    const list = visibleOrders();
    if (!list.length) {
      SF.ui.toast('Nothing to export with the current filters.', 'error');
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    SF.utils.downloadCsv('stockflow-orders-' + stamp + '.csv', SF.state.exportOrdersCsv(list));
    SF.ui.toast(SF.utils.plural(list.length, 'order') + ' exported.', 'success');
  }

  function render(container) {
    container.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Orders</h1><p class="page-sub">Create orders, reserve stock and move each order through its lifecycle.</p></div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn" id="export-orders">Export CSV</button>' +
          '<button type="button" class="btn btn-primary" id="new-order">+ New order</button>' +
        '</div>' +
      '</div>' +
      '<section class="panel">' +
        '<div class="toolbar">' +
          '<div class="search-wrap">' +
            '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input id="order-search" type="search" placeholder="Search customer, order number or contact…" aria-label="Search orders">' +
          '</div>' +
          '<select id="order-status" aria-label="Filter by status">' +
            '<option value="all">All statuses</option>' +
            STATUS_OPTIONS.map(function (option) {
              return '<option value="' + option[0] + '">' + option[1] + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div id="orders-table"></div>' +
      '</section>';

    const search = container.querySelector('#order-search');
    const status = container.querySelector('#order-status');
    const table = container.querySelector('#orders-table');

    search.value = filters.search;
    status.value = filters.status;

    function paint() {
      table.innerHTML = ordersTableHtml();
    }

    search.addEventListener('input', function () {
      filters.search = search.value;
      paint();
    });

    status.addEventListener('change', function () {
      filters.status = status.value;
      paint();
    });

    container.querySelector('#new-order').addEventListener('click', openCreateOrder);
    container.querySelector('#export-orders').addEventListener('click', exportOrders);

    table.addEventListener('click', function (event) {
      const view = event.target.closest('[data-view]');
      if (view) {
        openOrderDetails(view.getAttribute('data-view'));
        return;
      }

      if (event.target.closest('[data-new-order]')) {
        openCreateOrder();
        return;
      }

      if (event.target.closest('[data-clear-filters]')) {
        filters.search = '';
        filters.status = 'all';
        search.value = '';
        status.value = 'all';
        paint();
      }
    });

    paint();
  }

  SF.views = SF.views || {};
  SF.views.orders = { render: render, openDetails: openOrderDetails, openCreate: openCreateOrder };
})(window.SF = window.SF || {});
