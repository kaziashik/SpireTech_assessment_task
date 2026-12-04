/* StockFlow – state and business rules
 *
 * Every mutation goes through this file. Views never touch LocalStorage
 * directly, which keeps the stock and order rules in one testable place.
 */
(function (SF) {
  'use strict';

  const KEYS = SF.storage.KEYS;
  const STATUS_FLOW = {
    pending: ['processing', 'cancelled'],
    processing: ['shipped', 'cancelled'],
    shipped: ['completed', 'cancelled'],
    completed: [],
    cancelled: []
  };
  const CANCELLABLE = ['pending', 'processing', 'shipped'];
  const STATUSES = ['pending', 'processing', 'shipped', 'completed', 'cancelled'];

  let products = [];
  let orders = [];
  let adjustments = [];
  let activity = [];
  let orderSeq = 1000;
  const listeners = [];

  /* ------------------------------------------------------------------ */
  /* Seed data                                                          */
  /* ------------------------------------------------------------------ */

  function buildSeed() {
    const now = Date.now();
    const day = 86400000;
    function ago(days, hours) {
      return new Date(now - days * day - (hours || 0) * 3600000).toISOString();
    }
    const created = ago(21);

    const seedProducts = [
      { id: 'p-001', name: 'Aurora Wireless Headphones', sku: 'AUR-HP-01', category: 'Audio', priceCents: 12999, stock: 24, threshold: 5, createdAt: created, updatedAt: created },
      { id: 'p-002', name: 'Pulse Bluetooth Speaker', sku: 'PUL-SPK-02', category: 'Audio', priceCents: 4999, stock: 3, threshold: 5, createdAt: created, updatedAt: created },
      { id: 'p-003', name: 'Nimbus USB-C Hub', sku: 'NIM-HUB-03', category: 'Accessories', priceCents: 3499, stock: 40, threshold: 8, createdAt: created, updatedAt: created },
      { id: 'p-004', name: 'Vertex Mechanical Keyboard', sku: 'VER-KB-04', category: 'Accessories', priceCents: 8999, stock: 0, threshold: 4, createdAt: created, updatedAt: created },
      { id: 'p-005', name: 'Lumen Desk Lamp', sku: 'LUM-LMP-05', category: 'Home', priceCents: 4599, stock: 12, threshold: 3, createdAt: created, updatedAt: created },
      { id: 'p-006', name: 'Terra Ceramic Mug', sku: 'TER-MUG-06', category: 'Home', priceCents: 1299, stock: 60, threshold: 10, createdAt: created, updatedAt: created },
      { id: 'p-007', name: 'Orbit Laptop Stand', sku: 'ORB-STD-07', category: 'Accessories', priceCents: 2999, stock: 7, threshold: 8, createdAt: created, updatedAt: created },
      { id: 'p-008', name: 'Zephyr Portable Charger', sku: 'ZEP-CHG-08', category: 'Power', priceCents: 3999, stock: 31, threshold: 6, createdAt: created, updatedAt: created },
      { id: 'p-009', name: 'Echo Noise-Cancelling Earbuds', sku: 'ECH-EB-09', category: 'Audio', priceCents: 7999, stock: 19, threshold: 5, createdAt: created, updatedAt: created },
      { id: 'p-010', name: 'Slate Notebook Set', sku: 'SLA-NB-10', category: 'Stationery', priceCents: 1599, stock: 85, threshold: 15, createdAt: created, updatedAt: created },
      { id: 'p-011', name: 'Flux Cable Kit', sku: 'FLX-CBL-11', category: 'Power', priceCents: 1999, stock: 12, threshold: 6, createdAt: created, updatedAt: created },
      { id: 'p-012', name: 'Halo Monitor Light', sku: 'HAL-ML-12', category: 'Home', priceCents: 5499, stock: 9, threshold: 10, createdAt: created, updatedAt: created }
    ];

    function product(id) {
      return seedProducts.find(function (item) { return item.id === id; });
    }

    function item(id, qty) {
      const p = product(id);
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        qty: qty,
        unitPriceCents: p.priceCents,
        lineTotalCents: p.priceCents * qty
      };
    }

    function total(items) {
      return items.reduce(function (sum, line) { return sum + line.lineTotalCents; }, 0);
    }

    const seedOrders = [
      {
        id: 'o-1001', orderNumber: 'SF-1001', customerName: 'Amara Okafor', contact: 'amara.okafor@example.com',
        items: [item('p-001', 1), item('p-003', 2)], status: 'completed',
        createdAt: ago(6, 2), updatedAt: ago(3),
        statusHistory: [
          { status: 'pending', at: ago(6, 2) },
          { status: 'processing', at: ago(5) },
          { status: 'shipped', at: ago(4) },
          { status: 'completed', at: ago(3) }
        ]
      },
      {
        id: 'o-1002', orderNumber: 'SF-1002', customerName: 'Daniel Kim', contact: '+1 415 555 0138',
        items: [item('p-002', 1), item('p-006', 3)], status: 'shipped',
        createdAt: ago(3), updatedAt: ago(1),
        statusHistory: [
          { status: 'pending', at: ago(3) },
          { status: 'processing', at: ago(2) },
          { status: 'shipped', at: ago(1) }
        ]
      },
      {
        id: 'o-1003', orderNumber: 'SF-1003', customerName: 'Priya Nair', contact: 'priya.nair@example.com',
        items: [item('p-010', 2), item('p-005', 1)], status: 'processing',
        createdAt: ago(1, 6), updatedAt: ago(0, 6),
        statusHistory: [
          { status: 'pending', at: ago(1, 6) },
          { status: 'processing', at: ago(0, 6) }
        ]
      },
      {
        id: 'o-1004', orderNumber: 'SF-1004', customerName: 'Tom Becker', contact: 'tom.becker@example.com',
        items: [item('p-009', 1)], status: 'cancelled',
        createdAt: ago(2, 4), updatedAt: ago(2, 3),
        statusHistory: [
          { status: 'pending', at: ago(2, 4) },
          { status: 'cancelled', at: ago(2, 3) }
        ]
      },
      {
        id: 'o-1005', orderNumber: 'SF-1005', customerName: 'Sofia Rossi', contact: 'sofia.rossi@example.com',
        items: [item('p-008', 2)], status: 'pending',
        createdAt: ago(0, 5), updatedAt: ago(0, 5),
        statusHistory: [{ status: 'pending', at: ago(0, 5) }]
      }
    ];

    seedOrders.forEach(function (order) {
      order.totalCents = total(order.items);
    });

    const seedAdjustments = [];

    seedOrders.forEach(function (order) {
      order.items.forEach(function (line) {
        const p = product(line.productId);
        if (order.status === 'cancelled') {
          // Creation debit, then the cancel restore. The product ends where it is now.
          seedAdjustments.push({
            id: SF.utils.uid('adj'), productId: p.id, productName: p.name, change: -line.qty,
            reason: 'Order ' + order.orderNumber + ' created', before: p.stock, after: p.stock - line.qty,
            createdAt: order.createdAt
          });
          seedAdjustments.push({
            id: SF.utils.uid('adj'), productId: p.id, productName: p.name, change: line.qty,
            reason: 'Order ' + order.orderNumber + ' cancelled', before: p.stock - line.qty, after: p.stock,
            createdAt: order.updatedAt
          });
        } else {
          seedAdjustments.push({
            id: SF.utils.uid('adj'), productId: p.id, productName: p.name, change: -line.qty,
            reason: 'Order ' + order.orderNumber + ' created', before: p.stock + line.qty, after: p.stock,
            createdAt: order.createdAt
          });
        }
      });
    });

    seedAdjustments.push(
      { id: SF.utils.uid('adj'), productId: 'p-011', productName: 'Flux Cable Kit', change: 12, reason: 'Supplier delivery', before: 0, after: 12, createdAt: ago(9) },
      { id: SF.utils.uid('adj'), productId: 'p-004', productName: 'Vertex Mechanical Keyboard', change: -5, reason: 'Damaged units removed', before: 5, after: 0, createdAt: ago(1) }
    );

    const seedActivity = [
      { id: SF.utils.uid('act'), type: 'order', description: 'Order SF-1005 created for Sofia Rossi (2 items)', at: ago(0, 5) },
      { id: SF.utils.uid('act'), type: 'status', description: 'Order SF-1003 status changed: Pending → Processing', at: ago(0, 6) },
      { id: SF.utils.uid('act'), type: 'order', description: 'Order SF-1003 created for Priya Nair (2 items)', at: ago(1, 6) },
      { id: SF.utils.uid('act'), type: 'inventory', description: 'Vertex Mechanical Keyboard stock decreased by 5 (5 → 0) — Damaged units removed', at: ago(1) },
      { id: SF.utils.uid('act'), type: 'status', description: 'Order SF-1002 status changed: Processing → Shipped', at: ago(1) },
      { id: SF.utils.uid('act'), type: 'cancel', description: 'Order SF-1004 cancelled — stock restored for 1 item', at: ago(2, 3) },
      { id: SF.utils.uid('act'), type: 'order', description: 'Order SF-1004 created for Tom Becker (1 item)', at: ago(2, 4) },
      { id: SF.utils.uid('act'), type: 'order', description: 'Order SF-1002 created for Daniel Kim (2 items)', at: ago(3) },
      { id: SF.utils.uid('act'), type: 'order', description: 'Order SF-1001 created for Amara Okafor (2 items)', at: ago(6, 2) },
      { id: SF.utils.uid('act'), type: 'product', description: 'Product updated: Halo Monitor Light', at: ago(12) }
    ];

    return {
      products: seedProducts,
      orders: seedOrders,
      adjustments: seedAdjustments,
      activity: seedActivity,
      orderSeq: 1005
    };
  }

  /* ------------------------------------------------------------------ */
  /* Persistence and subscriptions                                      */
  /* ------------------------------------------------------------------ */

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function orderItems(order) {
    return order && Array.isArray(order.items) ? order.items : [];
  }

  function normalizeOrder(order) {
    if (!order || typeof order !== 'object') return null;
    const copy = Object.assign({}, order);
    copy.items = asArray(copy.items).filter(function (line) {
      return line && typeof line === 'object';
    });
    copy.statusHistory = asArray(copy.statusHistory).filter(function (entry) {
      return entry && typeof entry === 'object';
    });
    if (!Array.isArray(order.items) || !Array.isArray(order.statusHistory)) {
      return copy;
    }
    return copy;
  }

  function persistAll() {
    const writes = [
      SF.storage.write(KEYS.products, products),
      SF.storage.write(KEYS.orders, orders),
      SF.storage.write(KEYS.adjustments, adjustments),
      SF.storage.write(KEYS.activity, activity),
      SF.storage.write(KEYS.orderSeq, orderSeq),
      SF.storage.write(KEYS.schema, SF.storage.SCHEMA_VERSION)
    ];
    return writes.every(Boolean);
  }

  function notify() {
    listeners.slice().forEach(function (fn) {
      try { fn(); } catch (error) { console.error('StockFlow listener failed', error); }
    });
  }

  function commit() {
    const saved = persistAll();
    notify();
    return saved;
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      const index = listeners.indexOf(fn);
      if (index >= 0) listeners.splice(index, 1);
    };
  }

  function applySeed(seed) {
    products = seed.products;
    orders = seed.orders;
    adjustments = seed.adjustments;
    activity = seed.activity;
    orderSeq = seed.orderSeq;
  }

  function loadFromStorage() {
    const storedProducts = SF.storage.read(KEYS.products, null);
    const storedOrders = SF.storage.read(KEYS.orders, null);
    const schema = SF.storage.read(KEYS.schema, null);

    const productsMissing = !Array.isArray(storedProducts);
    const blankCatalogue =
      Array.isArray(storedProducts) &&
      storedProducts.length === 0 &&
      (!Array.isArray(storedOrders) || storedOrders.length === 0);
    const schemaMismatch = schema != null && schema !== SF.storage.SCHEMA_VERSION;

    if (productsMissing || blankCatalogue || schemaMismatch) {
      applySeed(buildSeed());
      persistAll();
      return { seeded: true };
    }

    products = storedProducts.filter(function (product) {
      return product && typeof product === 'object' && product.id;
    });
    orders = asArray(storedOrders).map(normalizeOrder).filter(Boolean);
    adjustments = asArray(SF.storage.read(KEYS.adjustments, null)).filter(function (row) {
      return row && typeof row === 'object';
    });
    activity = asArray(SF.storage.read(KEYS.activity, null)).filter(function (row) {
      return row && typeof row === 'object';
    });

    const storedSeq = SF.storage.read(KEYS.orderSeq, null);
    if (Number.isInteger(storedSeq) && storedSeq >= 1000) {
      orderSeq = storedSeq;
    } else {
      orderSeq = orders.reduce(function (max, order) {
        const numeric = Number.parseInt(String(order.orderNumber || '').replace(/\D/g, ''), 10);
        return Number.isInteger(numeric) ? Math.max(max, numeric) : max;
      }, 1000);
    }

    return { seeded: false };
  }

  function init() {
    loadFromStorage();
  }

  function reload() {
    loadFromStorage();
    notify();
  }

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                      */
  /* ------------------------------------------------------------------ */

  function productById(id) {
    return products.find(function (product) { return product.id === id; }) || null;
  }

  function orderById(id) {
    return orders.find(function (order) { return order.id === id; }) || null;
  }

  function skuExists(sku, excludeId) {
    const normal = String(sku || '').trim().toUpperCase();
    return products.some(function (product) {
      return product.id !== excludeId && String(product.sku || '').trim().toUpperCase() === normal;
    });
  }

  function productInOrders(productId) {
    return orders.some(function (order) {
      return orderItems(order).some(function (line) { return line.productId === productId; });
    });
  }

  function persistFailure() {
    return {
      ok: false,
      message: 'Could not save to this browser. Local storage may be full or blocked.'
    };
  }

  function logActivity(type, description) {
    activity.push({
      id: SF.utils.uid('act'),
      type: type,
      description: description,
      at: new Date().toISOString()
    });
    if (activity.length > 500) activity = activity.slice(activity.length - 500);
  }

  function recordAdjustment(product, change, reason, before, after, createdAt) {
    adjustments.push({
      id: SF.utils.uid('adj'),
      productId: product.id,
      productName: product.name,
      change: change,
      reason: reason,
      before: before,
      after: after,
      createdAt: createdAt || new Date().toISOString()
    });
  }

  /* ------------------------------------------------------------------ */
  /* Products                                                           */
  /* ------------------------------------------------------------------ */

  function validateProduct(input, excludeId) {
    const source = input || {};
    const errors = {};
    const value = {};

    value.name = String(source.name || '').trim();
    if (!value.name) errors.name = 'Product name is required.';
    else if (value.name.length > 80) errors.name = 'Keep the name under 80 characters.';

    value.sku = String(source.sku || '').trim().toUpperCase();
    if (!value.sku) {
      errors.sku = 'SKU is required.';
    } else if (!/^[A-Z0-9][A-Z0-9._ -]{1,29}$/.test(value.sku)) {
      errors.sku = 'Use 2–30 letters, numbers, dashes, dots or spaces.';
    } else if (skuExists(value.sku, excludeId)) {
      errors.sku = 'That SKU is already used by another product.';
    }

    value.category = String(source.category || '').trim();
    if (!value.category) errors.category = 'Category is required.';
    else if (value.category.length > 40) errors.category = 'Keep the category under 40 characters.';

    const priceCents = Number(source.priceCents);
    if (!Number.isInteger(priceCents) || priceCents <= 0) {
      errors.price = 'Enter a price greater than 0.';
    } else if (priceCents > 100000000) {
      errors.price = 'That price is too large.';
    }
    value.priceCents = priceCents;

    const stock = Number(source.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      errors.stock = 'Stock must be a whole number of 0 or more.';
    } else if (stock > 1000000) {
      errors.stock = 'Stock cannot exceed 1,000,000.';
    }
    value.stock = stock;

    const threshold = Number(source.threshold);
    if (!Number.isInteger(threshold) || threshold < 0) {
      errors.threshold = 'Threshold must be a whole number of 0 or more.';
    } else if (threshold > 1000000) {
      errors.threshold = 'Threshold cannot exceed 1,000,000.';
    }
    value.threshold = threshold;

    return { ok: Object.keys(errors).length === 0, errors: errors, value: value };
  }

  function firstError(errors) {
    const keys = Object.keys(errors || {});
    return keys.length ? errors[keys[0]] : 'Please check the form.';
  }

  function createProduct(input) {
    const result = validateProduct(input);
    if (!result.ok) return { ok: false, errors: result.errors, message: firstError(result.errors) };

    const now = new Date().toISOString();
    const product = {
      id: SF.utils.uid('p'),
      name: result.value.name,
      sku: result.value.sku,
      category: result.value.category,
      priceCents: result.value.priceCents,
      stock: result.value.stock,
      threshold: result.value.threshold,
      createdAt: now,
      updatedAt: now
    };

    products.push(product);
    logActivity('product', 'Product created: ' + product.name);
    if (!commit()) return persistFailure();
    return { ok: true, product: product };
  }

  function updateProduct(id, input) {
    const product = productById(id);
    if (!product) return { ok: false, errors: {}, message: 'That product could not be found.' };

    // Stock is inventory-owned. Keep the current on-hand quantity so product
    // edits cannot bypass adjustment history or drift from reserved orders.
    const result = validateProduct({
      name: input && input.name,
      sku: input && input.sku,
      category: input && input.category,
      priceCents: input && input.priceCents,
      stock: product.stock,
      threshold: input && input.threshold
    }, id);
    if (!result.ok) return { ok: false, errors: result.errors, message: firstError(result.errors) };

    product.name = result.value.name;
    product.sku = result.value.sku;
    product.category = result.value.category;
    product.priceCents = result.value.priceCents;
    product.threshold = result.value.threshold;
    product.updatedAt = new Date().toISOString();

    logActivity('product', 'Product updated: ' + product.name);
    if (!commit()) return persistFailure();
    return { ok: true, product: product };
  }

  function deleteProduct(id) {
    const product = productById(id);
    if (!product) return { ok: false, message: 'That product could not be found.' };

    if (productInOrders(id)) {
      return {
        ok: false,
        message: 'This product is used in an order, so it cannot be deleted. Keep it for order history.'
      };
    }

    products = products.filter(function (item) { return item.id !== id; });
    logActivity('product', 'Product deleted: ' + product.name);
    if (!commit()) return persistFailure();
    return { ok: true };
  }

  /* ------------------------------------------------------------------ */
  /* Inventory                                                          */
  /* ------------------------------------------------------------------ */

  function adjustStock(productId, change, reason) {
    const product = productById(productId);
    if (!product) return { ok: false, message: 'That product could not be found.' };

    const delta = Number(change);
    if (!Number.isInteger(delta) || delta === 0) {
      return { ok: false, message: 'Quantity must be a whole number other than 0.' };
    }

    const why = String(reason || '').trim();
    if (!why) return { ok: false, message: 'A reason is required for every stock adjustment.' };
    if (why.length > 120) return { ok: false, message: 'Keep the reason under 120 characters.' };

    const before = product.stock;
    const after = before + delta;

    if (after < 0) {
      return { ok: false, message: 'Stock cannot go below 0. Only ' + before + ' available.' };
    }

    product.stock = after;
    recordAdjustment(product, delta, why, before, after);

    logActivity(
      'inventory',
      product.name + ' stock ' + (delta > 0 ? 'increased' : 'decreased') + ' by ' +
      Math.abs(delta) + ' (' + before + ' → ' + after + ') — ' + why
    );

    if (!commit()) return persistFailure();
    return { ok: true, product: product };
  }

  function setThreshold(productId, value) {
    const product = productById(productId);
    if (!product) return { ok: false, message: 'That product could not be found.' };

    const threshold = Number(value);
    if (!Number.isInteger(threshold) || threshold < 0) {
      return { ok: false, message: 'Threshold must be a whole number of 0 or more.' };
    }
    if (threshold > 1000000) {
      return { ok: false, message: 'Threshold cannot exceed 1,000,000.' };
    }
    if (threshold === product.threshold) {
      return { ok: true, product: product, unchanged: true };
    }

    product.threshold = threshold;
    product.updatedAt = new Date().toISOString();
    logActivity('product', 'Low-stock threshold for ' + product.name + ' set to ' + threshold);
    if (!commit()) return persistFailure();
    return { ok: true, product: product };
  }

  /* ------------------------------------------------------------------ */
  /* Orders                                                             */
  /* ------------------------------------------------------------------ */

  function validateOrder(input) {
    const source = input || {};
    const errors = {};
    const customerName = String(source.customerName || '').trim();
    const contact = String(source.contact || '').trim();

    if (!customerName) errors.customerName = 'Customer name is required.';
    else if (customerName.length > 80) errors.customerName = 'Keep the customer name under 80 characters.';

    if (!contact) {
      errors.contact = 'Email or phone is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^[+()\-\s\d]{7,20}$/.test(contact)) {
      errors.contact = 'Enter a valid email address or phone number.';
    }

    const rows = Array.isArray(source.items) ? source.items : [];
    const merged = new Map();
    let itemsError = '';

    if (rows.length === 0) itemsError = 'Add at least one product to the order.';

    rows.forEach(function (row) {
      if (!row || !row.productId) {
        if (!itemsError) itemsError = 'Choose a product for every line.';
        return;
      }
      const product = productById(row.productId);
      if (!product) {
        itemsError = 'One of the selected products no longer exists.';
        return;
      }
      const qty = Number(row.qty);
      if (!Number.isInteger(qty) || qty <= 0) {
        itemsError = 'Quantity for ' + product.name + ' must be a whole number of 1 or more.';
        return;
      }
      if (merged.has(product.id)) {
        itemsError = 'Each product can only appear once in an order.';
        return;
      }
      merged.set(product.id, { product: product, qty: qty });
    });

    if (!itemsError) {
      merged.forEach(function (entry) {
        if (!itemsError && entry.qty > entry.product.stock) {
          itemsError = entry.product.name + ' only has ' + entry.product.stock +
            ' in stock (you requested ' + entry.qty + ').';
        }
      });
    }

    if (itemsError) errors.items = itemsError;

    return {
      ok: Object.keys(errors).length === 0,
      errors: errors,
      value: { customerName: customerName, contact: contact, items: Array.from(merged.values()) }
    };
  }

  function createOrder(input) {
    const result = validateOrder(input);
    if (!result.ok) {
      return {
        ok: false,
        errors: result.errors,
        message: result.errors.items || result.errors.customerName || result.errors.contact || 'Please check the order.'
      };
    }

    const now = new Date().toISOString();
    orderSeq += 1;
    const orderNumber = 'SF-' + orderSeq;

    const items = result.value.items.map(function (entry) {
      return {
        productId: entry.product.id,
        name: entry.product.name,
        sku: entry.product.sku,
        qty: entry.qty,
        unitPriceCents: entry.product.priceCents,
        lineTotalCents: entry.product.priceCents * entry.qty
      };
    });

    const totalCents = items.reduce(function (sum, line) { return sum + line.lineTotalCents; }, 0);

    const order = {
      id: SF.utils.uid('o'),
      orderNumber: orderNumber,
      customerName: result.value.customerName,
      contact: result.value.contact,
      items: items,
      totalCents: totalCents,
      status: 'pending',
      statusHistory: [{ status: 'pending', at: now }],
      createdAt: now,
      updatedAt: now
    };

    result.value.items.forEach(function (entry) {
      const before = entry.product.stock;
      entry.product.stock = before - entry.qty;
      recordAdjustment(entry.product, -entry.qty, 'Order ' + orderNumber + ' created', before, entry.product.stock, now);
    });

    orders.push(order);
    logActivity('order', 'Order ' + orderNumber + ' created for ' + order.customerName + ' (' + SF.utils.plural(items.length, 'item') + ')');
    if (!commit()) return persistFailure();
    return { ok: true, order: order };
  }

  function allowedStatuses(status) {
    return (STATUS_FLOW[status] || []).slice();
  }

  function updateOrderStatus(orderId, nextStatus) {
    const order = orderById(orderId);
    if (!order) return { ok: false, message: 'That order could not be found.' };

    const next = String(nextStatus || '').toLowerCase();

    if (next === 'cancelled') return cancelOrder(orderId);

    if (!allowedStatuses(order.status).includes(next)) {
      let message = 'Cannot change a ' + SF.utils.titleCase(order.status) + ' order to ' + SF.utils.titleCase(next) + '.';
      if (order.status === 'completed') message = 'Completed orders are final and cannot change status.';
      if (order.status === 'cancelled') message = 'Cancelled orders cannot change status.';
      return { ok: false, message: message };
    }

    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];

    const previous = order.status;
    const now = new Date().toISOString();
    order.status = next;
    order.statusHistory.push({ status: next, at: now });
    order.updatedAt = now;

    logActivity('status', 'Order ' + order.orderNumber + ' status changed: ' + SF.utils.titleCase(previous) + ' → ' + SF.utils.titleCase(next));
    if (!commit()) return persistFailure();
    return { ok: true, order: order };
  }

  function cancelOrder(orderId) {
    const order = orderById(orderId);
    if (!order) return { ok: false, message: 'That order could not be found.' };

    if (order.status === 'cancelled') {
      return { ok: false, message: 'This order is already cancelled. Stock is only restored once.' };
    }
    if (!CANCELLABLE.includes(order.status)) {
      return { ok: false, message: 'Completed orders cannot be cancelled.' };
    }

    const now = new Date().toISOString();
    const lines = orderItems(order);
    let restored = 0;
    let missing = 0;

    lines.forEach(function (line) {
      const product = productById(line.productId);
      if (!product) {
        missing += 1;
        return;
      }
      const qty = Number(line.qty) || 0;
      const before = product.stock;
      product.stock = before + qty;
      recordAdjustment(product, qty, 'Order ' + order.orderNumber + ' cancelled', before, product.stock, now);
      restored += 1;
    });

    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    order.status = 'cancelled';
    order.statusHistory.push({ status: 'cancelled', at: now });
    order.updatedAt = now;

    let description =
      'Order ' + order.orderNumber + ' cancelled — stock restored for ' +
      SF.utils.plural(restored, 'item');
    if (missing) {
      description += ' (' + SF.utils.plural(missing, 'missing product') + ' could not be restored)';
    }
    logActivity('cancel', description);
    if (!commit()) return persistFailure();

    const result = { ok: true, order: order, restored: restored, missing: missing };
    if (missing) {
      result.warning =
        'Order cancelled, but ' + SF.utils.plural(missing, 'line') +
        ' referenced a missing product so that stock could not be restored.';
    }
    return result;
  }

  /* ------------------------------------------------------------------ */
  /* Derived data                                                       */
  /* ------------------------------------------------------------------ */

  function byNewest(a, b) {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  }

  function adjustmentHistory() {
    return adjustments.slice().sort(byNewest);
  }

  function activityFeed() {
    return activity.slice().sort(function (a, b) {
      return new Date(b.at).getTime() - new Date(a.at).getTime();
    });
  }

  function dashboardStats() {
    const activeOrders = orders.filter(function (order) { return order.status !== 'cancelled'; });
    const revenueCents = activeOrders.reduce(function (sum, order) { return sum + Number(order.totalCents || 0); }, 0);

    const lowStock = products
      .filter(function (product) { return product.stock <= product.threshold; })
      .sort(function (a, b) { return (a.stock - b.stock) || a.name.localeCompare(b.name); });

    const recentOrders = orders.slice().sort(byNewest).slice(0, 5);

    const sales = new Map();
    activeOrders.forEach(function (order) {
      orderItems(order).forEach(function (line) {
        const key = line.productId || line.name;
        const row = sales.get(key) || {
          productId: line.productId,
          name: line.name,
          sku: line.sku,
          qty: 0,
          revenueCents: 0
        };
        row.qty += Number(line.qty) || 0;
        row.revenueCents += Number(line.lineTotalCents || (line.unitPriceCents * line.qty) || 0);
        sales.set(key, row);
      });
    });

    const topSelling = Array.from(sales.values())
      .sort(function (a, b) { return (b.qty - a.qty) || (b.revenueCents - a.revenueCents); })
      .slice(0, 5);

    return {
      totalProducts: products.length,
      totalOrders: orders.length,
      activeOrders: activeOrders.length,
      cancelledOrders: orders.length - activeOrders.length,
      outOfStock: products.filter(function (product) { return product.stock <= 0; }).length,
      revenueCents: revenueCents,
      lowStock: lowStock,
      recentOrders: recentOrders,
      topSelling: topSelling
    };
  }

  /* ------------------------------------------------------------------ */
  /* CSV export / import                                                */
  /* ------------------------------------------------------------------ */

  const PRODUCT_CSV_HEADERS = ['name', 'sku', 'category', 'price', 'stock', 'threshold'];

  function productsCsvTemplate() {
    return SF.utils.rowsToCsv(PRODUCT_CSV_HEADERS, [
      ['Sample Widget', 'SMP-WDG-01', 'Accessories', '19.99', '10', '3']
    ]);
  }

  function exportProductsCsv(list) {
    const source = Array.isArray(list) ? list : products;
    const rows = source.map(function (product) {
      return [
        product.name,
        product.sku,
        product.category,
        (product.priceCents / 100).toFixed(2),
        product.stock,
        product.threshold
      ];
    });
    return SF.utils.rowsToCsv(PRODUCT_CSV_HEADERS, rows);
  }

  function exportOrdersCsv(list) {
    const source = Array.isArray(list) ? list : orders;
    const headers = [
      'orderNumber',
      'customerName',
      'contact',
      'status',
      'total',
      'itemCount',
      'items',
      'createdAt'
    ];
    const rows = source
      .slice()
      .sort(byNewest)
      .map(function (order) {
        const lines = orderItems(order);
        const items = lines.map(function (line) {
          return line.name + ' x' + line.qty;
        }).join('; ');
        return [
          order.orderNumber,
          order.customerName,
          order.contact,
          order.status,
          (Number(order.totalCents || 0) / 100).toFixed(2),
          lines.length,
          items,
          order.createdAt
        ];
      });
    return SF.utils.rowsToCsv(headers, rows);
  }

  function importProductsFromCsv(text) {
    const parsed = SF.utils.parseCsv(text);
    if (!parsed.ok) return { ok: false, message: parsed.message, created: [], errors: [] };

    const missing = PRODUCT_CSV_HEADERS.filter(function (header) {
      return parsed.headers.indexOf(header) === -1;
    });
    if (missing.length) {
      return {
        ok: false,
        message: 'Missing required columns: ' + missing.join(', ') + '.',
        created: [],
        errors: []
      };
    }

    if (!parsed.rows.length) {
      return { ok: false, message: 'CSV has a header row but no product rows.', created: [], errors: [] };
    }

    const created = [];
    const errors = [];
    const seenSkus = Object.create(null);
    const now = new Date().toISOString();
    let changed = false;

    parsed.rows.forEach(function (row, index) {
      const rowNumber = index + 2;
      const skuKey = String(row.sku || '').trim().toUpperCase();

      if (skuKey && seenSkus[skuKey]) {
        errors.push({ row: rowNumber, message: 'Duplicate SKU in this file: ' + skuKey });
        return;
      }

      const result = validateProduct({
        name: row.name,
        sku: row.sku,
        category: row.category,
        priceCents: SF.utils.toCents(row.price),
        stock: SF.utils.parseInteger(row.stock),
        threshold: SF.utils.parseInteger(row.threshold)
      });

      if (!result.ok) {
        errors.push({ row: rowNumber, message: firstError(result.errors) });
        return;
      }

      const product = {
        id: SF.utils.uid('p'),
        name: result.value.name,
        sku: result.value.sku,
        category: result.value.category,
        priceCents: result.value.priceCents,
        stock: result.value.stock,
        threshold: result.value.threshold,
        createdAt: now,
        updatedAt: now
      };

      products.push(product);
      seenSkus[product.sku] = true;
      created.push(product);
      changed = true;
      logActivity('product', 'Product imported: ' + product.name + ' (' + product.sku + ')');
    });

    if (changed && !commit()) {
      return {
        ok: false,
        message: persistFailure().message,
        created: [],
        errors: errors
      };
    }

    if (!created.length) {
      return {
        ok: false,
        message: 'No products were imported. ' + (errors[0] ? errors[0].message : 'Check each row.'),
        created: created,
        errors: errors
      };
    }

    return {
      ok: true,
      created: created,
      errors: errors,
      message:
        SF.utils.plural(created.length, 'product') + ' imported' +
        (errors.length ? '; ' + SF.utils.plural(errors.length, 'row') + ' skipped' : '') + '.'
    };
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                         */
  /* ------------------------------------------------------------------ */

  const api = {
    init: init,
    reload: reload,
    subscribe: subscribe,
    STATUSES: STATUSES,
    STATUS_FLOW: STATUS_FLOW,
    CANCELLABLE: CANCELLABLE,
    productById: productById,
    orderById: orderById,
    skuExists: skuExists,
    productInOrders: productInOrders,
    validateProduct: validateProduct,
    createProduct: createProduct,
    updateProduct: updateProduct,
    deleteProduct: deleteProduct,
    adjustStock: adjustStock,
    setThreshold: setThreshold,
    validateOrder: validateOrder,
    createOrder: createOrder,
    allowedStatuses: allowedStatuses,
    updateOrderStatus: updateOrderStatus,
    cancelOrder: cancelOrder,
    adjustmentHistory: adjustmentHistory,
    activityFeed: activityFeed,
    dashboardStats: dashboardStats,
    productsCsvTemplate: productsCsvTemplate,
    exportProductsCsv: exportProductsCsv,
    exportOrdersCsv: exportOrdersCsv,
    importProductsFromCsv: importProductsFromCsv
  };

  Object.defineProperties(api, {
    products: { get: function () { return products; } },
    orders: { get: function () { return orders; } },
    adjustments: { get: function () { return adjustments; } },
    activity: { get: function () { return activity; } },
    orderSeq: { get: function () { return orderSeq; } }
  });

  SF.state = api;
})(window.SF = window.SF || {});
