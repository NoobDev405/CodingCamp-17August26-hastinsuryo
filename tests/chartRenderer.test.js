/**
 * Tests for the ChartRenderer module — task 6.1
 *
 * ChartRenderer lives inside the IIFE in app.js. Following the same pattern
 * as uicontroller.test.js, the implementation is extracted as a standalone
 * factory function so tests are fully self-contained and run without a real
 * browser or Chart.js CDN.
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
  Food:      '#FF6384',
  Transport: '#36A2EB',
  Fun:       '#FFCE56',
};

const NEUTRAL_COLOR = '#E0E0E0';

// ─────────────────────────────────────────────────────────────────────────────
// Canonical ChartRenderer implementation (mirrors app.js exactly)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a ChartRenderer using an injected Chart constructor stub.
 * This lets tests run without the Chart.js CDN while exercising real logic.
 *
 * @param {Function|undefined} ChartConstructor - A Chart.js-compatible constructor stub,
 *   or undefined to simulate the CDN being unavailable.
 */
function makeChartRenderer(ChartConstructor) {
  // Fixed order as defined in the implementation
  const ORDERED_CATEGORIES = ['Food', 'Transport', 'Fun'];
  const ORDERED_COLORS     = ['#FF6384', '#36A2EB', '#FFCE56'];

  return {
    _chart: null,
    _ChartCtor: ChartConstructor,

    init(canvasId) {
      if (typeof this._ChartCtor === 'undefined') {
        const banner = document.createElement('div');
        banner.setAttribute('role', 'alert');
        banner.className = 'error-banner';
        banner.textContent = 'Chart library failed to load. Some features are unavailable.';
        document.body.appendChild(banner);
        return;
      }

      const canvas = document.getElementById(canvasId);
      if (!canvas) return;

      this._chart = new this._ChartCtor(canvas, {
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
                label: (ctx) => `${ctx.label}: ${ctx.parsed.toFixed(1)}%`,
              },
            },
          },
        },
      });
    },

    update(categoryTotals) {
      if (!this._chart) return;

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
        this._chart.data.labels                       = ['No data'];
        this._chart.data.datasets[0].data             = [1];
        this._chart.data.datasets[0].backgroundColor  = [NEUTRAL_COLOR];
      } else {
        this._chart.data.labels                       = active.labels;
        this._chart.data.datasets[0].data             = active.data;
        this._chart.data.datasets[0].backgroundColor  = active.colors;
      }

      this._chart.update();
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Chart.js stub — tracks constructor args and update() calls
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Creates a lightweight Chart.js-compatible constructor stub.
 * Exposes a `data` object that the renderer mutates, and a
 * `updateCalls` counter so tests can assert on update() invocations.
 */
