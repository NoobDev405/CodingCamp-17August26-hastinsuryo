/**
 * Tests for the StorageManager module — task 3.1
 *
 * StorageManager lives inside the IIFE in app.js.  Following the same pattern
 * as app.test.js (Validator tests), the canonical implementation is extracted
 * here as a plain object so tests are fully self-contained and run without a
 * browser or a bundler.
 *
 * Test runner : Vitest  (npm test)
 * PBT library : fast-check  (min 100 iterations each)
 * Environment : jsdom  (provides localStorage via vitest.config.js)
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';

// ─────────────────────────────────────────────────────────────────────────────
// Constants (mirror app.js)
// ─────────────────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'ebv_transactions';
const VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];

// ─────────────────────────────────────────────────────────────────────────────
// Canonical StorageManager implementation (mirrors app.js exactly)
// ─────────────────────────────────────────────────────────────────────────────

function makeStorageManager() {
  return {
    _transactions: [],

    _isValidTransaction(el) {
      if (!el || typeof el !== 'object') return false;
      if (typeof el.id !== 'string' || el.id.trim() === '') return false;
      if (typeof el.itemName !== 'string' || el.itemName.trim() === '') return false;
      if (typeof el.amount !== 'number' || !isFinite(el.amount) || el.amount <= 0) return false;
      if (!VALID_CATEGORIES.includes(el.category)) return false;
      if (!Number.isInteger(el.timestamp) || !isFinite(el.timestamp)) return false;
      return true;
    },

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

    add(transaction) {
      this._transactions.push(transaction);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._transactions));
      return this._transactions;
    },

    remove(id) {
      this._transactions = this._transactions.filter((t) => t.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._transactions));
      return this._transactions;
    },

    getAll() {
      return this._transactions;
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Creates a valid Transaction object with optional field overrides. */
function makeTransaction(overrides = {}) {
  return {
    id: 'test-id-' + Math.random().toString(36).slice(2),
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
// Test setup — fresh StorageManager + clear localStorage before each test
// ─────────────────────────────────────────────────────────────────────────────

let sm;
beforeEach(() => {
  localStorage.clear();
  sm = makeStorageManager();
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — load()
// ─────────────────────────────────────────────────────────────────────────────

describe('StorageManager.load() — empty / null storage', () => {
  it('returns [] when localStorage has no entry for the key (null)', () => {
    // localStorage.getItem returns null for a missing key
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when localStorage contains invalid JSON', () => {
    localStorage.setItem(STORAGE_KEY, 'not-valid-json{{{');
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when localStorage contains valid JSON that is not an array (object)', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: '1' }));
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when localStorage contains valid JSON that is not an array (number)', () => {
    localStorage.setItem(STORAGE_KEY, '42');
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when localStorage contains valid JSON that is not an array (null)', () => {
    localStorage.setItem(STORAGE_KEY, 'null');
    expect(sm.load()).toEqual([]);
  });
});

describe('StorageManager.load() — schema validation', () => {
  it('returns [] when an element is missing the id field', () => {
    const bad = [{ itemName: 'Lunch', amount: 5, category: 'Food', timestamp: 1 }];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bad));
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when an element has an empty-string id', () => {
    const bad = [makeTransaction({ id: '' })];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bad));
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when an element has amount: -5 (negative)', () => {
    const bad = [makeTransaction({ amount: -5 })];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bad));
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when an element has amount: 0', () => {
    const bad = [makeTransaction({ amount: 0 })];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bad));
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when an element has a non-finite amount (Infinity)', () => {
    // JSON.stringify turns Infinity to null, but we can simulate it with a custom payload
    const raw = '[{"id":"1","itemName":"X","amount":null,"category":"Food","timestamp":1}]';
    localStorage.setItem(STORAGE_KEY, raw);
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when an element has an invalid category', () => {
    const bad = [makeTransaction({ category: 'Clothing' })];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bad));
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when an element has a non-integer timestamp', () => {
    const bad = [makeTransaction({ timestamp: 1700000000000.5 })];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bad));
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when an element has a missing itemName', () => {
    const bad = [{ id: 'abc', amount: 5, category: 'Food', timestamp: 1 }];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bad));
    expect(sm.load()).toEqual([]);
  });

  it('returns [] when an element has an empty itemName', () => {
    const bad = [makeTransaction({ itemName: '' })];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bad));
    expect(sm.load()).toEqual([]);
  });

  it('discards the entire array when only one element (of many) is invalid', () => {
    const good = makeTransaction();
    const bad = makeTransaction({ amount: -1 });
    localStorage.setItem(STORAGE_KEY, JSON.stringify([good, bad]));
    expect(sm.load()).toEqual([]);
  });
});

