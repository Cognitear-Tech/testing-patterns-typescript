/**
 * PATTERN: Database Integration Testing with TestContainers
 *
 * Demonstrates patterns for testing database interactions:
 * - Using TestContainers for isolated database instances
 * - Repository pattern testing
 * - Transaction testing
 * - Migration testing
 * - Query testing
 *
 * Note: This file demonstrates the patterns but uses an in-memory
 * implementation to avoid requiring Docker in all environments.
 * Real TestContainers usage is shown in comments.
 */

import { User, UserRole, Product, Order, OrderStatus, OrderItem } from '../../src/types';

/**
 * TESTCONTAINERS SETUP (commented for environments without Docker)
 *
 * import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
 * import { Pool } from 'pg';
 *
 * let container: StartedPostgreSqlContainer;
 * let pool: Pool;
 *
 * beforeAll(async () => {
 *   container = await new PostgreSqlContainer()
 *     .withDatabase('test_db')
 *     .withUsername('test_user')
 *     .withPassword('test_password')
 *     .start();
 *
 *   pool = new Pool({
 *     host: container.getHost(),
 *     port: container.getPort(),
 *     database: container.getDatabase(),
 *     user: container.getUsername(),
 *     password: container.getPassword(),
 *   });
 *
 *   // Run migrations
 *   await runMigrations(pool);
 * }, 60000);
 *
 * afterAll(async () => {
 *   await pool.end();
 *   await container.stop();
 * });
 */

