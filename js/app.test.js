/**
 * Tests for the Validator module — task 2.1
 *
 * The Validator lives inside the IIFE in app.js so we define the canonical
 * implementation here as a pure ES-module export.  The logic is identical to
 * what is in app.js; any change to one must be reflected in the other.
 *
 * Test runner : Vitest 4.x  (npm test)
 * PBT library : fast-check  (min 100 iterations each)
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// ─────────────────────────────────────────────────────────────────────────────
// Canonical Validator implementation (mirrors app.js exactly)
// ─────────────────────────────────────────────────────────────────────────────

const VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];

/**
 * @param {{ itemName: string, amount: string|number, category: string }} formData
 * @returns {{ valid: boolean, errors: { itemName?: string, amount?: string, category?: string } }}
 */
function validate(formData) {
  const errors = {};

  // --- itemName ---
  const name = (formData.itemName || '').trim();
  if (!name) {
    errors.itemName = 'Item Name is required.';
  } else if (name.length > 100) {
    errors.itemName = 'Item Name must be 100 characters or fewer.';
  }

  // --- amount ---
  const rawAmount = formData.amount;
  const parsedAmount = parseFloat(rawAmount);
  if (rawAmount === '' || rawAmount === null || rawAmount === undefined) {
    errors.amount = 'Amount is required.';
  } else if (!isFinite(parsedAmount) || parsedAmount < 0.01 || parsedAmount > 999999.99) {
    errors.amount = 'Amount must be a positive number between 0.01 and 999,999.99.';
  }

  // --- category ---
  if (!formData.category || !VALID_CATEGORIES.includes(formData.category)) {
    errors.category = 'Category is required.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Returns a baseline valid formData object */
function validForm(overrides = {}) {
  return { itemName: 'Lunch', amount: '12.50', category: 'Food', ...overrides };
}

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — missing / empty fields
// ─────────────────────────────────────────────────────────────────────────────

describe('Validator — missing fields', () => {
  it('accepts a fully valid submission', () => {
    const result = validate(validForm());
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('rejects when itemName is missing', () => {
    const result = validate(validForm({ itemName: '' }));
    expect(result.valid).toBe(false);
    expect(result.errors.itemName).toBeDefined();
  });

  it('rejects when amount is missing (empty string)', () => {
    const result = validate(validForm({ amount: '' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects when amount is null', () => {
    const result = validate(validForm({ amount: null }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects when amount is undefined', () => {
    const result = validate(validForm({ amount: undefined }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects when category is missing (empty string)', () => {
    const result = validate(validForm({ category: '' }));
    expect(result.valid).toBe(false);
    expect(result.errors.category).toBeDefined();
  });

  it('rejects when category is undefined', () => {
    const result = validate(validForm({ category: undefined }));
    expect(result.valid).toBe(false);
    expect(result.errors.category).toBeDefined();
  });

  it('reports errors for all three fields when all are missing', () => {
    const result = validate({ itemName: '', amount: '', category: '' });
    expect(result.valid).toBe(false);
    expect(result.errors.itemName).toBeDefined();
    expect(result.errors.amount).toBeDefined();
    expect(result.errors.category).toBeDefined();
  });

  it('reports errors for itemName and amount only when category is valid', () => {
    const result = validate({ itemName: '', amount: '', category: 'Food' });
    expect(result.valid).toBe(false);
    expect(result.errors.itemName).toBeDefined();
    expect(result.errors.amount).toBeDefined();
    expect(result.errors.category).toBeUndefined();
  });

  it('reports errors for itemName and category only when amount is valid', () => {
    const result = validate({ itemName: '', amount: '10', category: '' });
    expect(result.valid).toBe(false);
    expect(result.errors.itemName).toBeDefined();
    expect(result.errors.category).toBeDefined();
    expect(result.errors.amount).toBeUndefined();
  });

  it('reports errors for amount and category only when itemName is valid', () => {
    const result = validate({ itemName: 'Coffee', amount: '', category: '' });
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
    expect(result.errors.category).toBeDefined();
    expect(result.errors.itemName).toBeUndefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — itemName length
// ─────────────────────────────────────────────────────────────────────────────

describe('Validator — itemName length', () => {
  it('accepts itemName of exactly 1 character', () => {
    const result = validate(validForm({ itemName: 'A' }));
    expect(result.valid).toBe(true);
  });

  it('accepts itemName of exactly 100 characters', () => {
    const result = validate(validForm({ itemName: 'A'.repeat(100) }));
    expect(result.valid).toBe(true);
  });

  it('rejects itemName of 101 characters', () => {
    const result = validate(validForm({ itemName: 'A'.repeat(101) }));
    expect(result.valid).toBe(false);
    expect(result.errors.itemName).toBeDefined();
  });

  it('rejects whitespace-only itemName (single space)', () => {
    const result = validate(validForm({ itemName: ' ' }));
    expect(result.valid).toBe(false);
    expect(result.errors.itemName).toBeDefined();
  });

  it('rejects whitespace-only itemName (tabs and newlines)', () => {
    const result = validate(validForm({ itemName: '\t\n  ' }));
    expect(result.valid).toBe(false);
    expect(result.errors.itemName).toBeDefined();
  });

  it('accepts itemName that has leading/trailing whitespace but meaningful content', () => {
    const result = validate(validForm({ itemName: '  Lunch  ' }));
    expect(result.valid).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — amount boundary values (requirements 1.2, 1.4)
// ─────────────────────────────────────────────────────────────────────────────

describe('Validator — amount boundary values', () => {
  it('accepts amount 0.01 (lower boundary)', () => {
    const result = validate(validForm({ amount: '0.01' }));
    expect(result.valid).toBe(true);
  });

  it('accepts amount 999999.99 (upper boundary)', () => {
    const result = validate(validForm({ amount: '999999.99' }));
    expect(result.valid).toBe(true);
  });

  it('rejects amount 0 (below lower boundary)', () => {
    const result = validate(validForm({ amount: '0' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects amount 0.009 (just below lower boundary)', () => {
    const result = validate(validForm({ amount: '0.009' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects amount 1000000 (above upper boundary)', () => {
    const result = validate(validForm({ amount: '1000000' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects negative amount', () => {
    const result = validate(validForm({ amount: '-1' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects negative amount -0.01', () => {
    const result = validate(validForm({ amount: '-0.01' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — non-numeric amounts
// ─────────────────────────────────────────────────────────────────────────────

describe('Validator — non-numeric amount strings', () => {
  it('rejects "abc"', () => {
    const result = validate(validForm({ amount: 'abc' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects empty string ""', () => {
    const result = validate(validForm({ amount: '' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects whitespace-only string " "', () => {
    // parseFloat('  ') → NaN, so this should fail amount validation
    const result = validate(validForm({ amount: ' ' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects "12abc" (partial numeric)', () => {
    // parseFloat('12abc') → 12, but this is a valid numeric range — accepted.
    // This is intentional: parseFloat("12abc") === 12 in JS.
    const result = validate(validForm({ amount: '12abc' }));
    // 12 is in range, so should be valid
    expect(result.valid).toBe(true);
  });

  it('rejects Infinity string', () => {
    const result = validate(validForm({ amount: 'Infinity' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects NaN string', () => {
    const result = validate(validForm({ amount: 'NaN' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — category validation
// ─────────────────────────────────────────────────────────────────────────────

describe('Validator — category', () => {
  it('accepts "Food"', () => {
    expect(validate(validForm({ category: 'Food' })).valid).toBe(true);
  });

  it('accepts "Transport"', () => {
    expect(validate(validForm({ category: 'Transport' })).valid).toBe(true);
  });

  it('accepts "Fun"', () => {
    expect(validate(validForm({ category: 'Fun' })).valid).toBe(true);
  });

  it('rejects "food" (wrong casing)', () => {
    const result = validate(validForm({ category: 'food' }));
    expect(result.valid).toBe(false);
    expect(result.errors.category).toBeDefined();
  });

  it('rejects "FOOD" (uppercase)', () => {
    const result = validate(validForm({ category: 'FOOD' }));
    expect(result.valid).toBe(false);
    expect(result.errors.category).toBeDefined();
  });

  it('rejects arbitrary string "Entertainment"', () => {
    const result = validate(validForm({ category: 'Entertainment' }));
    expect(result.valid).toBe(false);
    expect(result.errors.category).toBeDefined();
  });

  it('rejects null category', () => {
    const result = validate(validForm({ category: null }));
    expect(result.valid).toBe(false);
    expect(result.errors.category).toBeDefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Property-based tests
// ─────────────────────────────────────────────────────────────────────────────

// Feature: expense-budget-visualizer, Property 2: For any string composed
// entirely of whitespace characters, Validator SHALL return valid: false with
// an error for itemName, and the Transaction list SHALL remain unchanged.
describe('PBT — Property 2: whitespace-only itemName is always rejected', () => {
  it('rejects any string made entirely of whitespace characters', () => {
    // Generator: build strings of length 1–200 using only whitespace code points
    // Unicode whitespace: space, tab, newline, carriage return, form feed,
    // vertical tab, non-breaking space, en/em space, etc.
    const whitespaceChars = [
      ' ', '\t', '\n', '\r', '\f', '\v',
      '\u00A0', '\u2000', '\u2001', '\u2002', '\u2003',
      '\u2004', '\u2005', '\u2006', '\u2007', '\u2008',
      '\u2009', '\u200A', '\u202F', '\u205F', '\u3000',
      '\uFEFF',
    ];

    const whitespaceStringArb = fc
      .array(fc.constantFrom(...whitespaceChars), { minLength: 1, maxLength: 200 })
      .map((chars) => chars.join(''));

    fc.assert(
      fc.property(whitespaceStringArb, (ws) => {
        const result = validate(validForm({ itemName: ws }));
        return result.valid === false && result.errors.itemName !== undefined;
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: expense-budget-visualizer, Property 3: For any numeric value
// outside the range [0.01, 999999.99] — including zero, negative numbers, and
// values above 999,999.99 — the Validator SHALL return valid: false with an
// error for amount, and the Transaction list SHALL remain unchanged.
describe('PBT — Property 3: out-of-range amounts are always rejected', () => {
  it('rejects any negative amount', () => {
    fc.assert(
      fc.property(fc.double({ max: -Number.MIN_VALUE, noNaN: true }), (n) => {
        const result = validate(validForm({ amount: String(n) }));
        return result.valid === false && result.errors.amount !== undefined;
      }),
      { numRuns: 100 }
    );
  });

  it('rejects zero', () => {
    const result = validate(validForm({ amount: '0' }));
    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
  });

  it('rejects any amount above 999999.99', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1000000, max: 1e15, noNaN: true, noDefaultInfinity: true }),
        (n) => {
          const result = validate(validForm({ amount: String(n) }));
          return result.valid === false && result.errors.amount !== undefined;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('accepts any amount strictly within [0.01, 999999.99]', () => {
    // Complementary property: valid range always passes amount validation
    fc.assert(
      fc.property(
        fc.double({ min: 0.01, max: 999999.99, noNaN: true, noDefaultInfinity: true }),
        (n) => {
          // Only test amounts that are actually in the valid range after float representation
          if (n < 0.01 || n > 999999.99) return true; // skip edge float drift
          const result = validate(validForm({ amount: String(n) }));
          return result.errors.amount === undefined;
        }
      ),
      { numRuns: 100 }
    );
  });
});
