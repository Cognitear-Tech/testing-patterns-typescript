/**
 * PATTERN: Dependency Injection for Testing
 *
 * Shows how to structure code for testability using DI.
 * Demonstrates various DI patterns and their testing approaches.
 */

// ============================================
// PATTERN 1: Constructor Injection
// ============================================
describe('Constructor Injection Pattern', () => {
  interface Logger {
    log(message: string): void;
    error(message: string, error?: Error): void;
  }

  interface MetricsService {
    recordLatency(operation: string, ms: number): void;
    incrementCounter(name: string): void;
  }

  class PaymentProcessor {
    constructor(
      private readonly logger: Logger,
      private readonly metrics: MetricsService,
    ) {}

    async processPayment(amount: number): Promise<{ success: boolean }> {
      const startTime = Date.now();
      this.logger.log(`Processing payment of $${amount}`);

      try {
        // Simulate payment processing
        if (amount <= 0) {
          throw new Error('Invalid amount');
        }

        this.metrics.recordLatency('payment', Date.now() - startTime);
        this.metrics.incrementCounter('payments_success');

        return { success: true };
      } catch (error) {
        this.logger.error('Payment failed', error as Error);
        this.metrics.incrementCounter('payments_failed');
        throw error;
      }
    }
  }

  test('processes payment successfully', async () => {
    // Create mock dependencies
    const mockLogger: Logger = {
      log: jest.fn(),
      error: jest.fn(),
    };

    const mockMetrics: MetricsService = {
      recordLatency: jest.fn(),
      incrementCounter: jest.fn(),
    };

    // Inject mocks
    const processor = new PaymentProcessor(mockLogger, mockMetrics);

    const result = await processor.processPayment(100);

    expect(result.success).toBe(true);
    expect(mockLogger.log).toHaveBeenCalledWith('Processing payment of $100');
    expect(mockMetrics.recordLatency).toHaveBeenCalledWith(
      'payment',
      expect.any(Number),
    );
    expect(mockMetrics.incrementCounter).toHaveBeenCalledWith('payments_success');
  });

  test('handles payment failure', async () => {
    const mockLogger: Logger = {
      log: jest.fn(),
      error: jest.fn(),
    };

    const mockMetrics: MetricsService = {
      recordLatency: jest.fn(),
      incrementCounter: jest.fn(),
    };

    const processor = new PaymentProcessor(mockLogger, mockMetrics);

    await expect(processor.processPayment(-10)).rejects.toThrow('Invalid amount');
    expect(mockLogger.error).toHaveBeenCalled();
    expect(mockMetrics.incrementCounter).toHaveBeenCalledWith('payments_failed');
  });
});

// ============================================
// PATTERN 2: Factory Function
// ============================================
describe('Factory Function Pattern', () => {
  interface Config {
    apiUrl: string;
    timeout: number;
  }

  interface HttpClient {
    get<T>(url: string): Promise<T>;
    post<T>(url: string, data: unknown): Promise<T>;
  }

  // Factory that creates a service with dependencies
  function createUserApi(config: Config, httpClient: HttpClient) {
    return {
      async getUser(id: string) {
        return httpClient.get<{ id: string; name: string }>(
          `${config.apiUrl}/users/${id}`,
        );
      },

      async createUser(data: { name: string }) {
        return httpClient.post<{ id: string; name: string }>(
          `${config.apiUrl}/users`,
          data,
        );
      },
    };
  }

  test('creates API with injected dependencies', async () => {
    const mockConfig: Config = {
      apiUrl: 'https://api.example.com',
      timeout: 5000,
    };

    const mockHttpClient: HttpClient = {
      get: jest.fn().mockResolvedValue({ id: '1', name: 'John' }),
      post: jest.fn().mockResolvedValue({ id: '2', name: 'Jane' }),
    };

    const userApi = createUserApi(mockConfig, mockHttpClient);

    const user = await userApi.getUser('1');

    expect(user).toEqual({ id: '1', name: 'John' });
    expect(mockHttpClient.get).toHaveBeenCalledWith(
      'https://api.example.com/users/1',
    );
  });
});

