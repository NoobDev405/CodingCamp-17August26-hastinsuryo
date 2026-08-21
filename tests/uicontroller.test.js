/**
 * Tests for the UIController module — task 5.1
 *
 * UIController lives inside the IIFE in app.js. Following the same pattern
 * as storageManager.test.js, the implementation is extracted as a standalone
 * factory function so tests are fully self-contained and run without a browser.
 *
 * Test runner : Vitest  (npm test)
 * PBT library : fast-check  (min 100 iterations each)
 * Environment : jsdom  (configured in vitest.config.js)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';

// ─────────────────────────────────────────────────────────────────────────────
// Constants (mirror app.js)
// ─────────────────────────────────────────────────────────────────────────────

const VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];

const CATEGORY_COLORS = {
  Food: '#FF6384',
  Transport: '#36A2EB',
  Fun: '#FFCE56',
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** HTML entity escape — mirrors app.js escapeHtml */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Creates a valid Transaction with optional overrides */
function makeTransaction(overrides = {}) {
  return {
    id: 'txn-' + Math.random().toString(36).slice(2),
    itemName: 'Lunch',
    amount: 12.5,
    category: 'Food',
    timestamp: Date.now(),
    ...overrides,
  };
}

/** fast-check arbitrary for a valid Transaction */
const arbitraryTransaction = fc.record({
  id: fc.uuid(),
  itemName: fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
  amount: fc.double({ min: 0.01, max: 999999.99, noNaN: true, noDefaultInfinity: true }),
  category: fc.constantFrom(...VALID_CATEGORIES),
  timestamp: fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }),
});

// ─────────────────────────────────────────────────────────────────────────────
// Canonical UIController implementation (mirrors app.js exactly)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a UIController bound to the current jsdom document.
 * Also accepts an optional ChartRenderer stub so tests can assert on
 * update() calls without needing a real Chart.js instance.
 * Optionally accepts a bannerSpy function called instead of the real banner
 * so tests can assert on showBanner() calls without needing a banner element.
 */
