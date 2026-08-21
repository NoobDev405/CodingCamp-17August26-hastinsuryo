# Implementation Plan: Expense and Budget Visualizer

## Overview

Build a self-contained, client-side Expense and Budget Visualizer in three files (`index.html`, `css/styles.css`, `js/app.js`). The implementation progresses from file scaffolding through each internal module (Validator → StorageManager → UIController → ChartRenderer) to full integration and error handling. Chart.js 4.5.x is loaded from CDN; all state is persisted in `localStorage`.

---

## Tasks

- [x] 1. Scaffold project file structure
  - Create `index.html` at the project root with the document skeleton: `<head>` linking `css/styles.css` via `<link>`, the Chart.js 4.5.x CDN `<script>` tag, and a deferred `<script src="js/app.js">` tag
  - Add semantic HTML placeholders for: Balance_Display (`<div id="balance-display">`), Input_Form (`<form id="expense-form">`), Transaction_List (`<ul id="transaction-list">`), and Pie_Chart (`<canvas id="pie-chart">`)
  - Create `css/styles.css` with baseline reset and layout styles (flex/grid container, responsive viewport units, font stack)
  - Create `js/app.js` with an outer IIFE shell and a `DOMContentLoaded` event listener that boots the application
  - _Requirements: 7.1, 7.2, 7.3, 7.4_

- [x] 2. Implement the Validator module
  - [x] 2.1 Write the `Validator` object inside the IIFE with a single `validate(formData)` method
    - Trim `itemName`; reject if empty or length > 100
    - Parse and validate `amount` as a finite number in `[0.01, 999999.99]`
    - Validate `category` against the enum `["Food", "Transport", "Fun"]`
    - Return `{ valid: boolean, errors: { itemName?, amount?, category? } }`
    - _Requirements: 1.2, 1.3, 1.4_

  

- [x] 3. Implement the StorageManager module
  - [x] 3.1 Write the `StorageManager` object with `load()`, `add(transaction)`, `remove(id)`, and `getAll()` methods
    - `load()`: reads `"ebv_transactions"` from `localStorage`, JSON-parses, validates schema; on any error initializes to `[]`
    - Schema validation: top-level array; each element must have `id` (string), `itemName` (non-empty string), `amount` (finite positive number), `category` (enum), `timestamp` (finite integer)
    - `add(transaction)`: appends to in-memory array, serializes and writes synchronously, returns updated array; re-throws on `localStorage` write error
    - `remove(id)`: filters out matching entry, serializes and writes synchronously, returns updated array; re-throws on write error
    - `getAll()`: returns current in-memory array reference
    - _Requirements: 5.1, 5.2, 5.3, 5.5, 5.6_

  

- [ ] 4. Checkpoint — Verify Validator and StorageManager
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement the UIController module
  - [x] 5.1 Write the `UIController` object with `render(transactions)`, `showFormErrors(errors)`, `clearFormErrors()`, and `resetForm()` methods
    - `render()`: rebuilds `Transaction_List` `innerHTML` from scratch with transactions sorted by `timestamp` descending; each row shows `itemName` (truncated to 50 chars), `amount` (via `Intl.NumberFormat` to 2 decimal places with currency symbol), category label, and a delete button with `data-id` attribute
    - `render()`: computes `Balance_Display` via `Array.reduce` over all amounts; updates balance element; calls `ChartRenderer.update(categoryTotals)`
    - `render()`: shows empty-state message when list is empty; shows `"$0.00"` balance
    - Single delegated `click` listener on the list container handles all delete button clicks using `event.target.closest('[data-id]')`
    - `showFormErrors(errors)`: renders `<span role="alert" class="error-msg">` beneath each offending field
    - `clearFormErrors()`: removes all existing error spans
    - `resetForm()`: clears Item_Name and Amount fields, resets Category to `"Food"`
    - _Requirements: 2.1, 2.2, 2.3, 2.6, 3.1, 3.4, 3.5_

  

- [x] 6. Implement the ChartRenderer module
  - [x] 6.1 Write the `ChartRenderer` object with `init(canvasId)` and `update(categoryTotals)` methods
    - `init()`: guard with `typeof Chart === 'undefined'`; if missing, insert a `<div role="alert" class="error-banner">` and return without throwing; otherwise create a `Chart` instance on the canvas with `type: 'pie'`, empty data, and the configuration from the design (responsive, legend at bottom, tooltip showing percentage to 1 decimal place)
    - Fixed color mapping: Food → `#FF6384`, Transport → `#36A2EB`, Fun → `#FFCE56`
    - `update(categoryTotals)`: mutates `chart.data.labels` and `chart.data.datasets[0].data` with only categories that have a value > 0; calls `chart.update()` to preserve animation
    - When `categoryTotals` is empty or all values are zero, set data to a single `["No data"]` / `[1]` neutral slice
    - _Requirements: 4.1, 4.4, 4.5, 4.6, 4.7_

  

