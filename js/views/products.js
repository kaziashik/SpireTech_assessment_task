/* StockFlow – Products view */
(function (SF) {
  'use strict';

  const esc = SF.utils.escapeHtml;
  const filters = { search: '', category: 'all', sort: 'name-asc' };

  const SORT_OPTIONS = [
    ['name-asc', 'Name A–Z'],
    ['name-desc', 'Name Z–A'],
    ['price-asc', 'Price: low to high'],
    ['price-desc', 'Price: high to low'],
    ['stock-asc', 'Stock: low to high'],
    ['stock-desc', 'Stock: high to low']
  ];

  function categories() {
    return Array.from(new Set(SF.state.products.map(function (product) { return product.category; })))
      .sort(function (a, b) { return a.localeCompare(b); });
  }

  function visibleProducts() {
    let list = SF.state.products.slice();
    const query = filters.search.trim().toLowerCase();

    if (query) {
      list = list.filter(function (product) {
        return product.name.toLowerCase().includes(query) || product.sku.toLowerCase().includes(query);
      });
    }

    if (filters.category !== 'all') {
      list = list.filter(function (product) { return product.category === filters.category; });
    }

    const parts = filters.sort.split('-');
    const key = parts[0];
    const direction = parts[1] === 'desc' ? -1 : 1;

    list.sort(function (a, b) {
      let result;
      if (key === 'price') result = a.priceCents - b.priceCents;
      else if (key === 'stock') result = a.stock - b.stock;
      else result = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
      return (result * direction) || a.name.localeCompare(b.name);
    });

    return list;
  }

  function tableHtml() {
    const all = SF.state.products;
    if (!all.length) {
      return SF.ui.emptyState(
        'No products yet',
        'Add your first product to start tracking stock, prices and low-stock alerts.',
        '<button class="btn btn-primary" data-add-empty>Add your first product</button>'
      );
    }

    const list = visibleProducts();
    if (!list.length) {
      return SF.ui.emptyState(
        'No matching products',
        'Nothing matches this search or category filter. Try clearing the filters.',
        '<button class="btn" data-clear-filters>Clear filters</button>'
      );
    }

    const rows = list.map(function (product) {
      return (
        '<tr>' +
          '<td class="cell-product" data-label="Product">' +
            '<div class="cell-title">' + esc(product.name) + '</div>' +
            '<div class="cell-sub">' + esc(product.sku) + '</div>' +
          '</td>' +
          '<td data-label="Category">' + esc(product.category) + '</td>' +
          '<td class="num" data-label="Price">' + SF.utils.formatCurrency(product.priceCents) + '</td>' +
          '<td data-label="Stock">' + SF.ui.stockBadge(product) + ' <span class="muted">' + product.stock + ' units</span></td>' +
          '<td class="row-actions" data-label="Actions">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-edit="' + esc(product.id) + '">Edit</button>' +
            '<button type="button" class="btn btn-ghost btn-sm danger-text" data-delete="' + esc(product.id) + '">Delete</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="table-wrap"><table class="table">' +
        '<thead><tr>' +
          '<th>Product</th><th>Category</th><th class="num">Price</th><th>Stock</th><th class="actions-col">Actions</th>' +
        '</tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>'
    );
  }

  function openProductForm(product) {
    const isEdit = Boolean(product);
    const categoryOptions = categories();
    const value = function (key, fallback) {
      return product && product[key] != null ? product[key] : (fallback || '');
    };

    const body =
      '<form id="product-form" class="form-grid" novalidate>' +
        '<div class="field span-2">' +
          '<label for="pf-name">Product name</label>' +
          '<input id="pf-name" name="name" type="text" maxlength="80" autocomplete="off" placeholder="e.g. Aurora Wireless Headphones" value="' + esc(value('name')) + '">' +
          '<p class="field-error" data-error-for="name"></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="pf-sku">SKU</label>' +
          '<input id="pf-sku" name="sku" type="text" maxlength="30" autocomplete="off" placeholder="e.g. AUR-HP-01" value="' + esc(value('sku')) + '">' +
          '<p class="field-error" data-error-for="sku"></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="pf-category">Category</label>' +
          '<input id="pf-category" name="category" type="text" maxlength="40" list="product-categories" autocomplete="off" placeholder="e.g. Audio" value="' + esc(value('category')) + '">' +
          '<datalist id="product-categories">' + categoryOptions.map(function (category) { return '<option value="' + esc(category) + '"></option>'; }).join('') + '</datalist>' +
          '<p class="field-error" data-error-for="category"></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="pf-price">Price (USD)</label>' +
          '<input id="pf-price" name="price" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="0.00" value="' + (product ? (product.priceCents / 100).toFixed(2) : '') + '">' +
          '<p class="field-error" data-error-for="price"></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="pf-stock">Stock</label>' +
          (isEdit
            ? '<input id="pf-stock" name="stock" type="number" value="' + esc(value('stock')) + '" readonly aria-readonly="true">' +
              '<p class="field-hint">Stock is managed in Inventory so every change keeps an audit trail.</p>'
            : '<input id="pf-stock" name="stock" type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="' + esc(value('stock')) + '">' +
              '<p class="field-error" data-error-for="stock"></p>') +
        '</div>' +
        '<div class="field">' +
          '<label for="pf-threshold">Low-stock threshold</label>' +
          '<input id="pf-threshold" name="threshold" type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="' + esc(value('threshold', 5)) + '">' +
          '<p class="field-hint">Alerts when stock is at or below this number.</p>' +
          '<p class="field-error" data-error-for="threshold"></p>' +
        '</div>' +
      '</form>';

    const modal = SF.ui.openModal({
      title: isEdit ? 'Edit product' : 'Add product',
      body: body,
      footer:
        '<button type="button" class="btn" data-close>Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="save-product">' + (isEdit ? 'Save changes' : 'Add product') + '</button>'
    });

    const form = modal.body.querySelector('#product-form');
    const saveButton = modal.foot.querySelector('#save-product');
    const field = function (name) { return form.querySelector('[name="' + name + '"]'); };

    form.addEventListener('input', function (event) {
      const input = event.target;
      if (!input.name) return;
      input.classList.remove('invalid');
      const slot = form.querySelector('[data-error-for="' + input.name + '"]');
      if (slot) slot.textContent = '';
    });

    function save() {
      const input = {
        name: field('name').value,
        sku: field('sku').value,
        category: field('category').value,
        priceCents: SF.utils.toCents(field('price').value),
        stock: isEdit ? product.stock : SF.utils.parseInteger(field('stock').value),
        threshold: SF.utils.parseInteger(field('threshold').value)
      };

      const result = isEdit ? SF.state.updateProduct(product.id, input) : SF.state.createProduct(input);

      if (!result.ok) {
        SF.ui.showFieldErrors(form, result.errors);
        SF.ui.toast(result.message || 'Please check the product details.', 'error');
        return;
      }

      modal.close();
      SF.ui.toast(isEdit ? 'Product updated.' : 'Product added.', 'success');
    }

    saveButton.addEventListener('click', save);
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      save();
    });
  }

  function confirmDelete(id) {
    const product = SF.state.productById(id);
    if (!product) return;

    SF.ui.confirm({
      title: 'Delete product?',
      message: '"' + product.name + '" will be permanently removed. Products used in orders are protected from deletion.',
      confirmLabel: 'Delete product',
      danger: true
    }).then(function (confirmed) {
      if (!confirmed) return;
      const result = SF.state.deleteProduct(id);
      if (!result.ok) {
        SF.ui.toast(result.message, 'error');
        return;
      }
      SF.ui.toast('Product deleted.', 'success');
    });
  }

  function exportProducts() {
    const list = visibleProducts();
    if (!list.length) {
      SF.ui.toast('Nothing to export with the current filters.', 'error');
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    SF.utils.downloadCsv('stockflow-products-' + stamp + '.csv', SF.state.exportProductsCsv(list));
    SF.ui.toast(SF.utils.plural(list.length, 'product') + ' exported.', 'success');
  }

  function showImportResult(result) {
    const errorList = (result.errors || []).slice(0, 8).map(function (item) {
      return '<li><strong>Row ' + item.row + ':</strong> ' + esc(item.message) + '</li>';
    }).join('');
    const extra = (result.errors || []).length > 8
      ? '<p class="field-hint">' + ((result.errors.length - 8) + ' more row errors not shown.') + '</p>'
      : '';

    SF.ui.openModal({
      title: result.ok ? 'Import finished' : 'Import failed',
      body:
        '<p class="confirm-message">' + esc(result.message) + '</p>' +
        (errorList
          ? '<div class="csv-errors"><p class="field-hint">Row problems</p><ul>' + errorList + '</ul>' + extra + '</div>'
          : ''),
      footer: '<button type="button" class="btn btn-primary" data-close>Done</button>'
    });
  }

  function openImportDialog() {
    const body =
      '<div class="csv-import">' +
        '<p class="confirm-message">Upload a CSV with columns <code>name, sku, category, price, stock, threshold</code>. Price is in USD (for example <code>19.99</code>). Each row is validated; invalid or duplicate SKUs are skipped.</p>' +
        '<div class="csv-actions">' +
          '<button type="button" class="btn" id="download-template">Download template</button>' +
        '</div>' +
        '<div class="field">' +
          '<label for="csv-file">CSV file</label>' +
          '<input id="csv-file" type="file" accept=".csv,text/csv">' +
          '<p class="field-error" id="csv-file-error"></p>' +
        '</div>' +
      '</div>';

    const modal = SF.ui.openModal({
      title: 'Import products',
      body: body,
      footer:
        '<button type="button" class="btn" data-close>Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="run-import">Import</button>'
    });

    const fileInput = modal.body.querySelector('#csv-file');
    const errorSlot = modal.body.querySelector('#csv-file-error');

    modal.body.querySelector('#download-template').addEventListener('click', function () {
      SF.utils.downloadCsv('stockflow-products-template.csv', SF.state.productsCsvTemplate());
      SF.ui.toast('Template downloaded.', 'success');
    });

    modal.foot.querySelector('#run-import').addEventListener('click', function () {
      errorSlot.textContent = '';
      const file = fileInput.files && fileInput.files[0];
      if (!file) {
        errorSlot.textContent = 'Choose a CSV file first.';
        return;
      }

      const reader = new FileReader();
      reader.onload = function () {
        const result = SF.state.importProductsFromCsv(String(reader.result || ''));
        modal.close();
        if (result.ok) SF.ui.toast(result.message, 'success');
        else SF.ui.toast(result.message, 'error');
        showImportResult(result);
      };
      reader.onerror = function () {
        errorSlot.textContent = 'Could not read that file.';
      };
      reader.readAsText(file);
    });
  }

  function render(container) {
    const categoryList = categories();
    if (filters.category !== 'all' && !categoryList.includes(filters.category)) filters.category = 'all';

    container.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Products</h1><p class="page-sub">Manage your catalogue, prices and low-stock thresholds.</p></div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn" id="export-products">Export CSV</button>' +
          '<button type="button" class="btn" id="import-products">Import CSV</button>' +
          '<button type="button" class="btn btn-primary" id="add-product">+ Add product</button>' +
        '</div>' +
      '</div>' +
      '<section class="panel">' +
        '<div class="toolbar">' +
          '<div class="search-wrap">' +
            '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input id="product-search" type="search" placeholder="Search by name or SKU…" aria-label="Search products">' +
          '</div>' +
          '<select id="product-category" aria-label="Filter by category">' +
            '<option value="all">All categories</option>' +
            categoryList.map(function (category) {
              return '<option value="' + esc(category) + '">' + esc(category) + '</option>';
            }).join('') +
          '</select>' +
          '<select id="product-sort" aria-label="Sort products">' +
            SORT_OPTIONS.map(function (option) {
              return '<option value="' + option[0] + '">' + option[1] + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div id="products-table"></div>' +
      '</section>';

    const search = container.querySelector('#product-search');
    const category = container.querySelector('#product-category');
    const sort = container.querySelector('#product-sort');
    const table = container.querySelector('#products-table');

    search.value = filters.search;
    category.value = filters.category;
    sort.value = filters.sort;

    function paint() {
      table.innerHTML = tableHtml();
    }

    search.addEventListener('input', function () {
      filters.search = search.value;
      paint();
    });
    category.addEventListener('change', function () {
      filters.category = category.value;
      paint();
    });
    sort.addEventListener('change', function () {
      filters.sort = sort.value;
      paint();
    });

    container.querySelector('#add-product').addEventListener('click', function () {
      openProductForm(null);
    });
    container.querySelector('#export-products').addEventListener('click', exportProducts);
    container.querySelector('#import-products').addEventListener('click', openImportDialog);

    table.addEventListener('click', function (event) {
      const edit = event.target.closest('[data-edit]');
      if (edit) {
        openProductForm(SF.state.productById(edit.getAttribute('data-edit')));
        return;
      }

      const remove = event.target.closest('[data-delete]');
      if (remove) {
        confirmDelete(remove.getAttribute('data-delete'));
        return;
      }

      if (event.target.closest('[data-add-empty]')) {
        openProductForm(null);
        return;
      }

      if (event.target.closest('[data-clear-filters]')) {
        filters.search = '';
        filters.category = 'all';
        search.value = '';
        category.value = 'all';
        paint();
      }
    });

    paint();
  }

  SF.views = SF.views || {};
  SF.views.products = { render: render };
})(window.SF = window.SF || {});
