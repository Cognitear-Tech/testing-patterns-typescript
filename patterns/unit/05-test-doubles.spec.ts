/**
 * PATTERN: Test Doubles (Stubs, Spies, Fakes, and Dummies)
 *
 * Demonstrates different types of test doubles and when to use each:
 * - Dummy: Objects passed but never used
 * - Stub: Provides canned answers to calls
 * - Spy: Records information about how it was called
 * - Fake: Working implementation with shortcuts
 * - Mock: Pre-programmed with expectations
 */

import { User, UserRole, Order, OrderStatus, Product } from '../../src/types';
import { IUserRepository, IProductRepository, IOrderRepository } from '../../src/repositories';

describe('Test Doubles Pattern', () => {
  // ============================================
  // DUMMY OBJECTS
  // ============================================
  describe('Dummy Objects', () => {
    /**
     * Dummies are objects that are passed around but never actually used.
     * They just fill parameter lists.
     */

    interface Logger {
      log(message: string): void;
      error(message: string): void;
    }

    class ReportGenerator {
      constructor(
        private logger: Logger,
        private title: string,
      ) {}

      getTitle(): string {
        return this.title;
      }

      generate(data: string[]): string {
        this.logger.log('Generating report...');
        return `${this.title}\n${data.join('\n')}`;
      }
    }

    test('dummy logger when testing title getter', () => {
      // Dummy - we don't care about logger for this test
      const dummyLogger: Logger = {
        log: () => {},
        error: () => {},
      };

      const generator = new ReportGenerator(dummyLogger, 'Sales Report');

      // Logger is never used in this test
      expect(generator.getTitle()).toBe('Sales Report');
    });

    test('dummy with null object pattern', () => {
      // Null object pattern - a type-safe dummy
      const nullLogger: Logger = {
        log: jest.fn(),
        error: jest.fn(),
      };

      const generator = new ReportGenerator(nullLogger, 'Test');
      generator.getTitle();

      // Verify logger was never called
      expect(nullLogger.log).not.toHaveBeenCalled();
    });
  });

  // ============================================
  // STUBS
  // ============================================
  describe('Stubs', () => {
    /**
     * Stubs provide canned answers to calls made during the test.
     * They don't respond to anything outside what's programmed.
     */

    interface PricingService {
      getPrice(productId: string): Promise<number>;
      getDiscount(userId: string): Promise<number>;
    }

    class OrderCalculator {
      constructor(private pricingService: PricingService) {}

      async calculateTotal(
        productId: string,
        quantity: number,
        userId: string,
      ): Promise<number> {
        const price = await this.pricingService.getPrice(productId);
        const discount = await this.pricingService.getDiscount(userId);
        const subtotal = price * quantity;
        return subtotal * (1 - discount);
      }
    }

    test('stub pricing service with fixed values', async () => {
      // Stub - returns predetermined values
      const stubPricingService: PricingService = {
        getPrice: jest.fn().mockResolvedValue(100),
        getDiscount: jest.fn().mockResolvedValue(0.1), // 10% discount
      };

      const calculator = new OrderCalculator(stubPricingService);
      const total = await calculator.calculateTotal('prod-1', 2, 'user-1');

      // 2 * 100 = 200, minus 10% = 180
      expect(total).toBe(180);
    });

    test('stub with different values for different inputs', async () => {
      const stubPricingService: PricingService = {
        getPrice: jest.fn().mockImplementation((productId: string) => {
          const prices: Record<string, number> = {
            'prod-1': 50,
            'prod-2': 100,
            'prod-3': 150,
          };
          return Promise.resolve(prices[productId] ?? 0);
        }),
        getDiscount: jest.fn().mockResolvedValue(0),
      };

      const calculator = new OrderCalculator(stubPricingService);

      expect(await calculator.calculateTotal('prod-1', 1, 'user')).toBe(50);
      expect(await calculator.calculateTotal('prod-2', 1, 'user')).toBe(100);
      expect(await calculator.calculateTotal('prod-3', 1, 'user')).toBe(150);
    });

    test('stub with state - sequential return values', async () => {
      const stubPricingService: PricingService = {
        getPrice: jest.fn()
          .mockResolvedValueOnce(100)
          .mockResolvedValueOnce(200)
          .mockResolvedValue(300),
        getDiscount: jest.fn().mockResolvedValue(0),
      };

      const calculator = new OrderCalculator(stubPricingService);

      expect(await calculator.calculateTotal('any', 1, 'user')).toBe(100);
      expect(await calculator.calculateTotal('any', 1, 'user')).toBe(200);
      expect(await calculator.calculateTotal('any', 1, 'user')).toBe(300);
      expect(await calculator.calculateTotal('any', 1, 'user')).toBe(300);
    });

    test('stub that throws errors', async () => {
      const stubPricingService: PricingService = {
        getPrice: jest.fn().mockRejectedValue(new Error('Service unavailable')),
        getDiscount: jest.fn().mockResolvedValue(0),
      };

      const calculator = new OrderCalculator(stubPricingService);

      await expect(
        calculator.calculateTotal('prod-1', 1, 'user-1'),
      ).rejects.toThrow('Service unavailable');
    });
  });

  // ============================================
  // SPIES
  // ============================================
  describe('Spies', () => {
    /**
     * Spies record information about how they were called.
     * They can wrap real implementations or stand alone.
     */

    interface EventBus {
      publish(event: string, payload: unknown): void;
      subscribe(event: string, handler: (payload: unknown) => void): void;
    }

    class UserActivityTracker {
      constructor(private eventBus: EventBus) {}

      trackLogin(userId: string): void {
        this.eventBus.publish('user.login', {
          userId,
          timestamp: new Date().toISOString(),
        });
      }

      trackLogout(userId: string): void {
        this.eventBus.publish('user.logout', {
          userId,
          timestamp: new Date().toISOString(),
        });
      }

      trackPageView(userId: string, page: string): void {
        this.eventBus.publish('user.pageview', {
          userId,
          page,
          timestamp: new Date().toISOString(),
        });
      }
    }

    test('spy on event bus calls', () => {
      const spyEventBus: EventBus = {
        publish: jest.fn(),
        subscribe: jest.fn(),
      };

      const tracker = new UserActivityTracker(spyEventBus);

      tracker.trackLogin('user-123');
      tracker.trackPageView('user-123', '/dashboard');
      tracker.trackLogout('user-123');

      // Spy records all calls
      expect(spyEventBus.publish).toHaveBeenCalledTimes(3);

      // Verify call order
      expect(spyEventBus.publish).toHaveBeenNthCalledWith(
        1,
        'user.login',
        expect.objectContaining({ userId: 'user-123' }),
      );
      expect(spyEventBus.publish).toHaveBeenNthCalledWith(
        2,
        'user.pageview',
        expect.objectContaining({ userId: 'user-123', page: '/dashboard' }),
      );
      expect(spyEventBus.publish).toHaveBeenNthCalledWith(
        3,
        'user.logout',
        expect.objectContaining({ userId: 'user-123' }),
      );
    });

    test('spy wrapping real implementation', () => {
      const events: Array<{ event: string; payload: unknown }> = [];

      const realEventBus: EventBus = {
        publish: (event, payload) => {
          events.push({ event, payload });
        },
        subscribe: jest.fn(),
      };

      // Spy wraps the real implementation
      const publishSpy = jest.spyOn(realEventBus, 'publish');

      const tracker = new UserActivityTracker(realEventBus);
      tracker.trackLogin('user-123');

      // Spy tracks the call
      expect(publishSpy).toHaveBeenCalledTimes(1);

      // Real implementation also executed
      expect(events).toHaveLength(1);
      expect(events[0].event).toBe('user.login');
    });

    test('spy call arguments inspection', () => {
      const spyFn = jest.fn();

      spyFn({ id: 1, name: 'Alice' });
      spyFn({ id: 2, name: 'Bob' });

      // Access all call arguments
      const allArgs = spyFn.mock.calls.map(call => call[0]);
      expect(allArgs).toEqual([
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
      ]);

      // Find specific call
      const bobCall = spyFn.mock.calls.find(
        call => call[0].name === 'Bob',
      );
      expect(bobCall?.[0].id).toBe(2);
    });
  });

  // ============================================
  // FAKES
  // ============================================
  describe('Fakes', () => {
    /**
     * Fakes have working implementations but take shortcuts.
     * Example: In-memory database instead of real database.
     */

    // Fake User Repository - In-memory implementation
    class FakeUserRepository implements IUserRepository {
      private users: Map<string, User> = new Map();
      private idCounter = 0;

      async findById(id: string): Promise<User | null> {
        return this.users.get(id) ?? null;
      }

      async findByEmail(email: string): Promise<User | null> {
        for (const user of this.users.values()) {
          if (user.email === email) {
            return user;
          }
        }
        return null;
      }

      async findAll(): Promise<{ data: User[]; total: number; page: number; limit: number }> {
        const data = Array.from(this.users.values());
        return { data, total: data.length, page: 1, limit: data.length };
      }

      async create(data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
        this.idCounter++;
        const user: User = {
          id: `user-${this.idCounter}`,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        this.users.set(user.id, user);
        return user;
      }

      async update(id: string, data: Partial<User>): Promise<User | null> {
        const user = this.users.get(id);
        if (!user) return null;

        const updated = { ...user, ...data, updatedAt: new Date() };
        this.users.set(id, updated);
        return updated;
      }

      async delete(id: string): Promise<boolean> {
        return this.users.delete(id);
      }

      // Helper methods for testing
      seed(users: User[]): void {
        for (const user of users) {
          this.users.set(user.id, user);
        }
      }

      clear(): void {
        this.users.clear();
        this.idCounter = 0;
      }

      getAll(): User[] {
        return Array.from(this.users.values());
      }
    }

    test('fake repository for user operations', async () => {
      const fakeRepo = new FakeUserRepository();

      // Create user
      const user = await fakeRepo.create({
        email: 'test@example.com',
        name: 'Test User',
        role: UserRole.USER,
      });

      expect(user.id).toBeDefined();
      expect(user.email).toBe('test@example.com');

      // Find by ID
      const found = await fakeRepo.findById(user.id);
      expect(found).toEqual(user);

      // Find by email
      const foundByEmail = await fakeRepo.findByEmail('test@example.com');
      expect(foundByEmail).toEqual(user);

      // Update
      const updated = await fakeRepo.update(user.id, { name: 'Updated Name' });
      expect(updated?.name).toBe('Updated Name');

      // Delete
      const deleted = await fakeRepo.delete(user.id);
      expect(deleted).toBe(true);

      const notFound = await fakeRepo.findById(user.id);
      expect(notFound).toBeNull();
    });

    test('fake repository with seeded data', async () => {
      const fakeRepo = new FakeUserRepository();

      fakeRepo.seed([
        {
          id: 'user-1',
          email: 'alice@example.com',
          name: 'Alice',
          role: UserRole.ADMIN,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'user-2',
          email: 'bob@example.com',
          name: 'Bob',
          role: UserRole.USER,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const { data } = await fakeRepo.findAll();
      expect(data).toHaveLength(2);

      const alice = await fakeRepo.findByEmail('alice@example.com');
      expect(alice?.role).toBe(UserRole.ADMIN);
    });

    // Fake Cache with TTL simulation
    class FakeCache {
      private store: Map<string, { value: unknown; expiresAt: number }> = new Map();

      async get<T>(key: string): Promise<T | null> {
        const item = this.store.get(key);
        if (!item) return null;
        if (Date.now() > item.expiresAt) {
          this.store.delete(key);
          return null;
        }
        return item.value as T;
      }

      async set(key: string, value: unknown, ttlMs: number): Promise<void> {
        this.store.set(key, {
          value,
          expiresAt: Date.now() + ttlMs,
        });
      }

      async delete(key: string): Promise<boolean> {
        return this.store.delete(key);
      }

      // Test helper to simulate time passing
      expireAll(): void {
        for (const [key, item] of this.store) {
          this.store.set(key, { ...item, expiresAt: 0 });
        }
      }
    }

    test('fake cache with TTL behavior', async () => {
      const cache = new FakeCache();

      await cache.set('user:1', { name: 'Alice' }, 1000);

      // Should be cached
      const cached = await cache.get('user:1');
      expect(cached).toEqual({ name: 'Alice' });

      // Simulate expiration
      cache.expireAll();

      // Should be null after expiration
      const expired = await cache.get('user:1');
      expect(expired).toBeNull();
    });
  });

  // ============================================
  // MOCKS WITH EXPECTATIONS
  // ============================================
  describe('Mocks with Expectations', () => {
    /**
     * Mocks are pre-programmed with expectations.
     * The test fails if expectations aren't met.
     */

    interface NotificationService {
      sendEmail(to: string, subject: string, body: string): Promise<void>;
      sendSMS(to: string, message: string): Promise<void>;
    }

    class OrderProcessor {
      constructor(private notificationService: NotificationService) {}

      async processOrder(
        order: { id: string; userId: string; total: number },
        userEmail: string,
        userPhone?: string,
      ): Promise<void> {
        // Always send email
        await this.notificationService.sendEmail(
          userEmail,
          `Order ${order.id} Confirmed`,
          `Your order of $${order.total} has been confirmed.`,
        );

        // Only send SMS for large orders
        if (userPhone && order.total > 100) {
          await this.notificationService.sendSMS(
            userPhone,
            `Order ${order.id} confirmed: $${order.total}`,
          );
        }
      }
    }

    test('mock verifies email is sent for all orders', async () => {
      const mockNotificationService: NotificationService = {
        sendEmail: jest.fn().mockResolvedValue(undefined),
        sendSMS: jest.fn().mockResolvedValue(undefined),
      };

      const processor = new OrderProcessor(mockNotificationService);
      await processor.processOrder(
        { id: 'order-1', userId: 'user-1', total: 50 },
        'user@example.com',
      );

      // Expectation: email must be sent
      expect(mockNotificationService.sendEmail).toHaveBeenCalledTimes(1);
      expect(mockNotificationService.sendEmail).toHaveBeenCalledWith(
        'user@example.com',
        'Order order-1 Confirmed',
        expect.stringContaining('$50'),
      );

      // SMS should NOT be sent for small orders
      expect(mockNotificationService.sendSMS).not.toHaveBeenCalled();
    });

    test('mock verifies SMS is sent for large orders', async () => {
      const mockNotificationService: NotificationService = {
        sendEmail: jest.fn().mockResolvedValue(undefined),
        sendSMS: jest.fn().mockResolvedValue(undefined),
      };

      const processor = new OrderProcessor(mockNotificationService);
      await processor.processOrder(
        { id: 'order-2', userId: 'user-1', total: 200 },
        'user@example.com',
        '+1234567890',
      );

      // Both email and SMS should be sent
      expect(mockNotificationService.sendEmail).toHaveBeenCalledTimes(1);
      expect(mockNotificationService.sendSMS).toHaveBeenCalledTimes(1);
      expect(mockNotificationService.sendSMS).toHaveBeenCalledWith(
        '+1234567890',
        expect.stringContaining('$200'),
      );
    });

    test('strict mock verification with exact call counts', async () => {
      const mockNotificationService: NotificationService = {
        sendEmail: jest.fn().mockResolvedValue(undefined),
        sendSMS: jest.fn().mockResolvedValue(undefined),
      };

      const processor = new OrderProcessor(mockNotificationService);

      // Process multiple orders
      await processor.processOrder(
        { id: 'order-1', userId: 'user-1', total: 50 },
        'user1@example.com',
      );
      await processor.processOrder(
        { id: 'order-2', userId: 'user-2', total: 150 },
        'user2@example.com',
        '+0987654321',
      );

      // Strict expectations
      expect(mockNotificationService.sendEmail).toHaveBeenCalledTimes(2);
      expect(mockNotificationService.sendSMS).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================
  // COMPARING TEST DOUBLES
  // ============================================
  describe('Choosing the Right Test Double', () => {
    interface PaymentGateway {
      charge(amount: number, cardToken: string): Promise<{ transactionId: string }>;
      refund(transactionId: string, amount: number): Promise<boolean>;
    }

    class PaymentProcessor {
      constructor(private gateway: PaymentGateway) {}

      async processPayment(amount: number, cardToken: string): Promise<string> {
        if (amount <= 0) {
          throw new Error('Amount must be positive');
        }
        const result = await this.gateway.charge(amount, cardToken);
        return result.transactionId;
      }
    }

    test('STUB: when you only care about return values', async () => {
      // Use stub when testing what happens with the gateway response
      const stubGateway: PaymentGateway = {
        charge: jest.fn().mockResolvedValue({ transactionId: 'txn-123' }),
        refund: jest.fn().mockResolvedValue(true),
      };

      const processor = new PaymentProcessor(stubGateway);
      const txnId = await processor.processPayment(100, 'card-token');

      expect(txnId).toBe('txn-123');
    });

    test('SPY: when you need to verify interactions', async () => {
      // Use spy when you need to verify HOW gateway was called
      const spyGateway: PaymentGateway = {
        charge: jest.fn().mockResolvedValue({ transactionId: 'txn-123' }),
        refund: jest.fn().mockResolvedValue(true),
      };

      const processor = new PaymentProcessor(spyGateway);
      await processor.processPayment(99.99, 'card-token-abc');

      // Verify exact call arguments
      expect(spyGateway.charge).toHaveBeenCalledWith(99.99, 'card-token-abc');
    });

    test('MOCK: when you have specific expectations', async () => {
      // Use mock when you have strict expectations about calls
      const mockGateway: PaymentGateway = {
        charge: jest.fn().mockResolvedValue({ transactionId: 'txn-123' }),
        refund: jest.fn().mockResolvedValue(true),
      };

      const processor = new PaymentProcessor(mockGateway);
      await processor.processPayment(100, 'token');

      // Refund should NOT be called during normal payment
      expect(mockGateway.refund).not.toHaveBeenCalled();
      // Charge should be called exactly once
      expect(mockGateway.charge).toHaveBeenCalledTimes(1);
    });

    test('FAKE: when you need realistic behavior', async () => {
      // Fake gateway with realistic behavior
      class FakePaymentGateway implements PaymentGateway {
        private transactions: Map<string, number> = new Map();
        private txnCounter = 0;

        async charge(amount: number, _cardToken: string): Promise<{ transactionId: string }> {
          this.txnCounter++;
          const transactionId = `fake-txn-${this.txnCounter}`;
          this.transactions.set(transactionId, amount);
          return { transactionId };
        }

        async refund(transactionId: string, amount: number): Promise<boolean> {
          const originalAmount = this.transactions.get(transactionId);
          if (!originalAmount || amount > originalAmount) {
            return false;
          }
          this.transactions.set(transactionId, originalAmount - amount);
          return true;
        }

        // Test helpers
        getTransactionAmount(transactionId: string): number | undefined {
          return this.transactions.get(transactionId);
        }
      }

      const fakeGateway = new FakePaymentGateway();
      const processor = new PaymentProcessor(fakeGateway);

      const txnId = await processor.processPayment(100, 'token');
      expect(fakeGateway.getTransactionAmount(txnId)).toBe(100);

      // Can test refund logic with fake
      const refundResult = await fakeGateway.refund(txnId, 30);
      expect(refundResult).toBe(true);
      expect(fakeGateway.getTransactionAmount(txnId)).toBe(70);

      // Can't refund more than remaining
      const overRefund = await fakeGateway.refund(txnId, 100);
      expect(overRefund).toBe(false);
    });
  });
});
