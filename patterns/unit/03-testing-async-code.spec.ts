/**
 * PATTERN: Testing Async Code
 *
 * Demonstrates patterns for testing:
 * - Promises
 * - async/await
 * - Callbacks
 * - Timers
 * - Event-driven code
 */

import { delay, retry } from '../../src/utils';

describe('Testing Async Code Pattern', () => {
  // ============================================
  // PROMISES
  // ============================================
  describe('Testing Promises', () => {
    const fetchUser = (id: number): Promise<{ id: number; name: string }> => {
      return new Promise((resolve, reject) => {
        if (id <= 0) {
          reject(new Error('Invalid user ID'));
        } else {
          resolve({ id, name: `User ${id}` });
        }
      });
    };

    test('using .resolves', async () => {
      await expect(fetchUser(1)).resolves.toEqual({ id: 1, name: 'User 1' });
    });

    test('using .rejects', async () => {
      await expect(fetchUser(-1)).rejects.toThrow('Invalid user ID');
    });

    test('using async/await', async () => {
      const user = await fetchUser(1);
      expect(user).toEqual({ id: 1, name: 'User 1' });
    });

    test('testing rejection with async/await', async () => {
      try {
        await fetchUser(-1);
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Invalid user ID');
      }
    });

    test('alternative: expect().rejects pattern', async () => {
      await expect(fetchUser(-1)).rejects.toMatchObject({
        message: 'Invalid user ID',
      });
    });
  });

  // ============================================
  // ASYNC/AWAIT WITH MOCKS
  // ============================================
  describe('Async with Mocked Dependencies', () => {
    interface ApiClient {
      get<T>(url: string): Promise<T>;
      post<T>(url: string, data: unknown): Promise<T>;
    }

    class UserRepository {
      constructor(private api: ApiClient) {}

      async findById(id: string) {
        return this.api.get<{ id: string; name: string }>(`/users/${id}`);
      }

      async create(data: { name: string }) {
        return this.api.post<{ id: string; name: string }>('/users', data);
      }
    }

    test('mock async dependency', async () => {
      const mockApi: ApiClient = {
        get: jest.fn().mockResolvedValue({ id: '1', name: 'John' }),
        post: jest.fn().mockResolvedValue({ id: '2', name: 'Jane' }),
      };

      const repo = new UserRepository(mockApi);

      const user = await repo.findById('1');

      expect(user).toEqual({ id: '1', name: 'John' });
      expect(mockApi.get).toHaveBeenCalledWith('/users/1');
    });

    test('mock async failure', async () => {
      const mockApi: ApiClient = {
        get: jest.fn().mockRejectedValue(new Error('Network error')),
        post: jest.fn(),
      };

      const repo = new UserRepository(mockApi);

      await expect(repo.findById('1')).rejects.toThrow('Network error');
    });

    test('mock different responses sequentially', async () => {
      const mockApi: ApiClient = {
        get: jest.fn()
          .mockResolvedValueOnce({ id: '1', name: 'First' })
          .mockResolvedValueOnce({ id: '2', name: 'Second' })
          .mockRejectedValueOnce(new Error('Not found')),
        post: jest.fn(),
      };

      const repo = new UserRepository(mockApi);

      expect(await repo.findById('1')).toEqual({ id: '1', name: 'First' });
      expect(await repo.findById('2')).toEqual({ id: '2', name: 'Second' });
      await expect(repo.findById('3')).rejects.toThrow('Not found');
    });
  });

  // ============================================
  // TESTING TIMERS
  // ============================================
  describe('Testing Timers', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('setTimeout with fake timers', () => {
      const callback = jest.fn();

      setTimeout(callback, 1000);

      expect(callback).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1000);

      expect(callback).toHaveBeenCalledTimes(1);
    });

    test('setInterval with fake timers', () => {
      const callback = jest.fn();

      setInterval(callback, 1000);

      jest.advanceTimersByTime(3500);

      expect(callback).toHaveBeenCalledTimes(3);
    });

    test('runAllTimers', () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();

      setTimeout(callback1, 1000);
      setTimeout(callback2, 5000);

      jest.runAllTimers();

      expect(callback1).toHaveBeenCalled();
      expect(callback2).toHaveBeenCalled();
    });

    test('testing debounce', () => {
      const actualFn = jest.fn();

      // Simple debounce implementation
      const debounce = (fn: () => void, ms: number) => {
        let timeoutId: NodeJS.Timeout;
        return () => {
          clearTimeout(timeoutId);
          timeoutId = setTimeout(fn, ms);
        };
      };

      const debouncedFn = debounce(actualFn, 500);

      // Call multiple times rapidly
      debouncedFn();
      debouncedFn();
      debouncedFn();

      expect(actualFn).not.toHaveBeenCalled();

      jest.advanceTimersByTime(500);

      expect(actualFn).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================
  // TESTING RETRY LOGIC
  // ============================================
  describe('Testing Retry Logic', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('retry succeeds on first attempt', async () => {
      const mockFn = jest.fn().mockResolvedValue('success');

      const resultPromise = retry(mockFn, { maxRetries: 3 });
      jest.runAllTimers();
      const result = await resultPromise;

      expect(result).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    test('retry succeeds after failures', async () => {
      const mockFn = jest.fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockRejectedValueOnce(new Error('Fail 2'))
        .mockResolvedValue('success');

      const resultPromise = retry(mockFn, { maxRetries: 3, delayMs: 100 });

      // Advance timers for retries
      await jest.advanceTimersByTimeAsync(100); // First retry
      await jest.advanceTimersByTimeAsync(200); // Second retry

      const result = await resultPromise;

      expect(result).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    test('retry exhausts all attempts', async () => {
      const mockFn = jest.fn().mockRejectedValue(new Error('Always fails'));

      const resultPromise = retry(mockFn, { maxRetries: 3, delayMs: 100 });

      // Advance through all retries
      await jest.advanceTimersByTimeAsync(100);
      await jest.advanceTimersByTimeAsync(200);
      await jest.advanceTimersByTimeAsync(300);

      await expect(resultPromise).rejects.toThrow('Always fails');
      expect(mockFn).toHaveBeenCalledTimes(3);
    });
  });

  // ============================================
  // TESTING CONCURRENT OPERATIONS
  // ============================================
  describe('Testing Concurrent Operations', () => {
    test('Promise.all', async () => {
      const fetchA = jest.fn().mockResolvedValue('A');
      const fetchB = jest.fn().mockResolvedValue('B');
      const fetchC = jest.fn().mockResolvedValue('C');

      const results = await Promise.all([fetchA(), fetchB(), fetchC()]);

      expect(results).toEqual(['A', 'B', 'C']);
      expect(fetchA).toHaveBeenCalled();
      expect(fetchB).toHaveBeenCalled();
      expect(fetchC).toHaveBeenCalled();
    });

    test('Promise.allSettled', async () => {
      const fetchSuccess = jest.fn().mockResolvedValue('success');
      const fetchFailure = jest.fn().mockRejectedValue(new Error('failed'));

      const results = await Promise.allSettled([
        fetchSuccess(),
        fetchFailure(),
      ]);

      expect(results[0]).toEqual({ status: 'fulfilled', value: 'success' });
      expect(results[1]).toEqual({
        status: 'rejected',
        reason: expect.any(Error),
      });
    });

    test('Promise.race', async () => {
      jest.useRealTimers(); // Need real timers for this test

      const slow = new Promise((resolve) =>
        setTimeout(() => resolve('slow'), 100),
      );
      const fast = new Promise((resolve) =>
        setTimeout(() => resolve('fast'), 10),
      );

      const result = await Promise.race([slow, fast]);

      expect(result).toBe('fast');
    });
  });

  // ============================================
  // WAITING FOR CONDITIONS
  // ============================================
  describe('Waiting for Conditions', () => {
    // Helper to wait for condition
    const waitFor = async (
      condition: () => boolean,
      timeout = 1000,
      interval = 50,
    ): Promise<void> => {
      const startTime = Date.now();
      while (!condition()) {
        if (Date.now() - startTime > timeout) {
          throw new Error('Timeout waiting for condition');
        }
        await new Promise((resolve) => setTimeout(resolve, interval));
      }
    };

    test('wait for state change', async () => {
      let state = 'initial';

      // Simulate async state change
      setTimeout(() => {
        state = 'updated';
      }, 50);

      await waitFor(() => state === 'updated', 1000, 10);

      expect(state).toBe('updated');
    });
  });
});
