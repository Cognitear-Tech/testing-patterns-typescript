/**
 * PATTERN: Property-Based Testing
 *
 * Uses fast-check to generate random inputs and verify properties.
 * Finds edge cases that example-based tests might miss.
 */

import * as fc from 'fast-check';
import {
  paginate,
  calculateOrderTotal,
  validateEmail,
  validatePassword,
  sanitizeInput,
} from '../../src/utils';

describe('Property-Based Testing Pattern', () => {
  // ============================================
  // BASIC PROPERTIES
  // ============================================
  describe('Basic Property Testing', () => {
    test('addition is commutative', () => {
      fc.assert(
        fc.property(fc.integer(), fc.integer(), (a, b) => {
          expect(a + b).toBe(b + a);
        }),
      );
    });

    test('string concatenation length equals sum of lengths', () => {
      fc.assert(
        fc.property(fc.string(), fc.string(), (a, b) => {
          expect((a + b).length).toBe(a.length + b.length);
        }),
      );
    });

    test('array reverse is involutory (reversing twice returns original)', () => {
      fc.assert(
        fc.property(fc.array(fc.anything()), (arr) => {
          const reversed = [...arr].reverse().reverse();
          expect(reversed).toEqual(arr);
        }),
      );
    });
  });

  // ============================================
  // TESTING PAGINATION
  // ============================================
  describe('Pagination Properties', () => {
    test('paginated items never exceed limit', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer(), { minLength: 0, maxLength: 100 }),
          fc.integer({ min: 1, max: 50 }),
          fc.integer({ min: 1, max: 10 }),
          (items, page, limit) => {
            const result = paginate(items, { page, limit });
            expect(result.items.length).toBeLessThanOrEqual(limit);
          },
        ),
      );
    });

    test('total is always correct regardless of page/limit', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer()),
          fc.integer({ min: 1, max: 100 }),
          fc.integer({ min: 1, max: 100 }),
          (items, page, limit) => {
            const result = paginate(items, { page, limit });
            expect(result.total).toBe(items.length);
          },
        ),
      );
    });

    test('totalPages calculation is correct', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer()),
          fc.integer({ min: 1, max: 100 }),
          (items, limit) => {
            const result = paginate(items, { page: 1, limit });
            const expectedPages = Math.ceil(items.length / limit);
            expect(result.totalPages).toBe(expectedPages);
          },
        ),
      );
    });

    test('all items are eventually returned across pages', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 50 }),
          fc.integer({ min: 1, max: 10 }),
          (items, limit) => {
            const allPaginatedItems: number[] = [];
            const totalPages = Math.ceil(items.length / limit);

            for (let page = 1; page <= totalPages; page++) {
              const result = paginate(items, { page, limit });
              allPaginatedItems.push(...result.items);
            }

            expect(allPaginatedItems).toEqual(items);
          },
        ),
      );
    });
  });

  // ============================================
  // TESTING ORDER CALCULATIONS
  // ============================================
  describe('Order Total Calculation Properties', () => {
    test('total is always non-negative', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              quantity: fc.integer({ min: 0, max: 100 }),
              unitPrice: fc.float({ min: 0, max: 1000, noNaN: true }),
            }),
          ),
          (items) => {
            const total = calculateOrderTotal(items);
            expect(total).toBeGreaterThanOrEqual(0);
          },
        ),
      );
    });

    test('empty order has zero total', () => {
      const total = calculateOrderTotal([]);
      expect(total).toBe(0);
    });

    test('total scales linearly with quantity', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }),
          fc.float({ min: 0.01, max: 100, noNaN: true }),
          fc.integer({ min: 2, max: 10 }),
          (quantity, price, multiplier) => {
            const single = calculateOrderTotal([{ quantity, unitPrice: price }]);
            const multiple = calculateOrderTotal([
              { quantity: quantity * multiplier, unitPrice: price },
            ]);

            // Allow small floating point tolerance
            expect(multiple).toBeCloseTo(single * multiplier, 5);
          },
        ),
      );
    });
  });

  // ============================================
  // TESTING VALIDATORS
  // ============================================
  describe('Validator Properties', () => {
    test('valid emails pass validation', () => {
      fc.assert(
        fc.property(fc.emailAddress(), (email) => {
          expect(validateEmail(email)).toBe(true);
        }),
      );
    });

    test('strings without @ fail email validation', () => {
      fc.assert(
        fc.property(
          fc.string().filter((s) => !s.includes('@')),
          (notEmail) => {
            expect(validateEmail(notEmail)).toBe(false);
          },
        ),
      );
    });
  });

  // ============================================
  // TESTING SANITIZATION
  // ============================================
  describe('Input Sanitization Properties', () => {
    test('sanitized output never contains < or >', () => {
      fc.assert(
        fc.property(fc.string(), (input) => {
          const sanitized = sanitizeInput(input);
          expect(sanitized).not.toContain('<');
          expect(sanitized).not.toContain('>');
        }),
      );
    });

    test('sanitized output is never longer than 1000 characters', () => {
      fc.assert(
        fc.property(fc.string({ maxLength: 5000 }), (input) => {
          const sanitized = sanitizeInput(input);
          expect(sanitized.length).toBeLessThanOrEqual(1000);
        }),
      );
    });

    test('sanitized output has no leading/trailing whitespace', () => {
      fc.assert(
        fc.property(fc.string(), (input) => {
          const sanitized = sanitizeInput(input);
          expect(sanitized).toBe(sanitized.trim());
        }),
      );
    });

    test('idempotent: sanitizing twice equals sanitizing once', () => {
      fc.assert(
        fc.property(fc.string(), (input) => {
          const once = sanitizeInput(input);
          const twice = sanitizeInput(once);
          expect(once).toBe(twice);
        }),
      );
    });
  });

  // ============================================
  // CUSTOM ARBITRARIES
  // ============================================
  describe('Custom Arbitraries', () => {
    // Custom arbitrary for valid user data
    const validUser = fc.record({
      email: fc.emailAddress(),
      name: fc.string({ minLength: 2, maxLength: 50 }),
      age: fc.integer({ min: 18, max: 120 }),
    });

    test('user data with custom arbitrary', () => {
      fc.assert(
        fc.property(validUser, (user) => {
          expect(user.email).toContain('@');
          expect(user.name.length).toBeGreaterThanOrEqual(2);
          expect(user.age).toBeGreaterThanOrEqual(18);
        }),
      );
    });

    // Custom arbitrary for order items
    const validOrderItem = fc.record({
      productId: fc.uuid(),
      quantity: fc.integer({ min: 1, max: 99 }),
      unitPrice: fc.float({ min: 0.01, max: 9999.99, noNaN: true }),
    });

    test('order item calculations', () => {
      fc.assert(
        fc.property(validOrderItem, (item) => {
          const total = item.quantity * item.unitPrice;
          expect(total).toBeGreaterThan(0);
          expect(total).toBeLessThan(1000000); // Reasonable upper bound
        }),
      );
    });
  });

  // ============================================
  // SHRINKING DEMONSTRATION
  // ============================================
  describe('Shrinking (Finding Minimal Failing Case)', () => {
    // This test demonstrates how fast-check finds minimal failing cases
    test.skip('demonstrates shrinking (intentionally failing test)', () => {
      // Uncomment to see shrinking in action
      // fc.assert(
      //   fc.property(fc.array(fc.integer()), (arr) => {
      //     // This will fail for arrays with length > 5
      //     // fast-check will shrink to find minimal failing case: [0, 0, 0, 0, 0, 0]
      //     return arr.length <= 5;
      //   }),
      // );
    });
  });
});
