/* StockFlow – business-rule tests
 *
 * Dependency-free Node test suite for js/state.js. It mocks localStorage,
 * loads utils/storage/state into a shared context and exercises every rule
 * that matters: SKUs, stock, order creation, status flow, cancellation,
 * delete protection, dashboard aggregation, persistence and reseeding.
 *
 * Run from the project root:
 *   node tests/state.test.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');

const store = new Map();
global.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear()
};
global.window = { localStorage: global.localStorage };

function load() {
  delete global.window.SF;
  for (const file of ['js/utils.js', 'js/storage.js', 'js/state.js']) {
    const code = fs.readFileSync(path.join(root, file), 'utf8');
    vm.runInThisContext(code, { filename: file });
  }
  const SF = global.window.SF;
  SF.state.init();
  return SF;
}

let passed = 0;
let failed = 0;

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log('PASS ' + name);
  } else {
    failed += 1;
    console.log('FAIL ' + name + (detail ? ' — ' + detail : ''));
  }
}

/* ------------------------------------------------------------------ */
/* Seed data                                                           */
/* ------------------------------------------------------------------ */

let SF = load();
check('seeds 12 products', SF.state.products.length === 12, String(SF.state.products.length));
check('seeds 5 orders', SF.state.orders.length === 5, String(SF.state.orders.length));
check('seed order numbers', SF.state.orders[0].orderNumber === 'SF-1001');

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

let res = SF.state.createProduct({
  name: 'Duplicate',
  sku: 'aur-hp-01',
  category: 'Test',
  priceCents: 1000,
  stock: 1,
  threshold: 1
});
check('rejects duplicate SKU', res.ok === false && Boolean(res.errors.sku), JSON.stringify(res.errors));

res = SF.state.createProduct({
  name: 'Test Widget',
  sku: 'TST-WG-99',
  category: 'Test',
  priceCents: 2500,
  stock: 5,
  threshold: 2
});
check('creates valid product', res.ok === true);
const widgetId = res.ok ? res.product.id : null;

res = SF.state.createProduct({
  name: 'Bad Price',
  sku: 'BAD-1',
  category: 'Test',
  priceCents: 0,
  stock: 1,
  threshold: 1
});
check('rejects zero price', res.ok === false && Boolean(res.errors.price));

res = SF.state.createProduct({
  name: 'Bad Stock',
  sku: 'BAD-2',
  category: 'Test',
  priceCents: 100,
  stock: -1,
  threshold: 1
});
check('rejects negative stock', res.ok === false && Boolean(res.errors.stock));

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

res = SF.state.adjustStock('p-002', -999, 'Test');
check('rejects stock below zero', res.ok === false && SF.state.productById('p-002').stock === 3);

res = SF.state.adjustStock('p-002', 2, 'Test delivery');
check('increases stock', res.ok === true && SF.state.productById('p-002').stock === 5);
check('records adjustment', SF.state.adjustments.some((a) => a.reason === 'Test delivery' && a.change === 2));

res = SF.state.setThreshold('p-002', 4);
check('updates threshold', res.ok === true && SF.state.productById('p-002').threshold === 4);
res = SF.state.setThreshold('p-002', -1);
check('rejects negative threshold', res.ok === false);

/* ------------------------------------------------------------------ */
/* Orders and stock reservation                                        */
/* ------------------------------------------------------------------ */

res = SF.state.createOrder({
  customerName: 'Test Buyer',
  contact: 'test@example.com',
  items: [{ productId: 'p-002', qty: 99 }]
});
check('rejects insufficient stock', res.ok === false && /only has/.test(res.message), res.message);

res = SF.state.createOrder({
  customerName: 'Test Buyer',
  contact: 'test@example.com',
  items: [{ productId: 'p-002', qty: 1 }, { productId: 'p-002', qty: 1 }]
});
check('rejects duplicate product lines', res.ok === false && /once/.test(res.message), res.message);

