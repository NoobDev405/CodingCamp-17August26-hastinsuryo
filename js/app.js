/**
 * Expense & Budget Visualizer
 * js/app.js — all client-side logic (requirement 7.2)
 *
 * Module pattern: IIFE / revealing module (avoids global pollution without a bundler)
 */
(function () {
  'use strict';

  // =========================================================
  // Constants
  // =========================================================

  /** @type {string} localStorage key for transaction persistence */
  const STORAGE_KEY = 'ebv_transactions';

  /** @type {string[]} Valid expense categories */
  const VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];

  /** Fixed color mapping per category (requirement 4.4) */
  const CATEGORY_COLORS = {
    Food: '#FF6384',
    Transport: '#36A2EB',
    Fun: '#FFCE56',
  };

  // =========================================================
  // Validator
  // (implementation stub — detailed in task 2.1)
  // =========================================================

  /**
   * Validates raw form data before a transaction is recorded.
   * @param {{ itemName: string, amount: string, category: string }} formData
   * @returns {{ valid: boolean, errors: { itemName?: string, amount?: string, category?: string } }}
   */
  const Validator = {
    validate(formData) {
      const errors = {};

      // Validate itemName
      const name = (formData.itemName || '').trim();
      if (!name) {
        errors.itemName = 'Item Name is required.';
      } else if (name.length > 100) {
        errors.itemName = 'Item Name must be 100 characters or fewer.';
      }

      // Validate amount
      const rawAmount = formData.amount;
      const parsedAmount = parseFloat(rawAmount);
      if (rawAmount === '' || rawAmount === null || rawAmount === undefined) {
        errors.amount = 'Amount is required.';
      } else if (!isFinite(parsedAmount) || parsedAmount < 0.01 || parsedAmount > 999999.99) {
        errors.amount = 'Amount must be a positive number between 0.01 and 999,999.99.';
      }

      // Validate category
      if (!formData.category || !VALID_CATEGORIES.includes(formData.category)) {
        errors.category = 'Category is required.';
      }

      return { valid: Object.keys(errors).length === 0, errors };
    },
  };

  // =========================================================
  // StorageManager
  // (implementation stub — detailed in task 3.1)
  // =========================================================

  /**
   * Manages all localStorage reads/writes and the in-memory transaction list.
   */
  const StorageManager = {
    /** @type {import('./app').Transaction[]} */
    _transactions: [],

    /**
     * Validates that a single parsed element conforms to the Transaction schema.
     * @param {unknown} el
     * @returns {boolean}
     */
    _isValidTransaction(el) {
      if (!el || typeof el !== 'object') return false;
      if (typeof el.id !== 'string' || el.id.trim() === '') return false;
      if (typeof el.itemName !== 'string' || el.itemName.trim() === '') return false;
      if (typeof el.amount !== 'number' || !isFinite(el.amount) || el.amount <= 0) return false;
      if (!VALID_CATEGORIES.includes(el.category)) return false;
      if (!Number.isInteger(el.timestamp) || !isFinite(el.timestamp)) return false;
      return true;
    },

    /**
     * Reads and validates the stored transaction list from localStorage.
     * On any error (missing key, parse failure, schema violation) resets to [].
     * @returns {Transaction[]}
     */
    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw === null || raw === undefined) {
          this._transactions = [];
          return this._transactions;
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          this._transactions = [];
          return this._transactions;
        }
        // Validate every element — any failure discards the entire array (fail-safe)
        for (const el of parsed) {
          if (!this._isValidTransaction(el)) {
            this._transactions = [];
            return this._transactions;
          }
        }
        this._transactions = parsed;
      } catch {
        this._transactions = [];
      }
      return this._transactions;
    },

    /**
     * Appends a transaction to the in-memory list and persists synchronously.
     * Uses a stage-then-commit pattern: the in-memory list is only updated after
     * the localStorage write succeeds. Re-throws any write error so the caller
     * can handle it without the list being left in an inconsistent state.
     * @param {Transaction} transaction
     * @returns {Transaction[]}
     */
    add(transaction) {
      // Stage: build the next list without mutating the current one
      const next = [...this._transactions, transaction];
      // Commit: write first — if this throws, _transactions is untouched
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      // Persist the staged list only after a successful write
      this._transactions = next;
      return this._transactions;
    },

    /**
     * Removes the transaction with the given id and persists synchronously.
     * Uses a stage-then-commit pattern: the in-memory list is only updated after
     * the localStorage write succeeds. Re-throws any write error so the caller
     * can handle it without the list being left in an inconsistent state.
     * @param {string} id
     * @returns {Transaction[]}
     */
    remove(id) {
      // Stage: build the next list without mutating the current one
      const next = this._transactions.filter((t) => t.id !== id);
      // Commit: write first — if this throws, _transactions is untouched
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      // Persist the staged list only after a successful write
      this._transactions = next;
      return this._transactions;
    },

    /**
     * Returns the current in-memory transaction array reference.
     * @returns {Transaction[]}
     */
    getAll() {
      return this._transactions;
    },
  };

  // =========================================================
  // ChartRenderer
  // Task 6.1 — full implementation
  // =========================================================

  /**
   * Manages the Chart.js pie chart lifecycle.
   * Requirements: 4.1, 4.4, 4.5, 4.6, 4.7
   */
  const ChartRenderer = {
    /** @type {import('chart.js').Chart | null} */
    _chart: null,

    /**
     * Initialises the Chart.js pie chart on the given canvas.
     * Guards against Chart.js being unavailable (e.g. CDN blocked on file://).
     * @param {string} canvasId - The id attribute of the <canvas> element.
     */
    init(canvasId) {
      // Guard: Chart.js not loaded (requirement 4.6 / 7.5)
      if (typeof Chart === 'undefined') {
        const banner = document.createElement('div');
        banner.setAttribute('role', 'alert');
        banner.className = 'error-banner';
        banner.textContent =
          'Chart library failed to load. Some features are unavailable.';
        document.body.appendChild(banner);
        return;
      }

      const canvas = document.getElementById(canvasId);
      if (!canvas) return;

      // Create chart in empty state; update() will populate it on first render
      this._chart = new Chart(canvas, {
        type: 'pie',
        data: {
          labels: [],
          datasets: [
            {
              data: [],
              backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56'],
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            legend: { display: true, position: 'bottom' },
            tooltip: {
              callbacks: {
                // Show percentage to 1 decimal place in tooltip (requirement 4.5)
                label: (ctx) => `${ctx.label}: ${ctx.parsed.toFixed(1)}%`,
              },
            },
          },
        },
      });
    },

    /**
     * Updates the pie chart with fresh category totals.
     * Fixed category order: Food → #FF6384, Transport → #36A2EB, Fun → #FFCE56.
     * When all values are zero or the object is empty, renders a neutral "No data" slice.
     * @param {{ Food: number, Transport: number, Fun: number }} categoryTotals
     */
    update(categoryTotals) {
      if (!this._chart) return;

      // Fixed order with fixed color mapping (requirement 4.4)
      const ORDERED_CATEGORIES = ['Food', 'Transport', 'Fun'];
      const ORDERED_COLORS     = ['#FF6384', '#36A2EB', '#FFCE56'];

      // Filter to categories that have a positive amount (requirement 4.1)
      const active = ORDERED_CATEGORIES.reduce((acc, cat, i) => {
        const val = categoryTotals[cat];
        if (typeof val === 'number' && val > 0) {
          acc.labels.push(cat);
          acc.data.push(val);
          acc.colors.push(ORDERED_COLORS[i]);
        }
        return acc;
      }, { labels: [], data: [], colors: [] });

      if (active.labels.length === 0) {
        // Placeholder state: single neutral slice (requirements 4.6, 4.7)
        this._chart.data.labels                          = ['No data'];
        this._chart.data.datasets[0].data               = [1];
        this._chart.data.datasets[0].backgroundColor    = ['#E0E0E0'];
      } else {
        this._chart.data.labels                          = active.labels;
        this._chart.data.datasets[0].data               = active.data;
        this._chart.data.datasets[0].backgroundColor    = active.colors;
      }

      // Animate the update (preserves Chart.js animation cycle)
      this._chart.update();
    },
  };

  // =========================================================
  // UIController
  // (implementation stub — detailed in task 5.1)
  // =========================================================

  /**
   * Manages all DOM mutations: transaction list, balance display, form feedback.
   */
  const UIController = {
    _balanceEl: null,
    _listEl: null,
    _formEl: null,
    _bannerEl: null,
    _bannerMsgEl: null,
    _bannerTimer: null,

    init() {
      this._balanceEl = document.getElementById('balance-display');
      this._listEl = document.getElementById('transaction-list');
      this._formEl = document.getElementById('expense-form');
      this._bannerEl = document.getElementById('error-banner');
      this._bannerMsgEl = document.getElementById('error-banner-message');

      // Dismiss button for error banner
      const closeBtn = this._bannerEl?.querySelector('.error-banner-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => this._hideBanner());
      }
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
                ? t.itemName.slice(0, 50) + '…'
                : t.itemName;
            const amount = new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency: 'USD',
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }).format(t.amount);
            const catClass = `category-${t.category.toLowerCase()}`;
            return `
              <li class="transaction-item">
                <span class="transaction-name" title="${escapeHtml(t.itemName)}">${escapeHtml(name)}</span>
                <span class="transaction-amount">${amount}</span>
                <span class="transaction-category ${catClass}">${escapeHtml(t.category)}</span>
                <button type="button" class="btn-delete" data-id="${escapeHtml(t.id)}" aria-label="Delete ${escapeHtml(name)}">Delete</button>
              </li>
            `.trim();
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
      ChartRenderer.update(categoryTotals);
    },

    showFormErrors(errors) {
      if (errors.itemName) {
        this._setFieldError('error-item-name', 'item-name', errors.itemName);
      }
      if (errors.amount) {
        this._setFieldError('error-amount', 'amount', errors.amount);
      }
      if (errors.category) {
        this._setFieldError('error-category', 'category', errors.category);
      }
    },

    clearFormErrors() {
      ['error-item-name', 'error-amount', 'error-category'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = '';
        // Remove invalid class from sibling input/select
        const input = document.getElementById(id.replace('error-', ''));
        if (input) input.classList.remove('is-invalid');
      });
    },

    resetForm() {
      if (!this._formEl) return;
      const nameEl = document.getElementById('item-name');
      const amountEl = document.getElementById('amount');
      const categoryEl = document.getElementById('category');
      if (nameEl) nameEl.value = '';
      if (amountEl) amountEl.value = '';
      if (categoryEl) categoryEl.value = 'Food';
    },

    showBanner(message) {
      if (!this._bannerEl || !this._bannerMsgEl) return;
      this._bannerMsgEl.textContent = message;
      this._bannerEl.hidden = false;
      // Remove and re-add to restart CSS animation
      this._bannerEl.classList.remove('error-banner');
      void this._bannerEl.offsetWidth; // force reflow
      this._bannerEl.classList.add('error-banner');
      // Auto-dismiss after 5 seconds (requirement — error banner strategy)
      clearTimeout(this._bannerTimer);
      this._bannerTimer = setTimeout(() => this._hideBanner(), 5000);
    },

    _hideBanner() {
      if (this._bannerEl) this._bannerEl.hidden = true;
      clearTimeout(this._bannerTimer);
    },

    _setFieldError(spanId, inputId, message) {
      const span = document.getElementById(spanId);
      if (span) span.textContent = message;
      const input = document.getElementById(inputId);
      if (input) input.classList.add('is-invalid');
    },
  };

  // =========================================================
  // Helpers
  // =========================================================

  /**
   * Escapes a string for safe insertion into HTML.
   * @param {string} str
   * @returns {string}
   */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // =========================================================
  // Application Boot Sequence (DOMContentLoaded)
  // Requirements: 1.2, 1.5, 2.4, 3.2, 3.3, 4.2, 4.3, 5.1, 5.2, 5.3, 5.4
  // =========================================================

  document.addEventListener('DOMContentLoaded', function () {
    // Initialise UI references
    UIController.init();

    // Initialise chart
    ChartRenderer.init('pie-chart');

    // Hydrate in-memory list from localStorage
    StorageManager.load();

    // Paint initial state
    UIController.render(StorageManager.getAll());

    // ---------- Form submit handler ----------
    const form = document.getElementById('expense-form');
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();

        UIController.clearFormErrors();

        const formData = {
          itemName: document.getElementById('item-name')?.value ?? '',
          amount: document.getElementById('amount')?.value ?? '',
          category: document.getElementById('category')?.value ?? '',
        };

        const { valid, errors } = Validator.validate(formData);

        if (!valid) {
          UIController.showFormErrors(errors);
          return;
        }

        const transaction = {
          id: crypto.randomUUID(),
          itemName: formData.itemName.trim(),
          amount: parseFloat(formData.amount),
          category: formData.category,
          timestamp: Date.now(),
        };

        try {
          StorageManager.add(transaction);
          UIController.render(StorageManager.getAll());
          UIController.resetForm();
        } catch (err) {
          UIController.showBanner(
            'Could not save the transaction. Storage may be full.'
          );
        }
      });
    }

    // ---------- Delete handler (delegated on transaction list) ----------
    const list = document.getElementById('transaction-list');
    if (list) {
      list.addEventListener('click', function (event) {
        const btn = event.target.closest('[data-id]');
        if (!btn) return;

        const id = btn.getAttribute('data-id');
        try {
          StorageManager.remove(id);
          UIController.render(StorageManager.getAll());
        } catch (err) {
          // Show inline error on the row (requirement 2.5)
          const row = btn.closest('.transaction-item');
          if (row) {
            const errEl = document.createElement('span');
            errEl.className = 'transaction-error';
            errEl.textContent = 'Failed to delete transaction. Please try again.';
            row.after(errEl);
            setTimeout(() => errEl.remove(), 5000);
          }
        }
      });
    }
  });
})();