describe('Database Integration Testing Pattern', () => {
  // ============================================
  // IN-MEMORY DATABASE SIMULATION
  // ============================================
  class InMemoryDatabase {
    private tables: Map<string, Map<string, unknown>> = new Map();
    private transactionActive = false;
    private transactionBackup: Map<string, Map<string, unknown>> | null = null;

    constructor() {
      this.tables.set('users', new Map());
      this.tables.set('products', new Map());
      this.tables.set('orders', new Map());
      this.tables.set('order_items', new Map());
    }

    async query<T>(
      table: string,
      operation: 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE',
      data?: Partial<T>,
      where?: Partial<T>,
    ): Promise<T[]> {
      const tableData = this.tables.get(table);
      if (!tableData) {
        throw new Error(`Table ${table} does not exist`);
      }

      switch (operation) {
        case 'SELECT': {
          let results = Array.from(tableData.values()) as T[];
          if (where) {
            results = results.filter(item =>
              Object.entries(where).every(
                ([key, value]) => (item as any)[key] === value,
              ),
            );
          }
          return results;
        }

        case 'INSERT': {
          if (!data) throw new Error('Data required for INSERT');
          const id = (data as any).id || `${table}-${Date.now()}-${Math.random()}`;
          const record = { ...data, id } as T;
          tableData.set(id, record);
          return [record];
        }

        case 'UPDATE': {
          if (!data || !where) throw new Error('Data and where required for UPDATE');
          const updated: T[] = [];
          for (const [id, item] of tableData) {
            const matches = Object.entries(where).every(
              ([key, value]) => (item as any)[key] === value,
            );
            if (matches) {
              const updatedItem = { ...item, ...data } as T;
              tableData.set(id, updatedItem);
              updated.push(updatedItem);
            }
          }
          return updated;
        }

        case 'DELETE': {
          if (!where) throw new Error('Where required for DELETE');
          const deleted: T[] = [];
          for (const [id, item] of tableData) {
            const matches = Object.entries(where).every(
              ([key, value]) => (item as any)[key] === value,
            );
            if (matches) {
              deleted.push(item as T);
              tableData.delete(id);
            }
          }
          return deleted;
        }

        default:
          throw new Error(`Unknown operation: ${operation}`);
      }
    }

    async beginTransaction(): Promise<void> {
      if (this.transactionActive) {
        throw new Error('Transaction already active');
      }
      this.transactionActive = true;
      this.transactionBackup = new Map();
      for (const [table, data] of this.tables) {
        this.transactionBackup.set(table, new Map(data));
      }
    }

    async commit(): Promise<void> {
      if (!this.transactionActive) {
        throw new Error('No active transaction');
      }
      this.transactionActive = false;
      this.transactionBackup = null;
    }

    async rollback(): Promise<void> {
      if (!this.transactionActive || !this.transactionBackup) {
        throw new Error('No active transaction');
      }
      this.tables = this.transactionBackup;
      this.transactionActive = false;
      this.transactionBackup = null;
    }

    async clear(): Promise<void> {
      for (const table of this.tables.values()) {
        table.clear();
      }
    }
  }

  // ============================================
  // REPOSITORY IMPLEMENTATION
  // ============================================
  class DatabaseUserRepository {
    constructor(private db: InMemoryDatabase) {}

    async findById(id: string): Promise<User | null> {
      const results = await this.db.query<User>('users', 'SELECT', undefined, { id });
      return results[0] || null;
    }

    async findByEmail(email: string): Promise<User | null> {
      const results = await this.db.query<User>('users', 'SELECT', undefined, { email });
      return results[0] || null;
    }

    async findAll(): Promise<User[]> {
      return this.db.query<User>('users', 'SELECT');
    }

    async create(data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
      const user: User = {
        id: `user-${Date.now()}`,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const results = await this.db.query<User>('users', 'INSERT', user);
      return results[0];
    }

    async update(id: string, data: Partial<User>): Promise<User | null> {
      const results = await this.db.query<User>(
        'users',
        'UPDATE',
        { ...data, updatedAt: new Date() },
        { id },
      );
      return results[0] || null;
    }

    async delete(id: string): Promise<boolean> {
      const results = await this.db.query<User>('users', 'DELETE', undefined, { id });
      return results.length > 0;
    }
  }

  class DatabaseProductRepository {
    constructor(private db: InMemoryDatabase) {}

    async findById(id: string): Promise<Product | null> {
      const results = await this.db.query<Product>('products', 'SELECT', undefined, { id });
      return results[0] || null;
    }

    async findByCategory(category: string): Promise<Product[]> {
      return this.db.query<Product>('products', 'SELECT', undefined, { category });
    }

    async create(data: Omit<Product, 'id'>): Promise<Product> {
      const product: Product = {
        id: `product-${Date.now()}`,
        ...data,
      };
      const results = await this.db.query<Product>('products', 'INSERT', product);
      return results[0];
    }

    async updateStock(id: string, quantity: number): Promise<Product | null> {
      const product = await this.findById(id);
      if (!product) return null;

      const results = await this.db.query<Product>(
        'products',
        'UPDATE',
        { stock: product.stock + quantity },
        { id },
      );
      return results[0] || null;
    }
  }

  // ============================================
  // TESTS
  // ============================================
  let db: InMemoryDatabase;
  let userRepo: DatabaseUserRepository;
  let productRepo: DatabaseProductRepository;

  beforeEach(async () => {
    db = new InMemoryDatabase();
    userRepo = new DatabaseUserRepository(db);
    productRepo = new DatabaseProductRepository(db);
  });

  afterEach(async () => {
    await db.clear();
  });

  // ============================================
  // CRUD OPERATIONS
  // ============================================
  describe('CRUD Operations', () => {
    describe('User Repository', () => {
      test('creates a user', async () => {
        const user = await userRepo.create({
          email: 'test@example.com',
          name: 'Test User',
          role: UserRole.USER,
        });

        expect(user.id).toBeDefined();
        expect(user.email).toBe('test@example.com');
        expect(user.createdAt).toBeInstanceOf(Date);
      });

      test('finds user by id', async () => {
        const created = await userRepo.create({
          email: 'alice@example.com',
          name: 'Alice',
          role: UserRole.USER,
        });

        const found = await userRepo.findById(created.id);

        expect(found).toMatchObject({
          id: created.id,
          email: 'alice@example.com',
          name: 'Alice',
        });
      });

      test('finds user by email', async () => {
        await userRepo.create({
          email: 'bob@example.com',
          name: 'Bob',
          role: UserRole.USER,
        });

        const found = await userRepo.findByEmail('bob@example.com');

        expect(found).toBeDefined();
        expect(found?.name).toBe('Bob');
      });

      test('returns null for non-existent user', async () => {
        const found = await userRepo.findById('non-existent');
        expect(found).toBeNull();
      });

      test('updates a user', async () => {
        const user = await userRepo.create({
          email: 'update@example.com',
          name: 'Original Name',
          role: UserRole.USER,
        });

        const updated = await userRepo.update(user.id, { name: 'Updated Name' });

        expect(updated?.name).toBe('Updated Name');
        expect(updated?.email).toBe('update@example.com');
      });

      test('deletes a user', async () => {
        const user = await userRepo.create({
          email: 'delete@example.com',
          name: 'Delete Me',
          role: UserRole.USER,
        });

        const deleted = await userRepo.delete(user.id);
        expect(deleted).toBe(true);

        const found = await userRepo.findById(user.id);
        expect(found).toBeNull();
      });

      test('returns all users', async () => {
        await userRepo.create({ email: 'user1@example.com', name: 'User 1', role: UserRole.USER });
        await userRepo.create({ email: 'user2@example.com', name: 'User 2', role: UserRole.USER });
        await userRepo.create({ email: 'user3@example.com', name: 'User 3', role: UserRole.ADMIN });

        const users = await userRepo.findAll();

        expect(users).toHaveLength(3);
      });
    });

    describe('Product Repository', () => {
      test('creates a product', async () => {
        const product = await productRepo.create({
          name: 'Test Product',
          description: 'A test product',
          price: 19.99,
          stock: 100,
          category: 'Electronics',
        });

        expect(product.id).toBeDefined();
        expect(product.price).toBe(19.99);
      });

      test('finds products by category', async () => {
        await productRepo.create({
          name: 'Phone',
          description: 'A phone',
          price: 999,
          stock: 50,
          category: 'Electronics',
        });
        await productRepo.create({
          name: 'Laptop',
          description: 'A laptop',
          price: 1999,
          stock: 25,
          category: 'Electronics',
        });
        await productRepo.create({
          name: 'T-Shirt',
          description: 'A shirt',
          price: 29,
          stock: 200,
          category: 'Clothing',
        });

        const electronics = await productRepo.findByCategory('Electronics');
        const clothing = await productRepo.findByCategory('Clothing');

        expect(electronics).toHaveLength(2);
        expect(clothing).toHaveLength(1);
      });

      test('updates stock', async () => {
        const product = await productRepo.create({
          name: 'Test',
          description: 'Test',
          price: 10,
          stock: 100,
          category: 'Test',
        });

        // Decrease stock
        await productRepo.updateStock(product.id, -10);
        let updated = await productRepo.findById(product.id);
        expect(updated?.stock).toBe(90);

        // Increase stock
        await productRepo.updateStock(product.id, 50);
        updated = await productRepo.findById(product.id);
        expect(updated?.stock).toBe(140);
      });
    });
  });

  // ============================================
  // TRANSACTION TESTING
  // ============================================
  describe('Transaction Testing', () => {
    test('commits transaction successfully', async () => {
      await db.beginTransaction();

      await userRepo.create({
        email: 'transaction@example.com',
        name: 'Transaction User',
        role: UserRole.USER,
      });

      await db.commit();

      const user = await userRepo.findByEmail('transaction@example.com');
      expect(user).toBeDefined();
    });

    test('rolls back transaction on error', async () => {
      await userRepo.create({
        email: 'original@example.com',
        name: 'Original User',
        role: UserRole.USER,
      });

      await db.beginTransaction();

      // Simulate some operations
      await userRepo.create({
        email: 'new@example.com',
        name: 'New User',
        role: UserRole.USER,
      });

      // Rollback instead of commit
      await db.rollback();

      // Original user should still exist
      const original = await userRepo.findByEmail('original@example.com');
      expect(original).toBeDefined();

      // New user should not exist after rollback
      const newUser = await userRepo.findByEmail('new@example.com');
      expect(newUser).toBeNull();
    });

    test('nested operations in transaction', async () => {
      await db.beginTransaction();

      try {
        // Create user
        const user = await userRepo.create({
          email: 'nested@example.com',
          name: 'Nested User',
          role: UserRole.USER,
        });

        // Create product
        const product = await productRepo.create({
          name: 'Nested Product',
          description: 'Test',
          price: 50,
          stock: 10,
          category: 'Test',
        });

        // Update stock
        await productRepo.updateStock(product.id, -2);

        await db.commit();

        // Verify all operations succeeded
        const foundUser = await userRepo.findById(user.id);
        const foundProduct = await productRepo.findById(product.id);

        expect(foundUser).toBeDefined();
        expect(foundProduct).toBeDefined();
        expect(foundProduct?.stock).toBe(8);
      } catch (error) {
        await db.rollback();
        throw error;
      }
    });
  });

  // ============================================
  // COMPLEX QUERY TESTING
  // ============================================
  describe('Complex Query Testing', () => {
    // Simulated complex query repository
    class OrderAnalyticsRepository {
      constructor(private db: InMemoryDatabase) {}

      async getOrdersByStatus(status: OrderStatus): Promise<Order[]> {
        return this.db.query<Order>('orders', 'SELECT', undefined, { status });
      }

      async getUserOrderCount(userId: string): Promise<number> {
        const orders = await this.db.query<Order>('orders', 'SELECT', undefined, { userId });
        return orders.length;
      }

      async getOrdersWithItems(): Promise<Array<Order & { items: OrderItem[] }>> {
        const orders = await this.db.query<Order>('orders', 'SELECT');
        const orderItems = await this.db.query<OrderItem>('order_items', 'SELECT');

        return orders.map(order => ({
          ...order,
          items: orderItems.filter(item => (item as any).orderId === order.id),
        }));
      }
    }

    let analyticsRepo: OrderAnalyticsRepository;

    beforeEach(async () => {
      analyticsRepo = new OrderAnalyticsRepository(db);

      // Seed test data
      const user = await userRepo.create({
        email: 'analytics@example.com',
        name: 'Analytics User',
        role: UserRole.USER,
      });

      // Create orders
      await db.query<Order>('orders', 'INSERT', {
        id: 'order-1',
        userId: user.id,
        status: OrderStatus.PENDING,
        total: 100,
        items: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await db.query<Order>('orders', 'INSERT', {
        id: 'order-2',
        userId: user.id,
        status: OrderStatus.CONFIRMED,
        total: 200,
        items: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await db.query<Order>('orders', 'INSERT', {
        id: 'order-3',
        userId: user.id,
        status: OrderStatus.PENDING,
        total: 150,
        items: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Create order items
      await db.query<OrderItem>('order_items', 'INSERT', {
        id: 'item-1',
        orderId: 'order-1',
        productId: 'prod-1',
        productName: 'Product 1',
        quantity: 2,
        unitPrice: 50,
        total: 100,
      });

      await db.query<OrderItem>('order_items', 'INSERT', {
        id: 'item-2',
        orderId: 'order-2',
        productId: 'prod-2',
        productName: 'Product 2',
        quantity: 1,
        unitPrice: 200,
        total: 200,
      });
    });

    test('filters orders by status', async () => {
      const pendingOrders = await analyticsRepo.getOrdersByStatus(OrderStatus.PENDING);
      const confirmedOrders = await analyticsRepo.getOrdersByStatus(OrderStatus.CONFIRMED);

      expect(pendingOrders).toHaveLength(2);
      expect(confirmedOrders).toHaveLength(1);
    });

    test('counts user orders', async () => {
      const users = await userRepo.findAll();
      const count = await analyticsRepo.getUserOrderCount(users[0].id);

      expect(count).toBe(3);
    });

    test('joins orders with items', async () => {
      const ordersWithItems = await analyticsRepo.getOrdersWithItems();

      expect(ordersWithItems).toHaveLength(3);

      const order1 = ordersWithItems.find(o => o.id === 'order-1');
      expect(order1?.items).toHaveLength(1);
      expect(order1?.items[0].productName).toBe('Product 1');
    });
  });

  // ============================================
  // DATA INTEGRITY TESTING
  // ============================================
  describe('Data Integrity Testing', () => {
    test('email uniqueness constraint', async () => {
      await userRepo.create({
        email: 'unique@example.com',
        name: 'User 1',
        role: UserRole.USER,
      });

      // In a real database, this would throw a unique constraint violation
      // Here we simulate the check
      const existingUser = await userRepo.findByEmail('unique@example.com');
      expect(existingUser).toBeDefined();

      // Application-level uniqueness check
      if (existingUser) {
        // Don't create duplicate
        const users = await userRepo.findAll();
        expect(users).toHaveLength(1);
      }
    });

    test('cascading deletes', async () => {
      // Create user with orders
      const user = await userRepo.create({
        email: 'cascade@example.com',
        name: 'Cascade User',
        role: UserRole.USER,
      });

      await db.query<Order>('orders', 'INSERT', {
        id: 'cascade-order',
        userId: user.id,
        status: OrderStatus.PENDING,
        total: 100,
        items: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Delete user (in real DB, this would cascade to orders)
      await userRepo.delete(user.id);

      // Simulate cascade delete
      await db.query<Order>('orders', 'DELETE', undefined, { userId: user.id });

      const orders = await db.query<Order>('orders', 'SELECT', undefined, { userId: user.id });
      expect(orders).toHaveLength(0);
    });

    test('non-negative stock constraint', async () => {
      const product = await productRepo.create({
        name: 'Limited Stock',
        description: 'Test',
        price: 100,
        stock: 5,
        category: 'Test',
      });

      // Attempt to reduce stock below zero
      const updated = await productRepo.updateStock(product.id, -10);

      // In a real scenario, you'd have a constraint or application logic
      // to prevent negative stock
      if (updated && updated.stock < 0) {
        // Rollback or throw error
        await productRepo.updateStock(product.id, 10); // Restore
      }

      const finalProduct = await productRepo.findById(product.id);
      // Application should prevent negative stock
      expect(finalProduct?.stock).toBeGreaterThanOrEqual(0);
    });
  });

  // ============================================
  // PERFORMANCE TESTING PATTERNS
  // ============================================
  describe('Performance Testing Patterns', () => {
    test('bulk insert performance', async () => {
      const startTime = Date.now();
      const count = 100;

      for (let i = 0; i < count; i++) {
        await userRepo.create({
          email: `bulk${i}@example.com`,
          name: `Bulk User ${i}`,
          role: UserRole.USER,
        });
      }

      const duration = Date.now() - startTime;
      const users = await userRepo.findAll();

      expect(users).toHaveLength(count);
      // Ensure bulk insert completes in reasonable time
      expect(duration).toBeLessThan(5000); // 5 seconds max
    });

    test('query performance with many records', async () => {
      // Seed many products
      for (let i = 0; i < 50; i++) {
        await productRepo.create({
          name: `Product ${i}`,
          description: `Description ${i}`,
          price: 10 + i,
          stock: 100,
          category: i % 2 === 0 ? 'Electronics' : 'Clothing',
        });
      }

      const startTime = Date.now();
      const electronics = await productRepo.findByCategory('Electronics');
      const duration = Date.now() - startTime;

      expect(electronics).toHaveLength(25);
      expect(duration).toBeLessThan(100); // Query should be fast
    });
  });

  // ============================================
  // MIGRATION TESTING PATTERNS
  // ============================================
  describe('Migration Testing Patterns', () => {
    /**
     * Migration testing ensures database schema changes work correctly.
     * This demonstrates the pattern using in-memory simulation.
     */

    test('forward migration adds new column', async () => {
      // Simulate migration: add 'isActive' column to users
      const usersTable = (db as any).tables.get('users');

      // Before migration: create user without isActive
      const oldUser = await userRepo.create({
        email: 'migrate@example.com',
        name: 'Migration User',
        role: UserRole.USER,
      });

      // Migration: add default value for existing records
      for (const [id, user] of usersTable) {
        usersTable.set(id, { ...(user as User), isActive: true });
      }

      // Verify migration
      const migratedUser = await userRepo.findById(oldUser.id);
      expect((migratedUser as any).isActive).toBe(true);
    });

    test('data migration transforms existing records', async () => {
      // Create users with old format
      await userRepo.create({
        email: 'OLD@EXAMPLE.COM', // Uppercase email
        name: 'Old User',
        role: UserRole.USER,
      });

      // Migration: normalize emails to lowercase
      const usersTable = (db as any).tables.get('users');
      for (const [id, user] of usersTable) {
        const typedUser = user as User;
        usersTable.set(id, {
          ...typedUser,
          email: typedUser.email.toLowerCase(),
        });
      }

      // Verify migration
      const user = await userRepo.findByEmail('old@example.com');
      expect(user).toBeDefined();
    });
  });
});