const stockBefore = SF.state.productById('p-002').stock;
res = SF.state.createOrder({
  customerName: 'Test Buyer',
  contact: 'test@example.com',
  items: [{ productId: 'p-002', qty: 2 }]
});
check('creates valid order', res.ok === true);
const order = res.ok ? res.order : null;
check('order gets next number', order && order.orderNumber === 'SF-1006', order && order.orderNumber);
check('order starts pending', order && order.status === 'pending');
check('order reduces stock', SF.state.productById('p-002').stock === stockBefore - 2);
check('order records adjustment', SF.state.adjustments.some((a) => a.reason === 'Order SF-1006 created'));

/* ------------------------------------------------------------------ */
/* Status flow                                                         */
/* ------------------------------------------------------------------ */

res = SF.state.updateOrderStatus(order.id, 'processing');
check('pending -> processing', res.ok === true);
res = SF.state.updateOrderStatus(order.id, 'shipped');
check('processing -> shipped', res.ok === true);
res = SF.state.updateOrderStatus(order.id, 'completed');
check('shipped -> completed', res.ok === true);
res = SF.state.updateOrderStatus(order.id, 'pending');
check('completed -> pending blocked', res.ok === false);
res = SF.state.cancelOrder(order.id);
check('completed order cannot cancel', res.ok === false);

/* ------------------------------------------------------------------ */
/* Cancellation restores stock exactly once                            */
/* ------------------------------------------------------------------ */

const stockBeforeCancel = SF.state.productById('p-009').stock;
res = SF.state.createOrder({
  customerName: 'Cancel Buyer',
  contact: 'cancel@example.com',
  items: [{ productId: 'p-009', qty: 1 }]
});
check('creates order to cancel', res.ok === true);
const cancelledOrder = res.ok ? res.order : null;
check('cancel order starts pending', cancelledOrder && cancelledOrder.status === 'pending');
res = SF.state.cancelOrder(cancelledOrder.id);
check('cancels pending order', res.ok === true && SF.state.productById('p-009').stock === stockBeforeCancel);
const afterFirstCancel = SF.state.productById('p-009').stock;
res = SF.state.cancelOrder(cancelledOrder.id);
check('second cancel does not restore', res.ok === false && SF.state.productById('p-009').stock === afterFirstCancel);
res = SF.state.updateOrderStatus(cancelledOrder.id, 'processing');
check('cancelled cannot change status', res.ok === false);

/* ------------------------------------------------------------------ */
/* Delete protection                                                   */
/* ------------------------------------------------------------------ */

res = SF.state.deleteProduct('p-001');
check('blocks deleting product used in order', res.ok === false);
res = SF.state.deleteProduct(widgetId);
check('deletes unused product', res.ok === true && !SF.state.productById(widgetId));

/* ------------------------------------------------------------------ */
/* Derived dashboard data                                              */
/* ------------------------------------------------------------------ */

const stats = SF.state.dashboardStats();
const expectedRevenue = SF.state.orders
  .filter((o) => o.status !== 'cancelled')
  .reduce((sum, o) => sum + o.totalCents, 0);
check('revenue excludes cancelled', stats.revenueCents === expectedRevenue, stats.revenueCents + ' vs ' + expectedRevenue);
check('top sellers exclude cancelled', !stats.topSelling.some((row) => row.productId === 'p-009'));
check('low stock list includes low items', stats.lowStock.some((p) => p.id === 'p-002'));

/* ------------------------------------------------------------------ */
/* Persistence and reseeding                                           */
/* ------------------------------------------------------------------ */

const productCount = SF.state.products.length;
const orderCount = SF.state.orders.length;
SF = load();
check('persists product count', SF.state.products.length === productCount, String(SF.state.products.length));
check('persists order count', SF.state.orders.length === orderCount, String(SF.state.orders.length));
check('persists next order sequence', SF.state.orderSeq === 1007, String(SF.state.orderSeq));

store.clear();
SF = load();
check('reseeds after storage cleared', SF.state.products.length === 12 && SF.state.orders.length === 5);
check('fresh seed has no prior test order', !SF.state.orders.some((o) => o.orderNumber === 'SF-1006'));

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
