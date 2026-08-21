# Design Document: Expense and Budget Visualizer

## Overview

The Expense and Budget Visualizer is a self-contained, client-side web application. It records personal expense transactions, computes a running balance, and renders a live pie chart of spending by category. The entire application lives in three files — one HTML, one CSS, one JS — with Chart.js loaded from a CDN. All state is persisted to `localStorage` so data survives page reloads with no backend.

### Key Design Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Vanilla JS (ES2020) | Requirement constraint; keeps bundle zero |
| Chart library | Chart.js 4.5.x via CDN | Pie chart support, no local install needed |
| Persistence | `localStorage` JSON | Requirement constraint; works on `file://` |
| Module pattern | IIFE / revealing module | Avoids global pollution without a bundler |
| ID generation | `crypto.randomUUID()` | Available in all modern browsers, collision-free |
| Currency format | `Intl.NumberFormat` | Locale-aware, no manual string manipulation |

---

## Architecture

The application follows a layered architecture with a unidirectional data flow. There is no reactive framework; the `UI_Controller` is the single re-render trigger and always reads from the in-memory Transaction list maintained by `Storage_Manager`.

```mermaid
flowchart TD
    User -->|fills form| InputForm
    InputForm -->|submit event| Validator
    Validator -->|valid data| StorageManager
    Validator -->|invalid| InputForm
    StorageManager -->|updated list| UIController
    UIController -->|render list| TransactionList
    UIController -->|render total| BalanceDisplay
    UIController -->|update data| ChartRenderer
    ChartRenderer -->|draw/update| PieChart
    StorageManager <-->|read/write JSON| LocalStorage
    User -->|delete click| StorageManager
```

### Data Flow Summary

1. **Page load** → `StorageManager.load()` reads `localStorage` → hydrates in-memory list → `UIController.render()` paints all three UI regions.
2. **Add transaction** → `Validator` checks fields → `StorageManager.add()` persists → `UIController.render()` updates all regions atomically.
3. **Delete transaction** → `StorageManager.remove(id)` persists → `UIController.render()` updates all regions atomically.

All rendering is driven by a single `UIController.render()` call, which always works from the authoritative in-memory list — no partial updates that could desync UI state.

---

## Components and Interfaces

The entire application is scoped inside a single IIFE in `js/app.js`, exposing nothing to the global scope beyond what `Chart.js` registers itself as. Internally, four module-objects handle distinct concerns.

### Validator

Responsible for synchronous input validation before any write occurs.

```
Validator.validate(formData) → { valid: boolean, errors: { itemName?, amount?, category? } }
```

- `formData.itemName`: must be a non-empty string of ≤ 100 characters after trimming.
- `formData.amount`: must be a finite number in `[0.01, 999999.99]`.
- `formData.category`: must be one of `"Food"`, `"Transport"`, `"Fun"`.
- Returns a structured error map; the caller renders error messages from this map.

### StorageManager

Responsible for all `localStorage` reads and writes, and for maintaining the single in-memory `transactions` array.

```
StorageManager.load()                    → Transaction[]   // called once on DOMContentLoaded
StorageManager.add(transaction)          → Transaction[]   // returns updated list
StorageManager.remove(id)               → Transaction[]   // returns updated list or throws
StorageManager.getAll()                 → Transaction[]   // returns current in-memory list
```

- The `localStorage` key is `"ebv_transactions"` (constant, easy to change).
- `load()` catches JSON parse errors and schema validation failures; on any error it discards the stored value and returns `[]`.
- `add()` and `remove()` perform the write synchronously before returning; any `localStorage` write error is re-thrown to the caller.

### UIController

Responsible for all DOM mutations: Transaction_List, Balance_Display, and triggering Chart_Renderer.

```
UIController.render(transactions)        → void
UIController.showFormErrors(errors)      → void
UIController.clearFormErrors()           → void
UIController.resetForm()                 → void
```

- `render()` always rebuilds the Transaction_List from scratch (replaces `innerHTML`). For ≤ 10,000 transactions this is fast enough to stay under the 100 ms feedback requirement.
- Each Transaction row receives a `data-id` attribute on its delete button; a single delegated `click` listener on the list container handles all deletions.
- `render()` calculates the balance total internally using `Array.reduce` and passes category totals to `ChartRenderer.update()`.

### ChartRenderer

Responsible for the Chart.js lifecycle: initialization and incremental data updates.

```
ChartRenderer.init(canvasId)             → void   // called once after DOM is ready
ChartRenderer.update(categoryTotals)     → void   // called by UIController.render()
```