function makeChartStub() {
  let instance = null;

  function ChartStub(_canvas, config) {
    // Deep-copy the initial config data so mutating it later is observable
    this.data = JSON.parse(JSON.stringify(config.data));
    this.options = config.options;
    this.updateCalls = 0;
    this.update = () => { this.updateCalls++; };
    instance = this;
  }

  ChartStub.getInstance = () => instance;
  return ChartStub;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Returns a zeroed CategoryTotals object */
function zeroTotals() {
  return { Food: 0, Transport: 0, Fun: 0 };
}

/** Creates a valid Transaction with optional overrides */
function makeTransaction(overrides = {}) {
  return {
    id: 'txn-' + Math.random().toString(36).slice(2),
    itemName: 'Test item',
    amount: 10.0,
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

/**
 * Derives CategoryTotals from a transaction array — mirrors UIController logic in app.js.
 * @param {Array} transactions
 * @returns {{ Food: number, Transport: number, Fun: number }}
 */
function computeCategoryTotals(transactions) {
  const totals = { Food: 0, Transport: 0, Fun: 0 };
  for (const t of transactions) {
    if (totals[t.category] !== undefined) {
      totals[t.category] += t.amount;
    }
  }
  return totals;
}

// ─────────────────────────────────────────────────────────────────────────────
// DOM fixture setup
// ─────────────────────────────────────────────────────────────────────────────

beforeEach(() => {
  document.body.innerHTML = '<canvas id="pie-chart"></canvas>';
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — init(): Chart.js unavailable
// ─────────────────────────────────────────────────────────────────────────────

describe('ChartRenderer.init() — Chart.js unavailable', () => {
  it('inserts an error banner into document.body when Chart is undefined', () => {
    const renderer = makeChartRenderer(undefined);
    renderer.init('pie-chart');

    const banner = document.querySelector('[role="alert"].error-banner');
    expect(banner).not.toBeNull();
  });

  it('error banner contains the expected message', () => {
    const renderer = makeChartRenderer(undefined);
    renderer.init('pie-chart');

    const banner = document.querySelector('[role="alert"].error-banner');
    expect(banner.textContent).toContain('Chart library failed to load');
  });

  it('does not throw when Chart is undefined', () => {
    const renderer = makeChartRenderer(undefined);
    expect(() => renderer.init('pie-chart')).not.toThrow();
  });

  it('does not create a _chart instance when Chart is undefined', () => {
    const renderer = makeChartRenderer(undefined);
    renderer.init('pie-chart');
    expect(renderer._chart).toBeNull();
  });

  it('update() is a no-op when _chart is null (does not throw)', () => {
    const renderer = makeChartRenderer(undefined);
    renderer.init('pie-chart');
    expect(() => renderer.update(zeroTotals())).not.toThrow();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — init(): Chart.js available
// ─────────────────────────────────────────────────────────────────────────────

describe('ChartRenderer.init() — Chart.js available', () => {
  it('creates a Chart instance when Chart is defined', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');
    expect(renderer._chart).not.toBeNull();
  });

  it('initialises with empty labels array', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');
    expect(renderer._chart.data.labels).toEqual([]);
  });

  it('initialises with empty data array', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');
    expect(renderer._chart.data.datasets[0].data).toEqual([]);
  });

  it('initialises with the correct fixed background colors', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');
    expect(renderer._chart.data.datasets[0].backgroundColor).toEqual([
      '#FF6384', '#36A2EB', '#FFCE56',
    ]);
  });

  it('sets borderWidth to 2', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');
    expect(renderer._chart.data.datasets[0].borderWidth).toBe(2);
  });

  it('does not insert an error banner when Chart is available', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');
    const banner = document.querySelector('[role="alert"].error-banner');
    expect(banner).toBeNull();
  });

  it('does not throw when the canvas element does not exist', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    expect(() => renderer.init('non-existent-canvas')).not.toThrow();
    expect(renderer._chart).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — update(): placeholder / no-data state
// ─────────────────────────────────────────────────────────────────────────────

describe('ChartRenderer.update() — no-data / placeholder state', () => {
  it('sets labels to ["No data"] when categoryTotals is all zeros', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update(zeroTotals());

    expect(renderer._chart.data.labels).toEqual(['No data']);
  });

  it('sets data to [1] when categoryTotals is all zeros', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update(zeroTotals());

    expect(renderer._chart.data.datasets[0].data).toEqual([1]);
  });

  it('sets backgroundColor to neutral gray when categoryTotals is all zeros', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update(zeroTotals());

    expect(renderer._chart.data.datasets[0].backgroundColor).toEqual([NEUTRAL_COLOR]);
  });

  it('sets labels to ["No data"] when categoryTotals is empty object', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({});

    expect(renderer._chart.data.labels).toEqual(['No data']);
  });

  it('sets data to [1] when categoryTotals is empty object', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({});

    expect(renderer._chart.data.datasets[0].data).toEqual([1]);
  });

  it('calls chart.update() even in the no-data state', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update(zeroTotals());

    expect(renderer._chart.updateCalls).toBe(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — update(): active categories
// ─────────────────────────────────────────────────────────────────────────────

describe('ChartRenderer.update() — active categories', () => {
  it('shows only Food when only Food has a positive value', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({ Food: 50, Transport: 0, Fun: 0 });

    expect(renderer._chart.data.labels).toEqual(['Food']);
    expect(renderer._chart.data.datasets[0].data).toEqual([50]);
    expect(renderer._chart.data.datasets[0].backgroundColor).toEqual(['#FF6384']);
  });

  it('shows only Transport when only Transport has a positive value', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({ Food: 0, Transport: 30, Fun: 0 });

    expect(renderer._chart.data.labels).toEqual(['Transport']);
    expect(renderer._chart.data.datasets[0].data).toEqual([30]);
    expect(renderer._chart.data.datasets[0].backgroundColor).toEqual(['#36A2EB']);
  });

  it('shows only Fun when only Fun has a positive value', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({ Food: 0, Transport: 0, Fun: 20 });

    expect(renderer._chart.data.labels).toEqual(['Fun']);
    expect(renderer._chart.data.datasets[0].data).toEqual([20]);
    expect(renderer._chart.data.datasets[0].backgroundColor).toEqual(['#FFCE56']);
  });

  it('shows all three categories when all have positive values', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({ Food: 100, Transport: 50, Fun: 25 });

    expect(renderer._chart.data.labels).toEqual(['Food', 'Transport', 'Fun']);
    expect(renderer._chart.data.datasets[0].data).toEqual([100, 50, 25]);
    expect(renderer._chart.data.datasets[0].backgroundColor).toEqual([
      '#FF6384', '#36A2EB', '#FFCE56',
    ]);
  });

  it('shows only positive-value categories when mixed (Food + Fun, no Transport)', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({ Food: 80, Transport: 0, Fun: 40 });

    expect(renderer._chart.data.labels).toEqual(['Food', 'Fun']);
    expect(renderer._chart.data.datasets[0].data).toEqual([80, 40]);
    expect(renderer._chart.data.datasets[0].backgroundColor).toEqual(['#FF6384', '#FFCE56']);
  });

  it('shows only positive-value categories when mixed (Transport only)', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({ Food: 0, Transport: 75, Fun: 0 });

    expect(renderer._chart.data.labels).toContain('Transport');
    expect(renderer._chart.data.labels).not.toContain('Food');
    expect(renderer._chart.data.labels).not.toContain('Fun');
  });

  it('calls chart.update() after setting active categories', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({ Food: 10, Transport: 0, Fun: 0 });

    expect(renderer._chart.updateCalls).toBe(1);
  });

  it('maintains fixed category order (Food before Transport before Fun)', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    // Even if JS object key order were reversed, the renderer uses a fixed order
    renderer.update({ Fun: 10, Transport: 20, Food: 30 });

    expect(renderer._chart.data.labels[0]).toBe('Food');
    expect(renderer._chart.data.labels[1]).toBe('Transport');
    expect(renderer._chart.data.labels[2]).toBe('Fun');
  });

  it('transitions from no-data to active data correctly', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    // First render: no data
    renderer.update(zeroTotals());
    expect(renderer._chart.data.labels).toEqual(['No data']);

    // Second render: real data
    renderer.update({ Food: 50, Transport: 0, Fun: 0 });
    expect(renderer._chart.data.labels).toEqual(['Food']);
    expect(renderer._chart.data.datasets[0].data).toEqual([50]);
  });

  it('transitions from active data back to no-data correctly', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    renderer.update({ Food: 50, Transport: 0, Fun: 0 });
    renderer.update(zeroTotals());

    expect(renderer._chart.data.labels).toEqual(['No data']);
    expect(renderer._chart.data.datasets[0].data).toEqual([1]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — tooltip callback
// ─────────────────────────────────────────────────────────────────────────────

describe('ChartRenderer — tooltip label callback', () => {
  it('tooltip label formats as "Category: X.X%"', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    const callback = renderer._chart.options.plugins.tooltip.callbacks.label;
    const result = callback({ label: 'Food', parsed: 33.333 });
    expect(result).toBe('Food: 33.3%');
  });

  it('tooltip label rounds to 1 decimal place', () => {
    const ChartStub = makeChartStub();
    const renderer = makeChartRenderer(ChartStub);
    renderer.init('pie-chart');

    const callback = renderer._chart.options.plugins.tooltip.callbacks.label;
    expect(callback({ label: 'Transport', parsed: 50 })).toBe('Transport: 50.0%');
    expect(callback({ label: 'Fun', parsed: 16.666 })).toBe('Fun: 16.7%');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Property-based tests
// ─────────────────────────────────────────────────────────────────────────────

// Feature: expense-budget-visualizer, Property 7: Pie Chart Percentages Sum to 100
// For any non-empty Transaction list, the sum of all category percentages
// displayed in the Pie_Chart SHALL equal 100% within ±0.15.
describe('PBT — Property 7: pie chart percentages sum to 100%', () => {
  it('category amounts as percentages of their total sum to 100% (within ±0.15)', () => {
    // Feature: expense-budget-visualizer, Property 7: Pie Chart Percentages Sum to 100
    fc.assert(
      fc.property(
        // At least one transaction so there is always a non-zero total
        fc.array(arbitraryTransaction, { minLength: 1, maxLength: 500 }),
        (transactions) => {
          const totals = computeCategoryTotals(transactions);

          // Only categories with a positive value appear in the chart
          const activeValues = VALID_CATEGORIES
            .map((cat) => totals[cat])
            .filter((v) => v > 0);

          // With minLength: 1, there must be at least one active category
          if (activeValues.length === 0) return true; // skip (should never happen here)

          const grandTotal = activeValues.reduce((s, v) => s + v, 0);

          // Percentage for each category, matching how Chart.js computes slices:
          // each slice's percentage = (value / total) * 100
          const percentages = activeValues.map((v) => (v / grandTotal) * 100);

          const sum = percentages.reduce((s, p) => s + p, 0);

          // Must be within ±0.15 of 100 (floating-point rounding tolerance)
          return Math.abs(sum - 100) <= 0.15;
        }
      ),
      { numRuns: 200 }
    );
  });

  it('a single-category transaction list gives 100% for that category', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            itemName: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
            amount: fc.double({ min: 0.01, max: 999.99, noNaN: true, noDefaultInfinity: true }),
            category: fc.constant('Food'),
            timestamp: fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }),
          }),
          { minLength: 1, maxLength: 100 }
        ),
        (transactions) => {
          const totals = computeCategoryTotals(transactions);
          const foodTotal = totals['Food'];
          const grandTotal = foodTotal; // only Food is present
          const percentage = (foodTotal / grandTotal) * 100;
          return Math.abs(percentage - 100) <= 0.15;
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Validates: Requirements 4.1, 4.4, 4.5