describe('StorageManager.load() — valid data', () => {
  it('returns [] for a valid empty array', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    expect(sm.load()).toEqual([]);
  });

  it('returns the stored array for a valid 1-item array', () => {
    const t = makeTransaction({ id: 'fixed-id', timestamp: 1000 });
    localStorage.setItem(STORAGE_KEY, JSON.stringify([t]));
    const result = sm.load();
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(t);
  });

  it('returns all items for a valid multi-item array', () => {
    const items = [makeTransaction({ timestamp: 1000 }), makeTransaction({ timestamp: 2000 })];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    const result = sm.load();
    expect(result).toHaveLength(2);
  });

  it('loads all three valid categories', () => {
    const items = VALID_CATEGORIES.map((cat) => makeTransaction({ category: cat }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    expect(sm.load()).toHaveLength(3);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — add()
// ─────────────────────────────────────────────────────────────────────────────

describe('StorageManager.add()', () => {
  it('increases list length by 1', () => {
    const t = makeTransaction();
    sm.add(t);
    expect(sm.getAll()).toHaveLength(1);
  });

  it('increases list length from 2 to 3', () => {
    sm.add(makeTransaction());
    sm.add(makeTransaction());
    sm.add(makeTransaction());
    expect(sm.getAll()).toHaveLength(3);
  });

  it('writes the updated list to localStorage', () => {
    const t = makeTransaction({ id: 'abc-123' });
    sm.add(t);
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe('abc-123');
  });

  it('appended transaction is retrievable by id via getAll()', () => {
    const t = makeTransaction({ id: 'find-me' });
    sm.add(t);
    const found = sm.getAll().find((x) => x.id === 'find-me');
    expect(found).toBeDefined();
    expect(found.itemName).toBe(t.itemName);
  });

  it('re-throws when localStorage.setItem throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });
    try {
      expect(() => sm.add(makeTransaction())).toThrow();
    } finally {
      spy.mockRestore();
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — remove()
// ─────────────────────────────────────────────────────────────────────────────

describe('StorageManager.remove()', () => {
  it('decreases list length by 1', () => {
    const t = makeTransaction({ id: 'del-me' });
    sm.add(t);
    sm.remove('del-me');
    expect(sm.getAll()).toHaveLength(0);
  });

  it('removes the correct entry and leaves others intact', () => {
    const t1 = makeTransaction({ id: 'keep' });
    const t2 = makeTransaction({ id: 'remove' });
    sm.add(t1);
    sm.add(t2);
    sm.remove('remove');
    const all = sm.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe('keep');
  });

  it('persists the updated list to localStorage after removal', () => {
    const t1 = makeTransaction({ id: 'stay' });
    const t2 = makeTransaction({ id: 'go' });
    sm.add(t1);
    sm.add(t2);
    sm.remove('go');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe('stay');
  });

  it('is a no-op when id does not exist (list length unchanged)', () => {
    sm.add(makeTransaction({ id: 'exists' }));
    sm.remove('does-not-exist');
    expect(sm.getAll()).toHaveLength(1);
  });

  it('re-throws when localStorage.setItem throws', () => {
    const t = makeTransaction({ id: 'x' });
    sm.add(t);
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });
    try {
      expect(() => sm.remove('x')).toThrow();
    } finally {
      spy.mockRestore();
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — getAll()
// ─────────────────────────────────────────────────────────────────────────────

describe('StorageManager.getAll()', () => {
  it('returns the in-memory array reference (same object)', () => {
    const ref = sm.getAll();
    const t = makeTransaction();
    sm.add(t);
    // ref is the same array that was mutated — still reflects the addition
    expect(sm.getAll()).toHaveLength(1);
    expect(sm.getAll()).toBe(sm.getAll()); // same reference on repeated calls
  });

  it('returns [] before any transactions are added or loaded', () => {
    expect(sm.getAll()).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Property-based tests
// ─────────────────────────────────────────────────────────────────────────────

// Feature: expense-budget-visualizer, Property 1: Transaction Serialization Round-Trip
// For any list of 0–10,000 valid Transactions, serializing a Transaction list then
// deserializing the result SHALL produce a Transaction list where each Transaction
// has identical field values to the corresponding Transaction in the original list.
describe('PBT — Property 1: Transaction serialization round-trip', () => {
  it('serialize → deserialize preserves all Transaction fields', () => {
    fc.assert(
      fc.property(
        fc.array(arbitraryTransaction, { minLength: 0, maxLength: 10000 }),
        (transactions) => {
          // Serialize then parse (mirrors what StorageManager does internally)
          const serialized = JSON.stringify(transactions);
          const deserialized = JSON.parse(serialized);

          if (transactions.length !== deserialized.length) return false;
          return transactions.every((original, i) => {
            const restored = deserialized[i];
            return (
              original.id === restored.id &&
              original.itemName === restored.itemName &&
              original.amount === restored.amount &&
              original.category === restored.category &&
              original.timestamp === restored.timestamp
            );
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('load() after setItem round-trip restores identical transactions', () => {
    fc.assert(
      fc.property(
        fc.array(arbitraryTransaction, { minLength: 0, maxLength: 50 }),
        (transactions) => {
          // Use a fresh StorageManager per run
          const storage = makeStorageManager();
          localStorage.clear();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
          const loaded = storage.load();

          if (loaded.length !== transactions.length) return false;
          return transactions.every((original, i) => {
            const restored = loaded[i];
            return (
              original.id === restored.id &&
              original.itemName === restored.itemName &&
              original.amount === restored.amount &&
              original.category === restored.category &&
              original.timestamp === restored.timestamp
            );
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: expense-budget-visualizer, Property 4: Add Transaction Grows List by One
// For any valid transaction list and any valid transaction input, add() SHALL
// increase the length of the Transaction list by exactly one, and the new
// Transaction SHALL be retrievable by its id.
describe('PBT — Property 4: add() grows list by exactly one', () => {
  it('add() always increases list length by exactly 1', () => {
    fc.assert(
      fc.property(
        fc.array(arbitraryTransaction, { minLength: 0, maxLength: 100 }),
        arbitraryTransaction,
        (existingTransactions, newTransaction) => {
          const storage = makeStorageManager();
          localStorage.clear();
          // Seed with existing transactions
          if (existingTransactions.length > 0) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(existingTransactions));
            storage.load();
          }

          const before = storage.getAll().length;
          storage.add(newTransaction);
          const after = storage.getAll().length;

          return after === before + 1;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('add() makes the new transaction retrievable by its id', () => {
    fc.assert(
      fc.property(arbitraryTransaction, (newTransaction) => {
        const storage = makeStorageManager();
        localStorage.clear();
        storage.add(newTransaction);
        const found = storage.getAll().find((t) => t.id === newTransaction.id);
        return found !== undefined && found.id === newTransaction.id;
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: expense-budget-visualizer, Property 5: Delete Transaction Removes Exactly One Entry
// For any Transaction list containing at least one Transaction, remove(id) SHALL
// decrease the list length by exactly one, and no Transaction with that id
// SHALL remain in the list.
describe('PBT — Property 5: remove() removes exactly one entry', () => {
  it('remove() decreases list length by exactly 1', () => {
    fc.assert(
      fc.property(
        fc.array(arbitraryTransaction, { minLength: 1, maxLength: 100 }),
        fc.integer({ min: 0, max: 99 }),
        (transactions, indexSeed) => {
          const storage = makeStorageManager();
          localStorage.clear();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
          storage.load();

          const index = indexSeed % transactions.length;
          const targetId = transactions[index].id;
          const before = storage.getAll().length;
          storage.remove(targetId);
          const after = storage.getAll().length;

          return after === before - 1;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('remove() leaves no transaction with the deleted id in the list', () => {
    fc.assert(
      fc.property(
        fc.array(arbitraryTransaction, { minLength: 1, maxLength: 100 }),
        fc.integer({ min: 0, max: 99 }),
        (transactions, indexSeed) => {
          const storage = makeStorageManager();
          localStorage.clear();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
          storage.load();

          const index = indexSeed % transactions.length;
          const targetId = transactions[index].id;
          storage.remove(targetId);

          return !storage.getAll().some((t) => t.id === targetId);
        }
      ),
      { numRuns: 100 }
    );
  });
});
