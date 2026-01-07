/**
 * PATTERN: Basic Assertions
 *
 * Demonstrates fundamental Jest assertions and matchers.
 * These form the foundation of all unit tests.
 */

describe('Basic Assertions Pattern', () => {
  // ============================================
  // EQUALITY MATCHERS
  // ============================================
  describe('Equality Matchers', () => {
    test('toBe - strict equality (===)', () => {
      const value = 2 + 2;
      expect(value).toBe(4);

      // Works for primitives
      expect('hello').toBe('hello');
      expect(true).toBe(true);

      // Reference equality for objects (usually not what you want)
      const obj = { a: 1 };
      expect(obj).toBe(obj); // Same reference
    });

    test('toEqual - deep equality', () => {
      const obj1 = { name: 'John', nested: { age: 30 } };
      const obj2 = { name: 'John', nested: { age: 30 } };

      // Different references, but equal values
      expect(obj1).toEqual(obj2);

      // Arrays
      expect([1, 2, 3]).toEqual([1, 2, 3]);

      // Nested structures
      expect({ users: [{ id: 1 }] }).toEqual({ users: [{ id: 1 }] });
    });

    test('toStrictEqual - stricter deep equality', () => {
      // Checks for undefined properties
      expect({ a: 1, b: undefined }).not.toStrictEqual({ a: 1 });
      expect({ a: 1, b: undefined }).toEqual({ a: 1 }); // This passes with toEqual

      // Checks array sparseness
      const sparse = [, 1]; // sparse array with hole
      const dense = [undefined, 1];
      expect(sparse).not.toStrictEqual(dense);
    });
  });

  // ============================================
  // TRUTHINESS MATCHERS
  // ============================================
  describe('Truthiness Matchers', () => {
    test('toBeNull, toBeUndefined, toBeDefined', () => {
      const nullValue = null;
      const undefinedValue = undefined;
      const definedValue = 'hello';

      expect(nullValue).toBeNull();
      expect(undefinedValue).toBeUndefined();
      expect(definedValue).toBeDefined();
      expect(definedValue).not.toBeNull();
    });

    test('toBeTruthy, toBeFalsy', () => {
      // Truthy values
      expect(true).toBeTruthy();
      expect(1).toBeTruthy();
      expect('string').toBeTruthy();
      expect([]).toBeTruthy(); // Empty array is truthy!
      expect({}).toBeTruthy(); // Empty object is truthy!

      // Falsy values
      expect(false).toBeFalsy();
      expect(0).toBeFalsy();
      expect('').toBeFalsy();
      expect(null).toBeFalsy();
      expect(undefined).toBeFalsy();
      expect(NaN).toBeFalsy();
    });
  });

  // ============================================
  // NUMBER MATCHERS
  // ============================================
  describe('Number Matchers', () => {
    test('comparison matchers', () => {
      const value = 10;

      expect(value).toBeGreaterThan(9);
      expect(value).toBeGreaterThanOrEqual(10);
      expect(value).toBeLessThan(11);
      expect(value).toBeLessThanOrEqual(10);
    });

    test('toBeCloseTo - for floating point', () => {
      // Floating point math is imprecise
      expect(0.1 + 0.2).not.toBe(0.3); // Fails due to floating point
      expect(0.1 + 0.2).toBeCloseTo(0.3); // Use this instead

      // Specify precision (number of decimal places)
      expect(0.1 + 0.2).toBeCloseTo(0.3, 5);
    });

    test('toBeNaN', () => {
      expect(NaN).toBeNaN();
      expect(0 / 0).toBeNaN();
      expect(parseInt('not a number')).toBeNaN();
    });
  });

  // ============================================
  // STRING MATCHERS
  // ============================================
  describe('String Matchers', () => {
    test('toMatch - regex matching', () => {
      const email = 'user@example.com';

      expect(email).toMatch(/@/);
      expect(email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      expect(email).toMatch('example');
    });

    test('toContain - substring check', () => {
      const message = 'Hello, World!';

      expect(message).toContain('World');
      expect(message).not.toContain('world'); // Case sensitive
    });

    test('toHaveLength', () => {
      expect('hello').toHaveLength(5);
      expect([1, 2, 3]).toHaveLength(3);
      expect({ length: 10 }).toHaveLength(10);
    });
  });

  // ============================================
  // ARRAY/ITERABLE MATCHERS
  // ============================================
  describe('Array Matchers', () => {
    const users = ['Alice', 'Bob', 'Charlie'];

    test('toContain - array includes', () => {
      expect(users).toContain('Bob');
      expect(users).not.toContain('David');
    });

    test('toContainEqual - deep equality in array', () => {
      const objects = [{ id: 1 }, { id: 2 }, { id: 3 }];
      expect(objects).toContainEqual({ id: 2 });
    });

    test('toHaveLength', () => {
      expect(users).toHaveLength(3);
      expect([]).toHaveLength(0);
    });

    test('arrayContaining - partial array match', () => {
      expect(users).toEqual(expect.arrayContaining(['Bob', 'Alice']));
      expect(users).toEqual(expect.arrayContaining([])); // Any array contains empty
    });
  });

  // ============================================
  // OBJECT MATCHERS
  // ============================================
  describe('Object Matchers', () => {
    const user = {
      id: 1,
      name: 'John',
      email: 'john@example.com',
      profile: {
        age: 30,
        city: 'NYC',
      },
    };

    test('toHaveProperty', () => {
      expect(user).toHaveProperty('name');
      expect(user).toHaveProperty('name', 'John');
      expect(user).toHaveProperty('profile.age', 30); // Nested
      expect(user).toHaveProperty(['profile', 'city'], 'NYC'); // Array path
    });

    test('toMatchObject - partial object match', () => {
      expect(user).toMatchObject({
        name: 'John',
        profile: { age: 30 },
      });

      // Useful for checking subset of properties
      expect(user).toMatchObject({ id: 1 });
    });

    test('objectContaining - for nested expectations', () => {
      const response = {
        status: 200,
        data: {
          user: { id: 1, name: 'John', createdAt: new Date() },
        },
      };

      expect(response).toEqual({
        status: 200,
        data: {
          user: expect.objectContaining({
            id: 1,
            name: 'John',
          }),
        },
      });
    });
  });

  // ============================================
  // TYPE MATCHERS
  // ============================================
  describe('Type Matchers', () => {
    test('toBeInstanceOf', () => {
      const date = new Date();
      const error = new Error('test');

      expect(date).toBeInstanceOf(Date);
      expect(error).toBeInstanceOf(Error);
      expect([]).toBeInstanceOf(Array);
    });

    test('expect.any - type checking', () => {
      const user = {
        id: 1,
        name: 'John',
        createdAt: new Date(),
        callback: () => {},
      };

      expect(user).toEqual({
        id: expect.any(Number),
        name: expect.any(String),
        createdAt: expect.any(Date),
        callback: expect.any(Function),
      });
    });

    test('expect.anything - any non-null/undefined', () => {
      const config = { key: 'value', setting: 123 };

      expect(config).toEqual({
        key: expect.anything(),
        setting: expect.anything(),
      });
    });
  });

  // ============================================
  // NEGATION
  // ============================================
  describe('Negation with .not', () => {
    test('negating matchers', () => {
      expect(5).not.toBe(10);
      expect('hello').not.toContain('xyz');
      expect([1, 2]).not.toContain(3);
      expect({ a: 1 }).not.toHaveProperty('b');
    });
  });
});