// ============================================
// PATTERN 3: Service Locator (with Container)
// ============================================
describe('Service Container Pattern', () => {
  // Simple service container
  class Container {
    private services = new Map<string, unknown>();

    register<T>(name: string, instance: T): void {
      this.services.set(name, instance);
    }

    resolve<T>(name: string): T {
      const service = this.services.get(name);
      if (!service) {
        throw new Error(`Service ${name} not registered`);
      }
      return service as T;
    }

    clear(): void {
      this.services.clear();
    }
  }

  interface CacheService {
    get(key: string): string | null;
    set(key: string, value: string): void;
  }

  class DataService {
    constructor(private container: Container) {}

    async getData(key: string): Promise<string> {
      const cache = this.container.resolve<CacheService>('cache');
      const cached = cache.get(key);

      if (cached) {
        return cached;
      }

      // Simulate fetching data
      const data = `data_for_${key}`;
      cache.set(key, data);
      return data;
    }
  }

  test('uses container to resolve dependencies', async () => {
    const container = new Container();

    const mockCache: CacheService = {
      get: jest.fn().mockReturnValue(null),
      set: jest.fn(),
    };

    container.register('cache', mockCache);

    const dataService = new DataService(container);
    const result = await dataService.getData('test-key');

    expect(result).toBe('data_for_test-key');
    expect(mockCache.get).toHaveBeenCalledWith('test-key');
    expect(mockCache.set).toHaveBeenCalledWith('test-key', 'data_for_test-key');
  });

  test('returns cached data when available', async () => {
    const container = new Container();

    const mockCache: CacheService = {
      get: jest.fn().mockReturnValue('cached_value'),
      set: jest.fn(),
    };

    container.register('cache', mockCache);

    const dataService = new DataService(container);
    const result = await dataService.getData('test-key');

    expect(result).toBe('cached_value');
    expect(mockCache.set).not.toHaveBeenCalled();
  });
});

// ============================================
// PATTERN 4: Higher-Order Functions
// ============================================
describe('Higher-Order Function Pattern', () => {
  type FetchFn = (url: string) => Promise<Response>;

  // HOF that adds retry logic
  function withRetry(
    fetchFn: FetchFn,
    maxRetries: number,
  ): FetchFn {
    return async (url: string) => {
      let lastError: Error | undefined;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          return await fetchFn(url);
        } catch (error) {
          lastError = error as Error;
        }
      }

      throw lastError;
    };
  }

  test('retries on failure', async () => {
    const mockFetch = jest.fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValue({ ok: true } as Response);

    const fetchWithRetry = withRetry(mockFetch, 3);

    const result = await fetchWithRetry('https://api.example.com/data');

    expect(result.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  test('throws after max retries', async () => {
    const mockFetch = jest.fn().mockRejectedValue(new Error('Always fails'));

    const fetchWithRetry = withRetry(mockFetch, 3);

    await expect(
      fetchWithRetry('https://api.example.com/data'),
    ).rejects.toThrow('Always fails');

    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});

// ============================================
// PATTERN 5: Partial Mocking
// ============================================
describe('Partial Mocking Pattern', () => {
  class AnalyticsService {
    track(event: string, properties: Record<string, unknown>): void {
      // Real implementation would send to analytics provider
      console.log('Tracking:', event, properties);
    }

    identify(userId: string, traits: Record<string, unknown>): void {
      // Real implementation
      console.log('Identifying:', userId, traits);
    }

    private getTimestamp(): number {
      return Date.now();
    }

    trackWithTimestamp(event: string): void {
      this.track(event, { timestamp: this.getTimestamp() });
    }
  }

  test('mock specific methods while keeping others', () => {
    const analytics = new AnalyticsService();

    // Spy on track method
    const trackSpy = jest.spyOn(analytics, 'track').mockImplementation();

    // Call method that uses track internally
    analytics.trackWithTimestamp('page_view');

    expect(trackSpy).toHaveBeenCalledWith(
      'page_view',
      expect.objectContaining({ timestamp: expect.any(Number) }),
    );
  });
});
