/**
 * PATTERN: Repository Integration Testing
 *
 * Tests repository implementations against real (in-memory) data stores.
 * Demonstrates testing CRUD operations and complex queries.
 */

import { InMemoryUserRepository, InMemoryOrderRepository } from '../../src/repositories';
import { UserRole, OrderStatus } from '../../src/types';
import {
  createUser,
  createOrder,
  createOrderItem,
  resetFactories,
} from '../fixtures';

describe('Repository Integration Testing Pattern', () => {
  beforeEach(() => {
    resetFactories();
  });

  describe('InMemoryUserRepository', () => {
    let repository: InMemoryUserRepository;

    beforeEach(() => {
      repository = new InMemoryUserRepository();
    });

    afterEach(() => {
      repository.clear();
    });

    // ============================================
    // CRUD OPERATIONS
    // ============================================
    describe('CRUD Operations', () => {
      test('create() generates ID and timestamps', async () => {
        const userData = {
          email: 'test@example.com',
          name: 'Test User',
          role: UserRole.USER,
        };

        const created = await repository.create(userData);

        expect(created.id).toBeDefined();
        expect(created.email).toBe('test@example.com');
        expect(created.createdAt).toBeInstanceOf(Date);
        expect(created.updatedAt).toBeInstanceOf(Date);
      });

      test('findById() returns user when exists', async () => {
        const created = await repository.create({
          email: 'test@example.com',
          name: 'Test User',
          role: UserRole.USER,
        });

        const found = await repository.findById(created.id);

        expect(found).toEqual(created);
      });

      test('findById() returns null when not exists', async () => {
        const found = await repository.findById('nonexistent');

        expect(found).toBeNull();
      });

      test('findByEmail() returns user when exists', async () => {
        const created = await repository.create({
          email: 'test@example.com',
          name: 'Test User',
          role: UserRole.USER,
        });

        const found = await repository.findByEmail('test@example.com');

        expect(found).toEqual(created);
      });

      test('findByEmail() returns null when not exists', async () => {
        const found = await repository.findByEmail('nonexistent@example.com');

        expect(found).toBeNull();
      });

      test('update() modifies user and updates timestamp', async () => {
        const created = await repository.create({
          email: 'test@example.com',
          name: 'Original Name',
          role: UserRole.USER,
        });
        const originalUpdatedAt = created.updatedAt;

        // Small delay to ensure different timestamp
        await new Promise((r) => setTimeout(r, 10));

        const updated = await repository.update(created.id, {
          name: 'New Name',
        });

        expect(updated?.name).toBe('New Name');
        expect(updated?.email).toBe('test@example.com'); // Unchanged
        expect(updated?.updatedAt.getTime()).toBeGreaterThan(
          originalUpdatedAt.getTime(),
        );
      });

      test('update() returns null when user not exists', async () => {
        const result = await repository.update('nonexistent', {
          name: 'New Name',
        });

        expect(result).toBeNull();
      });

      test('delete() removes user and returns true', async () => {
        const created = await repository.create({
          email: 'test@example.com',
          name: 'Test User',
          role: UserRole.USER,
        });

        const deleted = await repository.delete(created.id);

        expect(deleted).toBe(true);
        expect(await repository.findById(created.id)).toBeNull();
      });

      test('delete() returns false when user not exists', async () => {
        const deleted = await repository.delete('nonexistent');

        expect(deleted).toBe(false);
      });
    });

    // ============================================
    // PAGINATION
    // ============================================
    describe('Pagination', () => {
      beforeEach(async () => {
        // Seed 25 users
        for (let i = 1; i <= 25; i++) {
          await repository.create({
            email: `user${i}@example.com`,
            name: `User ${i}`,
            role: UserRole.USER,
          });
        }
      });

      test('returns correct page of results', async () => {
        const page1 = await repository.findAll({ page: 1, limit: 10 });
        const page2 = await repository.findAll({ page: 2, limit: 10 });
        const page3 = await repository.findAll({ page: 3, limit: 10 });

        expect(page1.items).toHaveLength(10);
        expect(page2.items).toHaveLength(10);
        expect(page3.items).toHaveLength(5);
      });

      test('returns correct pagination metadata', async () => {
        const result = await repository.findAll({ page: 2, limit: 10 });

        expect(result.page).toBe(2);
        expect(result.limit).toBe(10);
        expect(result.total).toBe(25);
        expect(result.totalPages).toBe(3);
      });

      test('returns empty for page beyond range', async () => {
        const result = await repository.findAll({ page: 10, limit: 10 });

        expect(result.items).toHaveLength(0);
        expect(result.total).toBe(25);
      });
    });

    // ============================================
    // SEEDING FOR TESTS
    // ============================================
    describe('Test Seeding', () => {
      test('seed() populates repository with test data', async () => {
        const users = [
          createUser({ id: 'user-1', email: 'user1@example.com' }),
          createUser({ id: 'user-2', email: 'user2@example.com' }),
        ];

        repository.seed(users);

        const found1 = await repository.findById('user-1');
        const found2 = await repository.findById('user-2');

        expect(found1?.email).toBe('user1@example.com');
        expect(found2?.email).toBe('user2@example.com');
      });

      test('clear() removes all data', async () => {
        repository.seed([createUser(), createUser()]);

        repository.clear();

        const result = await repository.findAll({ page: 1, limit: 10 });
        expect(result.total).toBe(0);
      });
    });
  });

  // ============================================
  // ORDER REPOSITORY
  // ============================================
  describe('InMemoryOrderRepository', () => {
    let repository: InMemoryOrderRepository;

    beforeEach(() => {
      repository = new InMemoryOrderRepository();
    });

    afterEach(() => {
      repository.clear();
    });

    describe('Order-specific queries', () => {
      test('findByUserId() returns only user orders', async () => {
        const user1Orders = [
          createOrder({ userId: 'user-1' }),
          createOrder({ userId: 'user-1' }),
        ];
        const user2Orders = [createOrder({ userId: 'user-2' })];

        repository.seed([...user1Orders, ...user2Orders]);

        const result = await repository.findByUserId('user-1', {
          page: 1,
          limit: 10,
        });

        expect(result.items).toHaveLength(2);
        expect(result.items.every((o) => o.userId === 'user-1')).toBe(true);
      });

      test('handles empty results gracefully', async () => {
        const result = await repository.findByUserId('user-1', {
          page: 1,
          limit: 10,
        });

        expect(result.items).toHaveLength(0);
        expect(result.total).toBe(0);
        expect(result.totalPages).toBe(0);
      });
    });

    describe('Order status transitions', () => {
      test('can update order status', async () => {
        const order = createOrder({ status: OrderStatus.PENDING });
        repository.seed([order]);

        const updated = await repository.update(order.id, {
          status: OrderStatus.CONFIRMED,
        });

        expect(updated?.status).toBe(OrderStatus.CONFIRMED);
      });
    });

    describe('Order calculations', () => {
      test('preserves order total on creation', async () => {
        const items = [
          createOrderItem({ quantity: 2, unitPrice: 10 }),
          createOrderItem({ quantity: 3, unitPrice: 20 }),
        ];
        const expectedTotal = 2 * 10 + 3 * 20;

        const order = await repository.create({
          userId: 'user-1',
          items,
          status: OrderStatus.PENDING,
          total: expectedTotal,
        });

        expect(order.total).toBe(expectedTotal);
      });
    });
  });
});
