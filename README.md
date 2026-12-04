# StockFlow

StockFlow is a browser-based inventory and order management app built for the 48-hour SpireTech assessment. It is written in plain HTML, CSS and JavaScript with no frameworks, no build step and no backend. All data is stored in `localStorage`, so the demo works offline and survives a refresh.

**Live demo:** https://serene-toffee-1f8cfb.netlify.app/  
**Repository:** https://github.com/kaziashik/SpireTech_assessment_task

---

## Screenshots

### Dashboard
![StockFlow dashboard](screenshots/dashboard.png)

### Products
![StockFlow products](screenshots/products.png)

### Inventory
![StockFlow inventory](screenshots/inventory.png)

### Orders
![StockFlow orders](screenshots/orders.png)

### Activity log
![StockFlow activity log](screenshots/activity.png)

### Dark mode and mobile
![StockFlow dark dashboard](screenshots/dashboard-dark.png)

<img src="screenshots/mobile-dashboard.png" alt="StockFlow mobile dashboard" width="320">

---

## Features

- **Dashboard** – product and order counts, revenue excluding cancelled orders, low-stock list, five most recent orders and top-selling products by units sold.
- **Products** – add, edit and delete products with validation, duplicate-SKU checks, search by name/SKU, category filter, combined price/stock sorting, CSV export and validated CSV import.
- **Inventory** – stock in/out with a required reason, status badges, editable low-stock thresholds, all/low/out filters and a complete adjustment history with before → after values.
- **Orders** – multi-line orders with live totals, stock reservation, sequential order numbers, order search/status filters, a details view, a status timeline and CSV export for reports.
- **Order lifecycle** – `Pending → Processing → Shipped → Completed`, with cancellation allowed until completion. Completed and cancelled orders are terminal.
- **Activity log** – one audit trail for product changes, stock adjustments, order creation, status changes and cancellations.
- **UX** – loading skeleton, empty states, success/error toasts, confirmation dialogs for destructive actions, keyboard-friendly native dialogs and focus styles.
- **Responsive** – desktop sidebar layout, tablet layout and mobile layout where tables become labelled cards.
- **Themes** – light and dark themes, following the system preference until the user chooses a theme. The choice is remembered.
- **CSV reports** – export the current product or order list (respects filters), download a product import template, and import products with per-row validation.

Seed data is created on first load: 12 products, 5 orders, stock adjustments and activity entries. Clearing `localStorage` restores the seed data.

---

## Business rules

| Rule | Implementation |
|---|---|
| SKU must be unique | Case-insensitive check in `validateProduct()`, also when editing and excluding the current product |
| Price must be greater than 0 | Price is stored in cents; validation rejects zero, negative and non-numeric values |
| Stock and threshold cannot be negative | Whole-number checks in product validation and stock adjustment |
| Stock can never go below zero | Enforced in `adjustStock()`, not only in the form |
| Product edits do not change stock | `updateProduct()` keeps the current on-hand quantity; add/remove stock only through Inventory |
| Order cannot exceed available stock | The whole order is rejected before any stock changes; quantities are checked per product |
| Creating an order reserves stock | Each line decrements stock and writes an adjustment record with reason `Order … created` |
| Orders start as Pending | A unique sequential number (`SF-1001`, `SF-1002`, …) and an initial status-history entry are created |
| Status changes follow a fixed flow | `pending → processing → shipped → completed`; cancellation is allowed from pending, processing and shipped |
| Completed orders are final | `completed` and `cancelled` have no outgoing transitions, so Completed → Pending is impossible |
| Cancelling restores stock exactly once | `cancelOrder()` returns early if status is already `cancelled` or not cancellable; the status is the lock |
| Cancelled orders cannot change status | Terminal status and no status controls are rendered for cancelled orders |
| Revenue excludes cancelled orders | Calculated in `dashboardStats()` |
| Top sellers exclude cancelled orders | Aggregated from non-cancelled order lines |
| Products used in orders cannot be deleted | `deleteProduct()` checks all order history; the product stays intact for order details |
| Every important action is logged | `logActivity()` is called by product, inventory, order, status and cancel mutations |

### Order status flow

```
pending ──► processing ──► shipped ──► completed
   │            │            │
   └────────────┴────────────┴──────► cancelled
```

`completed` and `cancelled` are terminal.

---

## Data model

All records live in `localStorage` under the following keys:

| Key | Contents |
|---|---|
| `sf_products` | Product array |
| `sf_orders` | Order array with item snapshots and status history |
| `sf_adjustments` | Stock adjustment history |
| `sf_activity` | Activity log |
| `sf_order_seq` | Last used order number (next order is +1) |
| `sf_schema_version` | Storage schema version |
| `sf_theme` | `light` or `dark` when chosen by the user |

### Product

```js
{
  id, name, sku, category,
  priceCents,          // integer cents, avoids floating-point money bugs
  stock, threshold,
  createdAt, updatedAt
}
```

### Order

```js
{
  id, orderNumber, customerName, contact,
  items: [{
    productId, name, sku, qty,
    unitPriceCents, lineTotalCents
  }],
  totalCents,
  status,              // pending | processing | shipped | completed | cancelled
  statusHistory: [{ status, at }],
  createdAt, updatedAt
}
```