- `init()` creates the `Chart` instance in a placeholder/empty state.
- `update()` mutates `chart.data.datasets[0].data` and `chart.data.labels` and calls `chart.update()`. This avoids destroying and recreating the chart instance on each render, which preserves Chart.js animation.
- When `categoryTotals` is empty (no transactions or all amounts sum to zero), `update()` sets the chart to a single neutral "No data" slice.

---

## Data Models

### Transaction

```javascript
/**
 * @typedef {Object} Transaction
 * @property {string}  id        - UUID generated by crypto.randomUUID()
 * @property {string}  itemName  - Trimmed text label, 1–100 chars
 * @property {number}  amount    - Positive float, 0.01–999999.99
 * @property {string}  category  - "Food" | "Transport" | "Fun"
 * @property {number}  timestamp - Unix ms from Date.now(), used for sort order
 */
```

### Storage Schema

The value stored at key `"ebv_transactions"` is a JSON-serialized array of `Transaction` objects:

```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "itemName": "Lunch",
    "amount": 12.50,
    "category": "Food",
    "timestamp": 1700000000000
  }
]
```

Schema validation on load checks:
- Top-level value is an `Array`.
- Each element has `id` (string), `itemName` (string, non-empty), `amount` (finite positive number), `category` (one of the three enum values), `timestamp` (finite integer).
- Any element failing validation causes the entire stored value to be discarded (fail-safe default to empty list).

### CategoryTotals (internal transfer object)

```javascript
/**
 * @typedef {Object} CategoryTotals
 * @property {number} Food
 * @property {number} Transport
 * @property {number} Fun
 */
```

Computed by `UIController.render()` via a single `reduce` pass; passed to `ChartRenderer.update()`.

### Chart.js Configuration Snapshot

```javascript
{
  type: 'pie',
  data: {
    labels: [],          // populated dynamically
    datasets: [{
      data: [],          // populated dynamically
      backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56'],
      borderWidth: 2
    }]
  },
  options: {
    responsive: true,
    plugins: {
      legend: { display: true, position: 'bottom' },
      tooltip: {
        callbacks: {
          label: ctx => `${ctx.label}: ${ctx.parsed.toFixed(1)}%`
        }
      }
    }
  }
}
```

Category-to-color mapping is fixed: Food → `#FF6384` (red-pink), Transport → `#36A2EB` (blue), Fun → `#FFCE56` (yellow). Contrast ratio between any two of these three colors exceeds 3:1 against adjacent slices as required.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction Serialization Round-Trip

*For any* list of 0 to 10,000 valid Transaction objects, serializing the list to a JSON string and then deserializing it SHALL produce a list where each Transaction has identical `id`, `itemName`, `amount`, `category`, and `timestamp` field values to the corresponding Transaction in the original list.

**Validates: Requirements 5.7**

---

### Property 2: Validator Rejects All Whitespace-Only Item Names

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), the Validator SHALL return `valid: false` with an error for `itemName`, and the Transaction list SHALL remain unchanged.

**Validates: Requirements 1.3**

---

### Property 3: Validator Rejects Out-of-Range Amounts

*For any* numeric value outside the range `[0.01, 999999.99]` — including zero, negative numbers, and values above 999,999.99 — the Validator SHALL return `valid: false` with an error for `amount`, and the Transaction list SHALL remain unchanged.

**Validates: Requirements 1.4**

---

### Property 4: Add Transaction Grows List by One

*For any* valid Transaction list and any valid Transaction input, adding that Transaction SHALL increase the length of the Transaction list by exactly one, and the new Transaction SHALL be retrievable by its `id`.

**Validates: Requirements 1.2, 5.1**

---

### Property 5: Delete Transaction Removes Exactly One Entry

*For any* Transaction list containing at least one Transaction, deleting a Transaction by its `id` SHALL decrease the list length by exactly one, and no Transaction with that `id` SHALL remain in the list.

**Validates: Requirements 2.4, 5.2**

---

### Property 6: Balance Equals Sum of All Amounts

*For any* Transaction list, the computed Balance_Display value SHALL equal the arithmetic sum of all Transaction `amount` fields, formatted to two decimal places.

**Validates: Requirements 3.1, 3.2, 3.3**

---

### Property 7: Pie Chart Percentages Sum to 100

*For any* non-empty Transaction list, the sum of all category percentages displayed in the Pie_Chart SHALL equal 100% (within floating-point rounding to one decimal place, i.e., |sum − 100| ≤ 0.15).

**Validates: Requirements 4.1, 4.5**

---

### Property 8: Transaction List Renders in Reverse-Chronological Order