function makeUIController(chartRendererStub = null, bannerSpy = null) {
  const _chartRenderer = chartRendererStub || { update: () => {} };

  return {
    _balanceEl: null,
    _listEl: null,
    _formEl: null,
    _bannerEl: null,
    _bannerMsgEl: null,
    _bannerTimer: null,

    init() {
      this._balanceEl  = document.getElementById('balance-display');
      this._listEl     = document.getElementById('transaction-list');
      this._formEl     = document.getElementById('expense-form');
      this._bannerEl   = document.getElementById('error-banner');
      this._bannerMsgEl = document.getElementById('error-banner-message');
    },

    render(transactions) {
      if (!this._listEl || !this._balanceEl) return;

      // Sort descending by timestamp (requirement 2.1)
      const sorted = [...transactions].sort((a, b) => b.timestamp - a.timestamp);

      // Rebuild transaction list
      if (sorted.length === 0) {
        this._listEl.innerHTML =
          '<li class="empty-state">No expenses recorded yet.</li>';
      } else {
        this._listEl.innerHTML = sorted
          .map((t) => {
            const name =
              t.itemName.length > 50
                ? t.itemName.slice(0, 50) + '\u2026'
                : t.itemName;
            const amount = new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency: 'USD',
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }).format(t.amount);
            const catClass = `category-${t.category.toLowerCase()}`;
            return (
              `<li class="transaction-item">` +
              `<span class="transaction-name" title="${escapeHtml(t.itemName)}">${escapeHtml(name)}</span>` +
              `<span class="transaction-amount">${amount}</span>` +
              `<span class="transaction-category ${catClass}">${escapeHtml(t.category)}</span>` +
              `<button type="button" class="btn-delete" data-id="${escapeHtml(t.id)}" aria-label="Delete ${escapeHtml(name)}">Delete</button>` +
              `</li>`
            );
          })
          .join('');
      }

      // Update balance display (requirement 3.1)
      const total = transactions.reduce((sum, t) => sum + t.amount, 0);

      // Guard: if reduce produces NaN or Infinity, retain previous balance and
      // show an error banner — requirement 3.6
      if (isNaN(total) || !isFinite(total)) {
        this.showBanner('Total balance could not be updated due to an invalid amount.');
        // Previous balance value is already in the DOM; do not overwrite it.
      } else {
        this._balanceEl.textContent = new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(total);
      }

      // Compute category totals and update chart
      const categoryTotals = { Food: 0, Transport: 0, Fun: 0 };
      for (const t of transactions) {
        if (categoryTotals[t.category] !== undefined) {
          categoryTotals[t.category] += t.amount;
        }
      }
      _chartRenderer.update(categoryTotals);
    },

    showBanner(message) {
      // Allow tests to intercept the banner call via a spy
      if (bannerSpy) {
        bannerSpy(message);
        return;
      }
      if (!this._bannerEl || !this._bannerMsgEl) return;
      this._bannerMsgEl.textContent = message;
      this._bannerEl.hidden = false;
      clearTimeout(this._bannerTimer);
      this._bannerTimer = setTimeout(() => {
        if (this._bannerEl) this._bannerEl.hidden = true;
      }, 5000);
    },

    showFormErrors(errors) {
      if (errors.itemName) this._setFieldError('error-item-name', 'item-name', errors.itemName);
      if (errors.amount)   this._setFieldError('error-amount',    'amount',    errors.amount);
      if (errors.category) this._setFieldError('error-category',  'category',  errors.category);
    },

    clearFormErrors() {
      ['error-item-name', 'error-amount', 'error-category'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = '';
        const input = document.getElementById(id.replace('error-', ''));
        if (input) input.classList.remove('is-invalid');
      });
    },

    resetForm() {
      const nameEl     = document.getElementById('item-name');
      const amountEl   = document.getElementById('amount');
      const categoryEl = document.getElementById('category');
      if (nameEl)     nameEl.value     = '';
      if (amountEl)   amountEl.value   = '';
      if (categoryEl) categoryEl.value = 'Food';
    },

    _setFieldError(spanId, inputId, message) {
      const span = document.getElementById(spanId);
      if (span) span.textContent = message;
      const input = document.getElementById(inputId);
      if (input) input.classList.add('is-invalid');
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// DOM fixture — recreated before each test
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Injects a minimal HTML fixture into the jsdom document body.
 * Mirrors the relevant portions of index.html.
 */
function buildDom() {
  document.body.innerHTML = `
    <div id="balance-display">$0.00</div>

    <form id="expense-form" novalidate>
      <div class="form-group">
        <input type="text"   id="item-name"  name="itemName" />
        <span class="error-msg" id="error-item-name" role="alert"></span>
      </div>
      <div class="form-group">
        <input type="number" id="amount"     name="amount" />
        <span class="error-msg" id="error-amount" role="alert"></span>
      </div>
      <div class="form-group">
        <select id="category" name="category">
          <option value="Food">Food</option>
          <option value="Transport">Transport</option>
          <option value="Fun">Fun</option>
        </select>
        <span class="error-msg" id="error-category" role="alert"></span>
      </div>
    </form>

    <ul id="transaction-list"></ul>

    <div id="error-banner" role="alert" aria-live="assertive" hidden>
      <span id="error-banner-message" class="error-banner-message"></span>
      <button type="button" class="error-banner-close" aria-label="Dismiss error">&times;</button>
    </div>
  `;
}

let ui;
beforeEach(() => {
  buildDom();
  ui = makeUIController();
  ui.init();
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — render(): empty state
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.render() — empty list', () => {
  it('shows "$0.00" balance when transaction list is empty', () => {
    ui.render([]);
    expect(document.getElementById('balance-display').textContent).toBe('$0.00');
  });

  it('renders the empty-state message when list is empty', () => {
    ui.render([]);
    const list = document.getElementById('transaction-list');
    expect(list.innerHTML).toContain('No expenses recorded yet');
  });

  it('shows no transaction-item elements when list is empty', () => {
    ui.render([]);
    const items = document.querySelectorAll('.transaction-item');
    expect(items.length).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — render(): itemName truncation
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.render() — itemName truncation', () => {
  it('does not truncate a name with exactly 50 characters', () => {
    const name50 = 'A'.repeat(50);
    ui.render([makeTransaction({ itemName: name50 })]);
    const nameEl = document.querySelector('.transaction-name');
    // Should display all 50 chars with no ellipsis appended
    expect(nameEl.textContent).toBe(name50);
  });

  it('truncates a name with 51 characters to 50 chars + ellipsis', () => {
    const name51 = 'B'.repeat(51);
    ui.render([makeTransaction({ itemName: name51 })]);
    const nameEl = document.querySelector('.transaction-name');
    expect(nameEl.textContent).toBe('B'.repeat(50) + '\u2026');
    expect(nameEl.textContent.length).toBe(51); // 50 chars + 1 ellipsis char
  });

  it('truncates a name longer than 50 characters to 50 chars + ellipsis', () => {
    const name100 = 'C'.repeat(100);
    ui.render([makeTransaction({ itemName: name100 })]);
    const nameEl = document.querySelector('.transaction-name');
    expect(nameEl.textContent).toBe('C'.repeat(50) + '\u2026');
  });

  it('preserves the full original title attribute even when truncated', () => {
    const name100 = 'D'.repeat(100);
    ui.render([makeTransaction({ itemName: name100 })]);
    const nameEl = document.querySelector('.transaction-name');
    expect(nameEl.getAttribute('title')).toBe(name100);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — render(): amount formatting
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.render() — amount formatting', () => {
  it('formats a whole-number amount to 2 decimal places with $ prefix', () => {
    ui.render([makeTransaction({ amount: 10 })]);
    const amtEl = document.querySelector('.transaction-amount');
    expect(amtEl.textContent).toBe('$10.00');
  });

  it('formats a decimal amount to 2 decimal places with $ prefix', () => {
    ui.render([makeTransaction({ amount: 12.5 })]);
    const amtEl = document.querySelector('.transaction-amount');
    expect(amtEl.textContent).toBe('$12.50');
  });

  it('formats a larger amount with comma grouping', () => {
    ui.render([makeTransaction({ amount: 1234.56 })]);
    const amtEl = document.querySelector('.transaction-amount');
    expect(amtEl.textContent).toBe('$1,234.56');
  });

  it('rounds to 2 decimal places for a 3-decimal-place value', () => {
    ui.render([makeTransaction({ amount: 9.999 })]);
    const amtEl = document.querySelector('.transaction-amount');
    // Intl.NumberFormat rounds 9.999 → $10.00
    expect(amtEl.textContent).toBe('$10.00');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — render(): category label and delete button
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.render() — category and delete button', () => {
  it('renders the category label for each transaction', () => {
    ui.render([makeTransaction({ category: 'Transport' })]);
    const catEl = document.querySelector('.transaction-category');
    expect(catEl.textContent).toBe('Transport');
  });

  it('renders a delete button with the correct data-id attribute', () => {
    const txn = makeTransaction({ id: 'my-id-42' });
    ui.render([txn]);
    const btn = document.querySelector('[data-id]');
    expect(btn).not.toBeNull();
    expect(btn.getAttribute('data-id')).toBe('my-id-42');
  });

  it('renders one delete button per transaction', () => {
    ui.render([makeTransaction(), makeTransaction(), makeTransaction()]);
    const btns = document.querySelectorAll('.btn-delete');
    expect(btns.length).toBe(3);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — render(): balance computation
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.render() — balance display', () => {
  it('shows the correct balance for a single transaction', () => {
    ui.render([makeTransaction({ amount: 25.00 })]);
    expect(document.getElementById('balance-display').textContent).toBe('$25.00');
  });

  it('shows the sum of multiple transactions in the balance', () => {
    ui.render([
      makeTransaction({ amount: 10.00 }),
      makeTransaction({ amount: 5.50 }),
      makeTransaction({ amount: 4.50 }),
    ]);
    expect(document.getElementById('balance-display').textContent).toBe('$20.00');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — render(): ChartRenderer.update() is called
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.render() — ChartRenderer integration', () => {
  it('calls ChartRenderer.update() with correct category totals', () => {
    const updates = [];
    const stub = { update: (totals) => updates.push(totals) };
    const uiWithStub = makeUIController(stub);
    uiWithStub.init();

    uiWithStub.render([
      makeTransaction({ category: 'Food',      amount: 10.00 }),
      makeTransaction({ category: 'Transport', amount: 5.00 }),
      makeTransaction({ category: 'Food',      amount: 3.00 }),
    ]);

    expect(updates.length).toBe(1);
    expect(updates[0].Food).toBeCloseTo(13.00, 5);
    expect(updates[0].Transport).toBeCloseTo(5.00, 5);
    expect(updates[0].Fun).toBeCloseTo(0, 5);
  });

  it('calls ChartRenderer.update() with all-zero totals on empty list', () => {
    const updates = [];
    const stub = { update: (totals) => updates.push(totals) };
    const uiWithStub = makeUIController(stub);
    uiWithStub.init();

    uiWithStub.render([]);

    expect(updates.length).toBe(1);
    expect(updates[0]).toEqual({ Food: 0, Transport: 0, Fun: 0 });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — showFormErrors()
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.showFormErrors()', () => {
  it('renders an error message under the itemName field', () => {
    ui.showFormErrors({ itemName: 'Item Name is required.' });
    const span = document.getElementById('error-item-name');
    expect(span.textContent).toBe('Item Name is required.');
  });

  it('renders an error message under the amount field', () => {
    ui.showFormErrors({ amount: 'Amount must be a positive number.' });
    const span = document.getElementById('error-amount');
    expect(span.textContent).toBe('Amount must be a positive number.');
  });

  it('renders an error message under the category field', () => {
    ui.showFormErrors({ category: 'Category is required.' });
    const span = document.getElementById('error-category');
    expect(span.textContent).toBe('Category is required.');
  });

  it('renders errors for all three fields simultaneously', () => {
    ui.showFormErrors({
      itemName: 'Name error',
      amount:   'Amount error',
      category: 'Category error',
    });
    expect(document.getElementById('error-item-name').textContent).toBe('Name error');
    expect(document.getElementById('error-amount').textContent).toBe('Amount error');
    expect(document.getElementById('error-category').textContent).toBe('Category error');
  });

  it('adds the is-invalid class to the input when an error is set', () => {
    ui.showFormErrors({ itemName: 'Item Name is required.' });
    expect(document.getElementById('item-name').classList.contains('is-invalid')).toBe(true);
  });

  it('the error spans have role="alert" (set in the HTML fixture)', () => {
    // The error spans in the HTML fixture already have role="alert"
    // This test verifies the fixture matches the spec requirement
    const span = document.getElementById('error-item-name');
    expect(span.getAttribute('role')).toBe('alert');
  });

  it('the error spans have class "error-msg" (set in the HTML fixture)', () => {
    const span = document.getElementById('error-amount');
    expect(span.classList.contains('error-msg')).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — clearFormErrors()
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.clearFormErrors()', () => {
  it('clears the itemName error after showFormErrors()', () => {
    ui.showFormErrors({ itemName: 'some error' });
    ui.clearFormErrors();
    expect(document.getElementById('error-item-name').textContent).toBe('');
  });

  it('clears the amount error after showFormErrors()', () => {
    ui.showFormErrors({ amount: 'some error' });
    ui.clearFormErrors();
    expect(document.getElementById('error-amount').textContent).toBe('');
  });

  it('clears the category error after showFormErrors()', () => {
    ui.showFormErrors({ category: 'some error' });
    ui.clearFormErrors();
    expect(document.getElementById('error-category').textContent).toBe('');
  });

  it('removes the is-invalid class from the input when errors are cleared', () => {
    ui.showFormErrors({ itemName: 'error', amount: 'error', category: 'error' });
    ui.clearFormErrors();
    expect(document.getElementById('item-name').classList.contains('is-invalid')).toBe(false);
    expect(document.getElementById('amount').classList.contains('is-invalid')).toBe(false);
    expect(document.getElementById('category').classList.contains('is-invalid')).toBe(false);
  });

  it('is a no-op when called with no errors set (does not throw)', () => {
    expect(() => ui.clearFormErrors()).not.toThrow();
    expect(document.getElementById('error-item-name').textContent).toBe('');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — resetForm()
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.resetForm()', () => {
  it('clears the item-name field to empty string', () => {
    document.getElementById('item-name').value = 'Breakfast';
    ui.resetForm();
    expect(document.getElementById('item-name').value).toBe('');
  });

  it('clears the amount field to empty string', () => {
    document.getElementById('amount').value = '42.50';
    ui.resetForm();
    expect(document.getElementById('amount').value).toBe('');
  });

  it('resets the category selector to "Food"', () => {
    document.getElementById('category').value = 'Fun';
    ui.resetForm();
    expect(document.getElementById('category').value).toBe('Food');
  });

  it('resets all three fields together', () => {
    document.getElementById('item-name').value  = 'Cinema';
    document.getElementById('amount').value     = '15.00';
    document.getElementById('category').value   = 'Transport';
    ui.resetForm();
    expect(document.getElementById('item-name').value).toBe('');
    expect(document.getElementById('amount').value).toBe('');
    expect(document.getElementById('category').value).toBe('Food');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Property-based tests
// ─────────────────────────────────────────────────────────────────────────────

// Feature: expense-budget-visualizer, Property 6: Balance Equals Sum of All Amounts
// For any Transaction list, the computed Balance_Display value SHALL equal the
// arithmetic sum of all Transaction amount fields, formatted to two decimal places.
describe('PBT — Property 6: Balance equals sum of all amounts', () => {
  it('balance display always equals the formatted sum of all transaction amounts', () => {
    fc.assert(
      fc.property(
        fc.array(arbitraryTransaction, { minLength: 0, maxLength: 200 }),
        (transactions) => {
          buildDom();
          const uiInstance = makeUIController();
          uiInstance.init();
          uiInstance.render(transactions);

          const expectedTotal = transactions.reduce((sum, t) => sum + t.amount, 0);
          const expectedText = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }).format(expectedTotal);

          const actualText = document.getElementById('balance-display').textContent;
          return actualText === expectedText;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('balance is "$0.00" for an empty list', () => {
    fc.assert(
      fc.property(fc.constant([]), (transactions) => {
        buildDom();
        const uiInstance = makeUIController();
        uiInstance.init();
        uiInstance.render(transactions);
        return document.getElementById('balance-display').textContent === '$0.00';
      }),
      { numRuns: 10 }
    );
  });
});

// Feature: expense-budget-visualizer, Property 8: Transaction List Renders in Reverse-Chronological Order
// For any Transaction list, the rendered Transaction_List SHALL display
// Transactions in descending timestamp order (most recent first).
describe('PBT — Property 8: Transaction list renders in reverse-chronological order', () => {
  it('rendered rows appear in descending timestamp order', () => {
    fc.assert(
      fc.property(
        // Generate at least 2 transactions with distinct timestamps so ordering is observable
        fc.array(
          fc.record({
            id: fc.uuid(),
            itemName: fc
              .string({ minLength: 1, maxLength: 50 })
              .filter((s) => s.trim().length > 0),
            amount: fc.double({ min: 0.01, max: 999.99, noNaN: true, noDefaultInfinity: true }),
            category: fc.constantFrom(...VALID_CATEGORIES),
            timestamp: fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }),
          }),
          { minLength: 2, maxLength: 50 }
        ),
        (transactions) => {
          buildDom();
          const uiInstance = makeUIController();
          uiInstance.init();
          uiInstance.render(transactions);

          // Collect data-id values from rendered rows in DOM order
          const renderedIds = Array.from(
            document.querySelectorAll('.btn-delete[data-id]')
          ).map((btn) => btn.getAttribute('data-id'));

          // Derive the expected order: sort by timestamp descending
          const expectedIds = [...transactions]
            .sort((a, b) => b.timestamp - a.timestamp)
            .map((t) => t.id);

          return (
            renderedIds.length === expectedIds.length &&
            renderedIds.every((id, i) => id === expectedIds[i])
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — render(): balance recalculation guard (requirement 3.6)
// ─────────────────────────────────────────────────────────────────────────────

describe('UIController.render() — balance recalculation guard (Req 3.6)', () => {
  it('retains the previous balance when reduce produces NaN', () => {
    // Seed a known good balance first
    ui.render([makeTransaction({ amount: 15.00 })]);
    const previousBalance = document.getElementById('balance-display').textContent;
    expect(previousBalance).toBe('$15.00');

    // Now render a list that will produce NaN (amount: NaN)
    ui.render([makeTransaction({ amount: NaN })]);

    // Balance must be unchanged
    expect(document.getElementById('balance-display').textContent).toBe('$15.00');
  });

  it('retains the previous balance when reduce produces Infinity', () => {
    ui.render([makeTransaction({ amount: 10.00 })]);

    ui.render([makeTransaction({ amount: Infinity })]);

    expect(document.getElementById('balance-display').textContent).toBe('$10.00');
  });

  it('retains the previous balance when reduce produces -Infinity', () => {
    ui.render([makeTransaction({ amount: 7.50 })]);

    ui.render([makeTransaction({ amount: -Infinity })]);

    expect(document.getElementById('balance-display').textContent).toBe('$7.50');
  });

  it('shows a banner message when reduce produces NaN', () => {
    const bannerMessages = [];
    const uiWithSpy = makeUIController(null, (msg) => bannerMessages.push(msg));
    uiWithSpy.init();

    uiWithSpy.render([makeTransaction({ amount: NaN })]);

    expect(bannerMessages.length).toBe(1);
    expect(bannerMessages[0]).toMatch(/total balance could not be updated/i);
  });

  it('shows a banner message when reduce produces Infinity', () => {
    const bannerMessages = [];
    const uiWithSpy = makeUIController(null, (msg) => bannerMessages.push(msg));
    uiWithSpy.init();

    uiWithSpy.render([makeTransaction({ amount: Infinity })]);

    expect(bannerMessages.length).toBe(1);
    expect(bannerMessages[0]).toMatch(/total balance could not be updated/i);
  });

  it('does NOT show a banner for a valid transaction list', () => {
    const bannerMessages = [];
    const uiWithSpy = makeUIController(null, (msg) => bannerMessages.push(msg));
    uiWithSpy.init();

    uiWithSpy.render([makeTransaction({ amount: 20.00 })]);

    expect(bannerMessages.length).toBe(0);
  });

  it('makes the error banner visible in the DOM when reduce produces NaN', () => {
    ui.render([makeTransaction({ amount: NaN })]);

    const banner = document.getElementById('error-banner');
    expect(banner.hidden).toBe(false);
  });

  it('sets the banner message text in the DOM when reduce produces Infinity', () => {
    ui.render([makeTransaction({ amount: Infinity })]);

    const msg = document.getElementById('error-banner-message');
    expect(msg.textContent).toMatch(/total balance could not be updated/i);
  });

  it('updates the balance normally when total is valid (guard does not trigger)', () => {
    const bannerMessages = [];
    const uiWithSpy = makeUIController(null, (msg) => bannerMessages.push(msg));
    uiWithSpy.init();

    uiWithSpy.render([
      makeTransaction({ amount: 5.00 }),
      makeTransaction({ amount: 3.25 }),
    ]);

    expect(document.getElementById('balance-display').textContent).toBe('$8.25');
    expect(bannerMessages.length).toBe(0);
  });
});