Order lines snapshot the product name, SKU and unit price at the time of purchase, so later product edits do not rewrite history.

### Stock adjustment

```js
{
  id, productId, productName,
  change,              // positive = received, negative = removed
  reason, before, after,
  createdAt
}
```

### Activity

```js
{ id, type, description, at }
// type: product | inventory | order | status | cancel
```

---

## Tech stack

- HTML5 with semantic landmarks and native `<dialog>` modals
- CSS custom properties, Grid and Flexbox, light/dark themes, responsive breakpoints
- Vanilla JavaScript (ES2017-level, no framework, no bundler)
- `Intl.NumberFormat` and `Intl.DateTimeFormat` for money and dates
- `localStorage` with defensive `try/catch` storage helpers

Scripts are classic files loaded in dependency order, so `index.html` also runs directly from the filesystem. No server is required.

---

## Getting started

### Option 1 — open the file

Open `index.html` in a modern browser. Chrome, Edge and Firefox support `localStorage` for local files. If your browser restricts storage on `file://`, use Option 2.

### Option 2 — serve locally

```bash
# from the project root
python -m http.server 8080
# then open http://localhost:8080
```

Or use the VS Code Live Server extension.

### Reset the demo data

Open DevTools → Application → Local Storage and delete the `sf_*` keys, or run:

```js
localStorage.clear();
location.reload();
```

The app will seed a fresh data set.

---

## Project structure

```
.
├── index.html                 App shell and navigation
├── css/
│   └── style.css              Themes, layout, components, responsive rules
├── js/
│   ├── utils.js               Formatting, escaping, IDs, parsing
│   ├── storage.js             Typed localStorage wrapper and keys
│   ├── ui.js                  Toasts, native dialogs, badges, empty states
│   ├── state.js               Business rules, seed data, derived stats
│   ├── router.js              Hash router and active navigation
│   ├── app.js                 Bootstrap, theme, low-stock badge
│   └── views/
│       ├── dashboard.js
│       ├── products.js
│       ├── inventory.js
│       ├── orders.js
│       └── activity.js
├── tests/
│   └── state.test.js          Business-rule tests (Node, no dependencies)
└── screenshots/               README screenshots
```

Views never write to `localStorage`. Every mutation goes through `js/state.js`, which keeps the stock and order rules in one testable place.

---

## Testing

### Automated business-rule tests

The state layer can be tested in Node without a browser or dependencies:

```bash
node tests/state.test.js
```

The suite covers duplicate SKUs, price/stock validation, product-edit stock lock, adjustment guards, order creation, insufficient stock, status transitions, completed-order lock, single-restore cancellation (including shipped), missing-product cancel warnings, delete protection, revenue/top-seller rules, CSV import/export, persistence, empty-storage reseeding and corrupt-order tolerance. It currently reports **62 passing checks**.

### Automated UI test

The UI was exercised with a Puppeteer/Chrome script covering **42 checks**, including:

- add, edit and delete product through the forms
- duplicate SKU rejection in the UI
- stock increase, over-decrement rejection, threshold editing and low-stock filter
- multi-line order creation with a live $199.97 total
- full status flow and terminal completed order
- cancel restores stock once; a second cancel is blocked
- insufficient-stock order rejected with an inline message
- refresh persistence, dark-mode persistence, mobile card layout
- cleared storage reseeds the app
- zero browser console errors

The UI test is intentionally not committed because it needs a local Chrome install and `puppeteer-core`; the reproducible business-rule test is included.

### Manual checklist

| Test | Expected |
|---|---|
| Add product with an existing SKU | Rejected with an inline error |
| Remove more stock than available | Rejected; stock unchanged |
| Order more than available | Whole order rejected; no stock moved |
| Create a valid order | Stock reduced per line; total correct |
| Cancel an order | Stock restored once |
| Cancel again / refresh and cancel | Blocked; no second restore |
| Completed → Pending | Not offered; blocked in the state layer |
| Refresh the page | Data persists |
| Clear LocalStorage | App opens and reseeds |
| Delete product used in an order | Blocked with a clear explanation |
| Mobile at 375–390 px | No page overflow; tables become cards |
| 768 px tablet and 1200 px+ desktop | Layout remains usable |

---

## Deployment

The app is a static site, so any static host works. For GitHub Pages:

1. Push the repository to GitHub.
2. Go to **Settings → Pages**.
3. Choose **Deploy from a branch**, select `main` and folder `/ (root)`.
4. Open the published URL in a private window and run the main flow.
5. Add the live URL and repository URL at the top of this README.

Hash routing (`#/products`, `#/orders`, …) means no server rewrite rules are needed.

---

## AI usage

See [AI_USAGE.md](AI_USAGE.md) for the prompt log, examples of generated code, the changes made to it, the bugs caught during testing and the prompts used to plan and review the app.

---

## Known limitations

- Data is stored per browser and per origin; there is no sync or multi-user support.
- There is no authentication or backend API.
- Lists are not paginated; the dataset is intentionally small for a demo.
- Optional CSV product import creates new products only; it does not update existing SKUs. Invalid rows are skipped with a per-row error report.
- Deleting a product is blocked if any order references it, including cancelled orders, to preserve order history.