- [ ] 7. Checkpoint — Verify UIController and ChartRenderer
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Wire all modules together and implement the application boot sequence
  - [x] 8.1 Implement the `DOMContentLoaded` boot sequence inside the IIFE
    - Call `ChartRenderer.init('pie-chart')`
    - Call `StorageManager.load()` to hydrate the in-memory list
    - Call `UIController.render(StorageManager.getAll())` to paint the initial state
    - Attach the `submit` event listener on `#expense-form`:
      - Call `UIController.clearFormErrors()`
      - Read `formData` from form fields
      - Call `Validator.validate(formData)`
      - On invalid: call `UIController.showFormErrors(errors)` and return
      - On valid: build a `Transaction` object with `crypto.randomUUID()`, trimmed `itemName`, parsed `amount`, `category`, and `Date.now()` timestamp
      - Call `StorageManager.add(transaction)`, then `UIController.render(StorageManager.getAll())`, then `UIController.resetForm()`
    - Attach delegated `click` listener on `#transaction-list` (or delegate through `UIController`) that calls `StorageManager.remove(id)` then `UIController.render(StorageManager.getAll())`
    - _Requirements: 1.2, 1.5, 2.4, 3.2, 3.3, 4.2, 4.3, 5.1, 5.2, 5.3, 5.4_

  - [x] 8.2 Implement CSS layout and visual styling
    - Style the Balance_Display prominently at the top of the page
    - Style the Input_Form with labeled fields, inline error message slots (`<span class="error-msg">`), and a submit button
    - Style the Transaction_List as a scrollable container with rows showing item name, amount, category, and delete button
    - Style the Pie_Chart canvas container with appropriate sizing (responsive width, fixed aspect ratio)
    - Style the error banner (`<div role="alert" class="error-banner">`) as dismissible with a close button; add 5-second auto-dismiss via CSS animation or JS timeout
    - Ensure no two adjacent pie slice colors violate the 3:1 contrast requirement (color values already chosen in design)
    - _Requirements: 2.2, 2.3, 4.4, 6.4_

- [x] 9. Implement error handling and edge-case resilience
  - [x] 9.1 Add `localStorage` quota-exceeded error handling in the boot sequence
    - In the `submit` handler: wrap `StorageManager.add()` in try/catch; on error display a dismissible banner via `UIController` and do NOT call `render()` (in-memory list stays consistent)
    - In the delete handler: wrap `StorageManager.remove()` in try/catch; on error display an inline error on the affected transaction row and preserve the list unchanged
    - _Requirements: 2.5, 3.6_

  - [x] 9.2 Add balance recalculation guard in UIController.render()
    - After `Array.reduce`, check for `isNaN(total)` or `!isFinite(total)`; if true, retain the previous displayed balance value and show an error banner
    - _Requirements: 3.6_

  - [x] 9.3 Add file-not-found graceful messaging
    - In `index.html`, add a `<noscript>` block instructing the user to enable JavaScript
    - Confirm that missing `css/styles.css` or `js/app.js` will be logged as a browser console error (no additional code needed; document this is browser-native behavior per requirement 7.5)
    - _Requirements: 7.5_

- [ ] 10. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP build
- Property-based tests use **fast-check**; each test runs a minimum of 100 iterations
- Unit tests run in a JSDOM environment (Jest or Vitest) — no real browser required for unit/property tests
- Integration smoke tests (open from `file://`, multi-browser) are intentionally excluded from this task list as they cannot be fully automated by a coding agent
- Each task references specific requirements for full traceability
- Checkpoints at tasks 4 and 10 ensure incremental validation before integration

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "3.2", "3.3", "3.4", "3.5"] },
    { "id": 3, "tasks": ["5.1", "6.1"] },
    { "id": 4, "tasks": ["5.2", "5.3", "5.4", "6.2", "6.3"] },
    { "id": 5, "tasks": ["8.1", "8.2"] },
    { "id": 6, "tasks": ["9.1", "9.2", "9.3"] }
  ]
}
```