*For any* Transaction list, the rendered Transaction_List SHALL display Transactions in descending `timestamp` order (most recent first).

**Validates: Requirements 2.1**

---

## Error Handling

| Scenario | Component | Behavior |
|---|---|---|
| Empty/whitespace `itemName` on submit | Validator | Blocks submit; inline error under field |
| Amount out of range or non-numeric | Validator | Blocks submit; inline error under field |
| One or more form fields empty | Validator | Blocks submit; inline error per missing field |
| `localStorage.setItem` throws (quota exceeded) | StorageManager | Re-throws; UIController catches and displays banner error; in-memory list NOT updated so UI stays consistent |
| `localStorage` value fails JSON parse on load | StorageManager | Discards stored value; initializes to `[]`; application renders default empty state |
| `localStorage` value passes JSON parse but fails schema validation | StorageManager | Discards stored value; initializes to `[]`; application renders default empty state |
| `localStorage` empty / key missing on load | StorageManager | Initializes to `[]`; application renders default empty state |
| `localStorage.removeItem` / `setItem` fails during delete | StorageManager | Re-throws; UIController catches and displays inline error on the transaction row; transaction preserved in list |
| Chart.js not loaded (CDN blocked on `file://`) | ChartRenderer | `init()` detects `typeof Chart === 'undefined'`; displays static error banner; rest of application functions normally |
| Balance recalculation produces `NaN` or `Infinity` | UIController | Retains previous Balance_Display value; displays error banner |

### Error Message Strategy

- **Inline field errors**: rendered as `<span role="alert" class="error-msg">` immediately below the offending field; cleared on the next successful submission.
- **Banner errors**: rendered as a dismissible `<div role="alert" class="error-banner">` at the top of the app; auto-dismissed after 5 seconds or on user dismiss.
- No `alert()` or `confirm()` dialogs — all feedback is in-page.

---

## Testing Strategy

### Unit Tests (example-based)

Unit tests target pure functions and edge cases. They do not require a browser; they run in a JSDOM environment (Jest or Vitest).

Specific scenarios to cover:

- `Validator.validate()` with every combination of missing fields
- `Validator.validate()` with boundary amounts: `0`, `0.01`, `999999.99`, `1000000`
- `Validator.validate()` with non-numeric amount strings: `"abc"`, `""`, `" "`
- `StorageManager.load()` with `null`, `undefined`, invalid JSON, valid JSON with corrupt schema
- `StorageManager.load()` with a valid 0-item array and a valid 1-item array
- `UIController` balance calculation with empty list (expect `"$0.00"`)
- `ChartRenderer.update()` with empty `categoryTotals` (expect placeholder state)
- Transaction display: `itemName` truncated at 50 chars; `amount` formatted to 2 decimal places

### Property-Based Tests

Property-based tests use **fast-check** (a mature JavaScript PBT library). Each test runs a minimum of **100 iterations** with randomly generated inputs.

Each test is tagged with a comment in the format:
`// Feature: expense-budget-visualizer, Property N: <property text>`

| Property | Generator Strategy |
|---|---|
| P1 — Serialization round-trip | `fc.array(arbitraryTransaction, { maxLength: 10000 })` |
| P2 — Whitespace item name rejection | `fc.string({ minLength: 1 }).map(s => s.replace(/\S/g, ' '))` |
| P3 — Out-of-range amount rejection | `fc.oneof(fc.float({ max: 0 }), fc.float({ min: 1000000 }), fc.constant(0))` |
| P4 — Add grows list by one | `fc.array(arbitraryTransaction)` + `arbitraryValidInput` |
| P5 — Delete removes exactly one | `fc.array(arbitraryTransaction, { minLength: 1 })` |
| P6 — Balance equals sum | `fc.array(arbitraryTransaction)` → sum via `reduce` |
| P7 — Chart percentages sum to 100 | `fc.array(arbitraryTransaction, { minLength: 1 })` |
| P8 — Reverse-chronological order | `fc.array(arbitraryTransaction, { minLength: 2 })` with shuffled timestamps |

### Integration / Smoke Tests

These are run manually or with Playwright against the actual `index.html` opened from `file://` and from `http://localhost`:

- Open page cold with no `localStorage` data → expect empty state, "$0.00" balance, "No data" chart.
- Add one transaction of each category → expect list length 3, balance = sum, chart shows 3 slices.
- Reload page → expect all 3 transactions still present (persistence check).
- Delete a transaction → expect list length 2, balance updated, chart updated, no page reload.
- Open via `file://` URL → all features functional (or graceful error if CDN blocked).
- Open in Chrome, Firefox, Edge, Safari latest stable → all features functional.
