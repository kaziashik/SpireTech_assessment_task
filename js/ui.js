/* StockFlow – toasts, modals, badges and shared UI fragments */
(function (SF) {
  'use strict';

  const esc = SF.utils.escapeHtml;

  function toast(message, type) {
    const kind = type === 'error' ? 'error' : 'success';
    let container = document.getElementById('toasts');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toasts';
      container.className = 'toasts';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    const el = document.createElement('div');
    el.className = 'toast toast-' + kind;
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    el.innerHTML =
      '<span class="toast-icon" aria-hidden="true">' + (kind === 'error' ? '!' : '✓') + '</span>' +
      '<span>' + esc(message) + '</span>';
    container.appendChild(el);

    window.setTimeout(function () {
      el.classList.add('toast-out');
      window.setTimeout(function () { el.remove(); }, 220);
    }, 3600);
  }

  function openModal(options) {
    const opts = options || {};
    const labelId = SF.utils.uid('modal-title');
    const dialog = document.createElement('dialog');
    let className = 'modal';
    if (opts.wide) className += ' modal-wide';
    dialog.className = className;
    dialog.setAttribute('aria-labelledby', labelId);

    dialog.innerHTML =
      '<div class="modal-head">' +
        '<h2 id="' + labelId + '">' + esc(opts.title || '') + '</h2>' +
        '<button type="button" class="icon-btn" data-close aria-label="Close dialog">&times;</button>' +
      '</div>' +
      '<div class="modal-body">' + (opts.body || '') + '</div>' +
      (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '');

    document.body.appendChild(dialog);

    function close() {
      if (dialog.open) {
        dialog.close();
      } else {
        dialog.remove();
        if (typeof opts.onClose === 'function') opts.onClose();
      }
    }

    dialog.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', close);
    });

    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) close();
    });

    dialog.addEventListener('close', function () {
      dialog.remove();
      if (typeof opts.onClose === 'function') opts.onClose();
    });

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }

    window.requestAnimationFrame(function () {
      const target =
        dialog.querySelector('.modal-body input:not([type="hidden"]), .modal-body select, .modal-body textarea') ||
        dialog.querySelector('.modal-foot .btn-primary') ||
        dialog.querySelector('[data-close]');
      if (target) target.focus();
    });

    return {
      dialog: dialog,
      close: close,
      body: dialog.querySelector('.modal-body'),
      foot: dialog.querySelector('.modal-foot')
    };
  }

  function confirmAction(options) {
    const opts = options || {};
    return new Promise(function (resolve) {
      let confirmed = false;
      const modal = openModal({
        title: opts.title || 'Are you sure?',
        body: '<p class="confirm-message">' + esc(opts.message || '') + '</p>',
        footer:
          '<button type="button" class="btn" data-close>Cancel</button>' +
          '<button type="button" class="btn ' + (opts.danger === false ? 'btn-primary' : 'btn-danger') + '" data-confirm-ok>' +
            esc(opts.confirmLabel || 'Confirm') +
          '</button>',
        onClose: function () { resolve(confirmed); }
      });

      modal.foot.querySelector('[data-confirm-ok]').addEventListener('click', function () {
        confirmed = true;
        modal.close();
      });
    });
  }

  function clearFieldErrors(form) {
    form.querySelectorAll('[data-error-for]').forEach(function (el) { el.textContent = ''; });
    form.querySelectorAll('.invalid').forEach(function (el) { el.classList.remove('invalid'); });
  }

  function showFieldErrors(form, errors) {
    clearFieldErrors(form);
    if (!errors) return;
    let first = null;
    Object.keys(errors).forEach(function (field) {
      const message = errors[field];
      const slot = form.querySelector('[data-error-for="' + field + '"]');
      if (slot) slot.textContent = message;
      const input = form.querySelector('[name="' + field + '"]');
      if (input) {
        input.classList.add('invalid');
        if (!first) first = input;
      }
    });
    if (first) first.focus();
  }

  function emptyState(title, text, actionHtml) {
    return (
      '<div class="empty">' +
        '<div class="empty-icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6">' +
            '<path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>' +
          '</svg>' +
        '</div>' +
        '<h3>' + esc(title) + '</h3>' +
        '<p>' + esc(text) + '</p>' +
        (actionHtml || '') +
      '</div>'
    );
  }

  function stockState(product) {
    if (!product) return { key: 'out', label: 'Unknown' };
    if (product.stock <= 0) return { key: 'out', label: 'Out of stock' };
    if (product.stock <= product.threshold) return { key: 'low', label: 'Low stock' };
    return { key: 'in', label: 'In stock' };
  }

  function stockBadge(product) {
    const state = stockState(product);
    return '<span class="badge stock-' + state.key + '">' + state.label + '</span>';
  }

  function statusBadge(status) {
    const key = String(status || '').toLowerCase();
    return '<span class="badge status-' + esc(key) + '">' + esc(SF.utils.titleCase(key)) + '</span>';
  }

  function activityBadge(type) {
    return '<span class="badge type-' + esc(type) + '">' + esc(SF.utils.titleCase(type)) + '</span>';
  }

  function skeleton() {
    return (
      '<div class="skeleton-page" aria-hidden="true">' +
        '<div class="skeleton skeleton-heading"></div>' +
        '<div class="skeleton skeleton-sub"></div>' +
        '<div class="stat-grid">' +
          '<div class="skeleton skeleton-stat"></div><div class="skeleton skeleton-stat"></div>' +
          '<div class="skeleton skeleton-stat"></div><div class="skeleton skeleton-stat"></div>' +
        '</div>' +
        '<div class="skeleton skeleton-panel"></div>' +
      '</div>'
    );
  }

  SF.ui = {
    toast: toast,
    openModal: openModal,
    confirm: confirmAction,
    clearFieldErrors: clearFieldErrors,
    showFieldErrors: showFieldErrors,
    emptyState: emptyState,
    stockState: stockState,
    stockBadge: stockBadge,
    statusBadge: statusBadge,
    activityBadge: activityBadge,
    skeleton: skeleton
  };
})(window.SF = window.SF || {});
