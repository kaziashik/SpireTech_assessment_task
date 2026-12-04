# AI usage — StockFlow

I used AI as a pair programmer for this assessment: to turn the brief into a plan, scaffold repetitive UI code, review the business rules and generate test scenarios. I reviewed the output, changed parts of it, and verified the final behaviour with automated and manual tests. The application logic that enforces stock and order rules lives in `js/state.js` and is covered by `tests/state.test.js`.

Tooling used: an AI coding assistant in the editor, plus headless Chrome/Puppeteer for UI verification and Node for the business-rule test suite.

---

## Prompt log

| # | Prompt | What the AI produced | What I changed / why |
|---|---|---|---|
| 1 | "Read the StockFlow 48-hour tracker and produce a task-by-task implementation plan. Include the data model, LocalStorage keys, order status rules and a recommended file structure." | A phased plan, four data models and an initial status matrix. | I chose classic scripts instead of ES modules so `index.html` works from `file://` as well as GitHub Pages. I decided to block product deletion for any product referenced by an order, to preserve order details. I allowed cancellation from Pending, Processing and Shipped, but not Completed. |
| 2 | "Implement a vanilla JS state layer for StockFlow. Every mutation must go through it: product validation, unique SKU, stock adjustments with a reason, order creation that checks and reserves stock, status transitions, cancellation that restores stock exactly once, activity logging and derived dashboard stats." | `js/state.js` with validation helpers, seed data, mutation functions and the status flow constant. | I fixed an off-by-one in order numbering (the first new order reused `SF-1005`), added rejection of duplicate product lines within one order, capped adjustment reasons, and made the cancel guard rely on the stored order status rather than a UI flag. |
| 3 | "Build the Products view with an add/edit form, inline validation, duplicate-SKU feedback, delete confirmation, search by name or SKU, category filter and price/stock sorting that all work together." | `js/views/products.js` with a modal form, a filter state object and a table renderer. | `form.name` resolved to the form's own `name` property instead of the input, so I switched all reads to `form.querySelector('[name="…"]')`. I added a category datalist, kept the current product out of the duplicate-SKU check, and escaped all inserted product text. |
| 4 | "Build the Inventory view: current stock for every product, In stock / Low stock / Out of stock badges, add/remove stock with quantity and reason, threshold editing, all/low/out filters and an adjustment history with before and after values." | `js/views/inventory.js` and the adjustment modal. | I made the low-stock filter exclude out-of-stock items so the three filters do not overlap. I added Enter-to-save on thresholds and ensured stock validation happens in the state layer, not only in the form. |
| 5 | "Build order management. Allow multiple line items, calculate line and order totals live, reject orders with insufficient stock, snapshot product prices, start at Pending, show order details and a status timeline, enforce Pending → Processing → Shipped → Completed, and make cancellation restore stock only once." | `js/views/orders.js` with a dynamic line-item form and a details dialog. | I added snapshotted item names/SKUs/prices so later product edits do not mutate historical orders. I consolidated the status rules into one matrix and made the state layer reject invalid transitions even if the UI is bypassed. I also added duplicate-line detection and a guard against completed-order cancellation. |
| 6 | "Create the shared stylesheet for a professional inventory dashboard: sidebar, cards, tables, forms, badges, modals, toasts, light and dark themes, and responsive layouts at 1200px, 768px and 375px. Convert tables into cards on mobile." | `css/style.css` with design tokens, themes and breakpoints. | The first mobile version had a 50px horizontal overflow because the sidebar's brand text and expanding nav gave the grid an intrinsic width. I added `min-width: 0` to the sidebar and nav and hid the brand label below 680px. Verified at 390, 768, 1024 and 1440px. |
| 7 | "Write a dependency-free Node test suite for the StockFlow state layer. Mock localStorage, load utils/storage/state, and cover duplicate SKU, negative stock, insufficient stock, all status transitions, double cancel, delete protection, revenue rules, persistence and reseeding." | `tests/state.test.js`. | The first run exposed the order-number collision. After the fix, the suite reported 39 passing checks. |
| 8 | "Write a Puppeteer test for the rendered UI. Exercise product add/edit/delete, duplicate SKU, inventory adjustments, order creation, the full status flow, single-restore cancellation, persistence, dark mode, mobile layout and clearing storage." | A 42-check end-to-end script. | The script found a dashboard rendering bug (see below) and the mobile overflow. I also fixed a dashboard event listener that was re-attached to the persistent view container on every render. |

---

## Examples of AI-generated code I used

### 1. The status matrix

The AI proposed a single transition table rather than scattered `if` statements. I kept this because it makes invalid transitions impossible in one place:

```js
const STATUS_FLOW = {
  pending:    ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped:    ['completed', 'cancelled'],
  completed:  [],
  cancelled:  []
};
```

Both the details dialog and `updateOrderStatus()` read this table, so the UI and the business rule cannot drift apart.

### 2. The stock guard

The AI's `adjustStock()` checked the form, then mutated the product. I moved the guard into the state function and added the adjustment record:

```js
const before = product.stock;
const after = before + delta;

if (after < 0) {
  return { ok: false, message: 'Stock cannot go below 0. Only ' + before + ' available.' };
}

product.stock = after;
recordAdjustment(product, delta, why, before, after);
```

The same function is used by the Inventory view, so there is no alternate path that can go negative.

### 3. The single-restore cancellation guard

The stored status is the lock. There is no separate `restored` boolean that can get out of sync:

```js
if (order.status === 'cancelled') {
  return { ok: false, message: 'This order is already cancelled. Stock is only restored once.' };
}
if (!CANCELLABLE.includes(order.status)) {
  return { ok: false, message: 'Completed orders cannot be cancelled.' };
}

order.items.forEach(function (line) {
  const product = productById(line.productId);
  if (!product) return;
  const before = product.stock;
  product.stock = before + line.qty;
  recordAdjustment(product, line.qty, 'Order ' + order.orderNumber + ' cancelled', before, product.stock, now);
});

order.status = 'cancelled';
```

