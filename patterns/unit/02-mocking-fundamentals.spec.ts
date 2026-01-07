/**
 * PATTERN: Mocking Fundamentals
 *
 * Demonstrates Jest mocking capabilities:
 * - jest.fn() for creating mock functions
 * - jest.spyOn() for spying on methods
 * - Manual mocks
 * - Mock implementations
 */

describe('Mocking Fundamentals Pattern', () => {
  // ============================================
  // MOCK FUNCTIONS (jest.fn)
  // ============================================
  describe('Mock Functions', () => {
    test('basic mock function', () => {
      const mockFn = jest.fn();

      mockFn('arg1', 'arg2');
      mockFn('arg3');

      // Check if called
      expect(mockFn).toHaveBeenCalled();
      expect(mockFn).toHaveBeenCalledTimes(2);
      expect(mockFn).toHaveBeenCalledWith('arg1', 'arg2');
      expect(mockFn).toHaveBeenLastCalledWith('arg3');
    });

    test('mock function with return value', () => {
      const mockFn = jest.fn().mockReturnValue(42);

      expect(mockFn()).toBe(42);
      expect(mockFn()).toBe(42); // Returns same value every time
    });

    test('mock function with different return values', () => {
      const mockFn = jest.fn()
        .mockReturnValueOnce(1)
        .mockReturnValueOnce(2)
        .mockReturnValue(999); // Default after once values

      expect(mockFn()).toBe(1);
      expect(mockFn()).toBe(2);
      expect(mockFn()).toBe(999);
      expect(mockFn()).toBe(999);
    });

    test('mock function with implementation', () => {
      const mockFn = jest.fn((x: number, y: number) => x + y);

      expect(mockFn(2, 3)).toBe(5);
      expect(mockFn(10, 20)).toBe(30);

      // Still tracks calls
      expect(mockFn).toHaveBeenCalledTimes(2);
    });

    test('mock function with async return', async () => {
      const mockFn = jest.fn().mockResolvedValue({ id: 1, name: 'Test' });

      const result = await mockFn();

      expect(result).toEqual({ id: 1, name: 'Test' });
    });

    test('mock function with async rejection', async () => {
      const mockFn = jest.fn().mockRejectedValue(new Error('Async error'));

      await expect(mockFn()).rejects.toThrow('Async error');
    });

    test('accessing mock call information', () => {
      const mockFn = jest.fn();

      mockFn('first', 1);
      mockFn('second', 2);

      // Access all calls
      expect(mockFn.mock.calls).toEqual([
        ['first', 1],
        ['second', 2],
      ]);

      // Access specific call
      expect(mockFn.mock.calls[0]).toEqual(['first', 1]);

      // Access return values
      mockFn.mockReturnValue('result');
      mockFn();
      expect(mockFn.mock.results[2]).toEqual({
        type: 'return',
        value: 'result',
      });
    });
  });

  // ============================================
  // SPY ON (jest.spyOn)
  // ============================================
  describe('Spying on Methods', () => {
    const calculator = {
      add: (a: number, b: number) => a + b,
      multiply: (a: number, b: number) => a * b,
      divide: (a: number, b: number) => {
        if (b === 0) throw new Error('Division by zero');
        return a / b;
      },
    };

    test('spy on method without changing implementation', () => {
      const spy = jest.spyOn(calculator, 'add');

      const result = calculator.add(2, 3);

      expect(result).toBe(5); // Original implementation
      expect(spy).toHaveBeenCalledWith(2, 3);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    test('spy with mock implementation', () => {
      const spy = jest.spyOn(calculator, 'multiply').mockImplementation(() => 999);

      const result = calculator.multiply(2, 3);

      expect(result).toBe(999); // Mocked
      expect(spy).toHaveBeenCalledWith(2, 3);
    });

    test('spy and restore original', () => {
      const spy = jest.spyOn(calculator, 'add').mockReturnValue(100);

      expect(calculator.add(1, 1)).toBe(100);

      spy.mockRestore(); // Restore original

      expect(calculator.add(1, 1)).toBe(2);
    });

    test('spy on console methods', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      console.log('test message');

      expect(consoleSpy).toHaveBeenCalledWith('test message');

      consoleSpy.mockRestore();
    });
  });

  // ============================================
  // MOCKING CLASSES
  // ============================================
  describe('Mocking Classes', () => {
    class EmailService {
      send(to: string, subject: string, body: string): Promise<boolean> {
        // Real implementation would send email
        return Promise.resolve(true);
      }

      validate(email: string): boolean {
        return email.includes('@');
      }
    }

    test('mock class instance methods', () => {
      const emailService = new EmailService();
      const sendSpy = jest.spyOn(emailService, 'send').mockResolvedValue(true);

      // Use the mocked service
      emailService.send('test@example.com', 'Subject', 'Body');

      expect(sendSpy).toHaveBeenCalledWith(
        'test@example.com',
        'Subject',
        'Body',
      );
    });

    test('mock entire class', () => {
      const MockEmailService = jest.fn().mockImplementation(() => ({
        send: jest.fn().mockResolvedValue(true),
        validate: jest.fn().mockReturnValue(true),
      }));

      const mockInstance = new MockEmailService();

      expect(mockInstance.validate('anything')).toBe(true);
      expect(mockInstance.send).toBeDefined();
    });
  });

  // ============================================
  // MOCK MODULES
  // ============================================
  describe('Module Mocking Patterns', () => {
    // In real tests, you'd use:
    // jest.mock('../path/to/module')

    test('partial module mock pattern', () => {
      // Simulating partial mock of a module
      const originalModule = {
        helperA: () => 'real A',
        helperB: () => 'real B',
        helperC: () => 'real C',
      };

      // Create partial mock
      const mockedModule = {
        ...originalModule,
        helperB: jest.fn().mockReturnValue('mocked B'),
      };

      expect(mockedModule.helperA()).toBe('real A');
      expect(mockedModule.helperB()).toBe('mocked B');
      expect(mockedModule.helperC()).toBe('real C');
    });
  });

  // ============================================
  // MOCK MATCHERS
  // ============================================
  describe('Mock-Specific Matchers', () => {
    test('toHaveBeenNthCalledWith', () => {
      const mockFn = jest.fn();

      mockFn('first');
      mockFn('second');
      mockFn('third');

      expect(mockFn).toHaveBeenNthCalledWith(1, 'first');
      expect(mockFn).toHaveBeenNthCalledWith(2, 'second');
      expect(mockFn).toHaveBeenNthCalledWith(3, 'third');
    });

    test('toHaveReturned', () => {
      const mockFn = jest.fn().mockReturnValue('result');

      mockFn();
      mockFn();

      expect(mockFn).toHaveReturned();
      expect(mockFn).toHaveReturnedTimes(2);
      expect(mockFn).toHaveReturnedWith('result');
    });

    test('partial argument matching', () => {
      const mockFn = jest.fn();

      mockFn({
        id: 1,
        name: 'John',
        email: 'john@example.com',
        createdAt: new Date(),
      });

      // Match only relevant properties
      expect(mockFn).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          name: 'John',
        }),
      );
    });
  });

  // ============================================
  // CLEARING AND RESETTING MOCKS
  // ============================================
  describe('Mock Lifecycle', () => {
    const mockFn = jest.fn();

    beforeEach(() => {
      mockFn.mockClear(); // Clear call history, keep implementation
    });

    test('mockClear - clears calls only', () => {
      mockFn.mockReturnValue('value');
      mockFn();

      expect(mockFn).toHaveBeenCalledTimes(1);

      mockFn.mockClear();

      expect(mockFn).not.toHaveBeenCalled();
      expect(mockFn()).toBe('value'); // Implementation preserved
    });

    test('mockReset - clears calls and implementation', () => {
      mockFn.mockReturnValue('value');
      mockFn();

      mockFn.mockReset();

      expect(mockFn).not.toHaveBeenCalled();
      expect(mockFn()).toBeUndefined(); // Implementation reset
    });

    test('mockRestore - for spies, restores original', () => {
      const obj = { method: () => 'original' };
      const spy = jest.spyOn(obj, 'method').mockReturnValue('mocked');

      expect(obj.method()).toBe('mocked');

      spy.mockRestore();

      expect(obj.method()).toBe('original');
    });
  });
});
