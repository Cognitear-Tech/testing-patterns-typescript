/**
 * PATTERN: Error Handling Testing
 *
 * Demonstrates patterns for testing error handling:
 * - Testing thrown exceptions
 * - Testing async error handling
 * - Testing error recovery
 * - Testing error messages and types
 * - Testing validation errors
 */

import {
  AppError,
  NotFoundError,
  ValidationError,
  UnauthorizedError,
  ConflictError,
  ExternalServiceError,
} from '../../src/errors';

describe('Error Handling Testing Pattern', () => {
  // ============================================
  // TESTING THROWN EXCEPTIONS
  // ============================================
  describe('Testing Thrown Exceptions', () => {
    function divide(a: number, b: number): number {
      if (b === 0) {
        throw new Error('Division by zero');
      }
      return a / b;
    }

    test('expect function to throw', () => {
      expect(() => divide(10, 0)).toThrow();
    });

    test('expect specific error message', () => {
      expect(() => divide(10, 0)).toThrow('Division by zero');
    });

    test('expect error message matching pattern', () => {
      expect(() => divide(10, 0)).toThrow(/division/i);
    });

    test('expect specific error type', () => {
      function throwCustomError(): void {
        throw new ValidationError('Invalid input');
      }

      expect(() => throwCustomError()).toThrow(ValidationError);
    });

    test('expect function NOT to throw', () => {
      expect(() => divide(10, 2)).not.toThrow();
    });

    test('capture and inspect thrown error', () => {
      let thrownError: Error | undefined;

      try {
        divide(10, 0);
      } catch (error) {
        thrownError = error as Error;
      }

      expect(thrownError).toBeDefined();
      expect(thrownError?.message).toBe('Division by zero');
    });
  });

  // ============================================
  // TESTING ASYNC ERRORS
  // ============================================
  describe('Testing Async Errors', () => {
    async function fetchUser(id: string): Promise<{ id: string; name: string }> {
      if (!id) {
        throw new ValidationError('User ID is required');
      }
      if (id === 'not-found') {
        throw new NotFoundError('User', id);
      }
      return { id, name: 'Test User' };
    }

    test('async function rejects', async () => {
      await expect(fetchUser('')).rejects.toThrow();
    });

    test('async function rejects with specific error', async () => {
      await expect(fetchUser('')).rejects.toThrow(ValidationError);
    });

    test('async function rejects with message', async () => {
      await expect(fetchUser('')).rejects.toThrow('User ID is required');
    });

    test('async function rejects with NotFoundError', async () => {
      await expect(fetchUser('not-found')).rejects.toThrow(NotFoundError);
    });

    test('inspect rejected error properties', async () => {
      try {
        await fetchUser('not-found');
        fail('Should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(NotFoundError);
        if (error instanceof NotFoundError) {
          expect(error.statusCode).toBe(404);
          expect(error.code).toBe('NOT_FOUND');
        }
      }
    });

    test('using rejects.toMatchObject for error inspection', async () => {
      await expect(fetchUser('not-found')).rejects.toMatchObject({
        message: expect.stringContaining('not-found'),
        statusCode: 404,
      });
    });
  });

  // ============================================
  // TESTING CUSTOM ERROR CLASSES
  // ============================================
  describe('Testing Custom Error Classes', () => {
    test('AppError has correct properties', () => {
      const error = new AppError('Something went wrong', 'CUSTOM_ERROR', 500);

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Something went wrong');
      expect(error.code).toBe('CUSTOM_ERROR');
      expect(error.statusCode).toBe(500);
      expect(error.name).toBe('AppError');
    });

    test('NotFoundError has correct defaults', () => {
      const error = new NotFoundError('User', 'user-123');

      expect(error.statusCode).toBe(404);
      expect(error.code).toBe('NOT_FOUND');
      expect(error.message).toContain('User');
      expect(error.message).toContain('user-123');
    });

    test('ValidationError includes details', () => {
      const error = new ValidationError('Invalid input', {
        field: 'email',
        reason: 'Invalid format',
      });

      expect(error.statusCode).toBe(400);
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details).toEqual({
        field: 'email',
        reason: 'Invalid format',
      });
    });

    test('error inheritance chain', () => {
      const error = new ConflictError('Resource already exists');

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(AppError);
      expect(error).toBeInstanceOf(ConflictError);
      expect(error.statusCode).toBe(409);
    });
  });

  // ============================================
  // TESTING ERROR RECOVERY
  // ============================================
  describe('Testing Error Recovery', () => {
    interface ApiClient {
      fetch<T>(url: string): Promise<T>;
    }

    class ResilientService {
      constructor(
        private apiClient: ApiClient,
        private maxRetries: number = 3,
      ) {}

      async fetchWithRetry<T>(url: string): Promise<T> {
        let lastError: Error | undefined;

        for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
          try {
            return await this.apiClient.fetch<T>(url);
          } catch (error) {
            lastError = error as Error;
            if (attempt === this.maxRetries) {
              break;
            }
          }
        }

        throw new ExternalServiceError(
          `Failed after ${this.maxRetries} attempts: ${lastError?.message}`,
        );
      }

      async fetchWithFallback<T>(url: string, fallbackUrl: string): Promise<T> {
        try {
          return await this.apiClient.fetch<T>(url);
        } catch {
          return await this.apiClient.fetch<T>(fallbackUrl);
        }
      }
    }

    test('successful fetch on first try', async () => {
      const mockClient: ApiClient = {
        fetch: jest.fn().mockResolvedValue({ data: 'success' }),
      };

      const service = new ResilientService(mockClient);
      const result = await service.fetchWithRetry('/api/data');

      expect(result).toEqual({ data: 'success' });
      expect(mockClient.fetch).toHaveBeenCalledTimes(1);
    });

    test('successful fetch after retries', async () => {
      const mockClient: ApiClient = {
        fetch: jest.fn()
          .mockRejectedValueOnce(new Error('Network error'))
          .mockRejectedValueOnce(new Error('Network error'))
          .mockResolvedValue({ data: 'success' }),
      };

      const service = new ResilientService(mockClient);
      const result = await service.fetchWithRetry('/api/data');

      expect(result).toEqual({ data: 'success' });
      expect(mockClient.fetch).toHaveBeenCalledTimes(3);
    });

    test('throws after max retries exceeded', async () => {
      const mockClient: ApiClient = {
        fetch: jest.fn().mockRejectedValue(new Error('Network error')),
      };

      const service = new ResilientService(mockClient, 3);

      await expect(service.fetchWithRetry('/api/data')).rejects.toThrow(
        ExternalServiceError,
      );
      await expect(service.fetchWithRetry('/api/data')).rejects.toThrow(
        /Failed after 3 attempts/,
      );
      expect(mockClient.fetch).toHaveBeenCalledTimes(6); // 3 + 3
    });

    test('fallback is used when primary fails', async () => {
      const mockClient: ApiClient = {
        fetch: jest.fn().mockImplementation((url: string) => {
          if (url === '/primary') {
            return Promise.reject(new Error('Primary unavailable'));
          }
          return Promise.resolve({ data: 'fallback' });
        }),
      };

      const service = new ResilientService(mockClient);
      const result = await service.fetchWithFallback('/primary', '/fallback');

      expect(result).toEqual({ data: 'fallback' });
      expect(mockClient.fetch).toHaveBeenCalledWith('/primary');
      expect(mockClient.fetch).toHaveBeenCalledWith('/fallback');
    });
  });

  // ============================================
  // TESTING VALIDATION ERRORS
  // ============================================
  describe('Testing Validation Errors', () => {
    interface ValidationResult {
      isValid: boolean;
      errors: string[];
    }

    function validateUser(user: {
      email?: string;
      name?: string;
      age?: number;
    }): ValidationResult {
      const errors: string[] = [];

      if (!user.email) {
        errors.push('Email is required');
      } else if (!user.email.includes('@')) {
        errors.push('Email must be valid');
      }

      if (!user.name) {
        errors.push('Name is required');
      } else if (user.name.length < 2) {
        errors.push('Name must be at least 2 characters');
      }

      if (user.age !== undefined && user.age < 0) {
        errors.push('Age must be positive');
      }

      return {
        isValid: errors.length === 0,
        errors,
      };
    }

    test('valid user passes validation', () => {
      const result = validateUser({
        email: 'test@example.com',
        name: 'John',
        age: 25,
      });

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('missing email fails validation', () => {
      const result = validateUser({ name: 'John' });

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Email is required');
    });

    test('invalid email fails validation', () => {
      const result = validateUser({
        email: 'invalid-email',
        name: 'John',
      });

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Email must be valid');
    });

    test('multiple validation errors', () => {
      const result = validateUser({});

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(2);
      expect(result.errors).toEqual(
        expect.arrayContaining(['Email is required', 'Name is required']),
      );
    });

    test('validation error details', () => {
      const result = validateUser({
        email: 'bad',
        name: 'A',
        age: -5,
      });

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Email must be valid');
      expect(result.errors).toContain('Name must be at least 2 characters');
      expect(result.errors).toContain('Age must be positive');
    });
  });

  // ============================================
  // TESTING ERROR BOUNDARIES
  // ============================================
  describe('Testing Error Boundaries', () => {
    type ErrorHandler = (error: Error) => { handled: boolean; fallback?: unknown };

    class SafeExecutor {
      private errorHandlers: ErrorHandler[] = [];

      registerHandler(handler: ErrorHandler): void {
        this.errorHandlers.push(handler);
      }

      async execute<T>(fn: () => Promise<T>, defaultValue: T): Promise<T> {
        try {
          return await fn();
        } catch (error) {
          for (const handler of this.errorHandlers) {
            const result = handler(error as Error);
            if (result.handled) {
              return (result.fallback as T) ?? defaultValue;
            }
          }
          return defaultValue;
        }
      }
    }

    test('successful execution returns result', async () => {
      const executor = new SafeExecutor();
      const result = await executor.execute(
        async () => 'success',
        'default',
      );

      expect(result).toBe('success');
    });

    test('error returns default value', async () => {
      const executor = new SafeExecutor();
      const result = await executor.execute(
        async () => {
          throw new Error('Failed');
        },
        'default',
      );

      expect(result).toBe('default');
    });

    test('error handler provides fallback', async () => {
      const executor = new SafeExecutor();
      const handler = jest.fn().mockReturnValue({
        handled: true,
        fallback: 'handled-fallback',
      });

      executor.registerHandler(handler);

      const result = await executor.execute(
        async () => {
          throw new Error('Test error');
        },
        'default',
      );

      expect(result).toBe('handled-fallback');
      expect(handler).toHaveBeenCalled();
    });

    test('unhandled error falls through to default', async () => {
      const executor = new SafeExecutor();
      const handler = jest.fn().mockReturnValue({ handled: false });

      executor.registerHandler(handler);

      const result = await executor.execute(
        async () => {
          throw new Error('Test error');
        },
        'final-default',
      );

      expect(result).toBe('final-default');
    });

    test('multiple handlers in chain', async () => {
      const executor = new SafeExecutor();

      const notFoundHandler = jest.fn().mockImplementation((error: Error) => {
        if (error instanceof NotFoundError) {
          return { handled: true, fallback: null };
        }
        return { handled: false };
      });

      const validationHandler = jest.fn().mockImplementation((error: Error) => {
        if (error instanceof ValidationError) {
          return { handled: true, fallback: { errors: ['invalid'] } };
        }
        return { handled: false };
      });

      executor.registerHandler(notFoundHandler);
      executor.registerHandler(validationHandler);

      // NotFoundError handled by first handler
      const result1 = await executor.execute(
        async () => {
          throw new NotFoundError('User', '123');
        },
        'default',
      );
      expect(result1).toBeNull();

      // ValidationError handled by second handler
      const result2 = await executor.execute(
        async () => {
          throw new ValidationError('Invalid');
        },
        'default',
      );
      expect(result2).toEqual({ errors: ['invalid'] });
    });
  });

  // ============================================
  // TESTING ERROR LOGGING
  // ============================================
  describe('Testing Error Logging', () => {
    interface Logger {
      error(message: string, meta?: Record<string, unknown>): void;
      warn(message: string, meta?: Record<string, unknown>): void;
    }

    class ErrorReporter {
      constructor(private logger: Logger) {}

      report(error: Error): void {
        if (error instanceof AppError) {
          this.logger.error(error.message, {
            code: error.code,
            statusCode: error.statusCode,
            stack: error.stack,
          });
        } else {
          this.logger.error('Unexpected error', {
            message: error.message,
            name: error.name,
            stack: error.stack,
          });
        }
      }

      reportWithContext(error: Error, context: Record<string, unknown>): void {
        this.logger.error(error.message, {
          ...context,
          errorType: error.constructor.name,
        });
      }
    }

    test('logs AppError with structured metadata', () => {
      const mockLogger: Logger = {
        error: jest.fn(),
        warn: jest.fn(),
      };

      const reporter = new ErrorReporter(mockLogger);
      const error = new NotFoundError('User', 'user-123');

      reporter.report(error);

      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining('user-123'),
        expect.objectContaining({
          code: 'NOT_FOUND',
          statusCode: 404,
        }),
      );
    });

    test('logs unexpected errors differently', () => {
      const mockLogger: Logger = {
        error: jest.fn(),
        warn: jest.fn(),
      };

      const reporter = new ErrorReporter(mockLogger);
      const error = new Error('Something unexpected');

      reporter.report(error);

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Unexpected error',
        expect.objectContaining({
          message: 'Something unexpected',
          name: 'Error',
        }),
      );
    });

    test('includes context in error log', () => {
      const mockLogger: Logger = {
        error: jest.fn(),
        warn: jest.fn(),
      };

      const reporter = new ErrorReporter(mockLogger);
      const error = new Error('Request failed');

      reporter.reportWithContext(error, {
        userId: 'user-123',
        requestId: 'req-456',
        endpoint: '/api/users',
      });

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Request failed',
        expect.objectContaining({
          userId: 'user-123',
          requestId: 'req-456',
          endpoint: '/api/users',
          errorType: 'Error',
        }),
      );
    });
  });
});