Cancelling twice always hits the first guard, including after a page refresh.

### 4. The hash router

The AI produced a small route table instead of a large `if/else` chain. I kept it because it keeps navigation and page titles together:

```js
const routes = {
  dashboard: function (view) { SF.views.dashboard.render(view); },
  products:  function (view) { SF.views.products.render(view); },
  inventory: function (view) { SF.views.inventory.render(view); },
  orders:    function (view) { SF.views.orders.render(view); },
  activity:  function (view) { SF.views.activity.render(view); }
};
```

The router also sets `aria-current="page"` on the active nav item.

---

## What I changed in the AI code

1. **Order numbering was wrong.** The seed stored `orderSeq = 1005`, and `createOrder()` used `'SF-' + orderSeq` before incrementing, so the first new order was also `SF-1005`. I changed it to increment first and return `SF-1006`. The Node suite now checks the next number.
2. **Dashboard stat cards did not render.** The generated string used commas instead of `+` between `statCard(...)` calls. Because of the comma operator the assignment stopped after the first card. I added the missing `+` operators and verified all four cards in headless Chrome.
3. **Mobile horizontal overflow.** The sidebar's minimum content width pushed the page to 440px at a 390px viewport. I added `min-width: 0` to the sidebar and nav and hid the brand name on small screens. The page now measures exactly 390px wide.
4. **Duplicate dashboard listeners.** The dashboard attached its click handler to `#view`, which persists across route renders, so handlers accumulated. I changed it to bind to the elements inside that render only.
5. **Form field access.** `form.name` returns the form's name property, not the input named `name`. All reads now use `form.querySelector('[name="…"]')`.
6. **Escaping.** All product, customer, order, reason and activity text is passed through `escapeHtml()` before being inserted with `innerHTML`, so a customer name such as `<img onerror=…>` is displayed as text.
7. **Money precision.** Prices are stored as integer cents and formatted with `Intl.NumberFormat`, avoiding `0.1 + 0.2` rounding errors in totals and dashboard revenue.
8. **Delete protection.** The AI initially offered only a warning for deleting a product used in an order. The implementation blocks it and explains why, because historical order details depend on the product record.

---

## How I tested the AI code

### Business rules — `node tests/state.test.js`

The committed suite runs without dependencies and currently reports **39 passing checks**:

- seed data loads 12 products and 5 orders
- duplicate SKU is rejected case-insensitively
- zero price and negative stock are rejected
- stock cannot be decreased below zero
- stock adjustments are recorded with before/after values
- insufficient-stock orders are rejected with no stock movement
- duplicate product lines are rejected
- a valid order gets the next sequential number and reduces stock
- Pending → Processing → Shipped → Completed works
- Completed → Pending is blocked
- Completed orders cannot be cancelled
- cancellation restores stock once; a second cancellation does nothing
- cancelled orders cannot change status
- products used in orders cannot be deleted
- revenue excludes cancelled orders
- top sellers exclude cancelled orders
- data survives a reload
- clearing storage reseeds the app

### UI — headless Chrome/Puppeteer

The UI script ran **42 checks** with zero console errors, including:

- add, edit and delete a product through the actual modal
- duplicate SKU shows an inline error and the dialog stays open
- protected delete shows an error toast
- stock increase, threshold change and low-stock filter
- over-decrement shows an error and leaves stock unchanged
- a two-line order shows a live `$199.97` total
- creating the order reduces both products' stock
- the full status flow, ending with a completed order with no status controls
- cancelling restores stock; a second cancel is blocked and does not restore again
- an order with 99 units of a 5-stock product is rejected inline
- refresh persistence and dark-mode persistence
- no horizontal overflow at 390px; tables become cards
- clearing LocalStorage reseeds 12 products and 5 orders

### Manual checks

- 390px, 768px, 1024px and 1440px widths
- light and dark themes
- keyboard Tab order, focus rings, Enter-to-submit on forms, Esc/backdrop close on dialogs
- duplicate SKU while editing
- refresh after a cancellation, then attempting to cancel again
- clearing storage with DevTools and reloading

---

## One wrong AI suggestion and how I fixed it

The clearest failure was in the first dashboard render. The AI generated:

```js
container.innerHTML =
  '<div class="stat-grid">' +
    statCard('Products', ...),
    statCard('Orders', ...),
    statCard('Revenue', ...),
    statCard('Low stock', ...)
  '</div>' +
  ...
```

That is valid JavaScript, but not a concatenation. The comma operator made the assignment stop after the first `statCard(...)`, so the page showed the page heading and one stat card, with no error in the console.

I found it by loading the page in headless Chrome and inspecting the rendered DOM. I added the missing `+` operators:

```js
'<div class="stat-grid">' +
  statCard('Products', ...) +
  statCard('Orders', ...) +
  statCard('Revenue', ...) +
  statCard('Low stock', ...) +
'</div>' +
```

Then I added assertions for the number of stat cards and the revenue value to the UI test so the regression cannot return silently.

A smaller version of the same lesson was the order-number off-by-one. The AI wrote `orderNumber = 'SF-' + orderSeq` and incremented after; the seed already contained `SF-1005`, so the first new order collided with an existing one. The Node test caught it, and the fix was to increment before building the string. Both changes were made to the source, not just the tests.

---

## Notes for the reviewer

- The seed data is intentional, so the dashboard and charts are populated on first load.
- Bonus features included: dark mode, low-stock nav badge, CSV product/order export and validated CSV product import.
- The live and repository links are placeholders at the top of `README.md` until the project is deployed.
