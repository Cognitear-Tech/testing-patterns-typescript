/**
 * MOCK SERVICES
 *
 * Pre-configured mock implementations of service interfaces.
 * Use these for consistent testing across your test suite.
 */

import { IEmailService, IPasswordService } from '../../src/services/user.service';
import { INotificationService, IPaymentService } from '../../src/services/order.service';
import { IUserRepository, IOrderRepository, IProductRepository } from '../../src/repositories';
import { User, Order, Product, PaginatedResult, PaginationParams } from '../../src/types';

// ============================================
// MOCK EMAIL SERVICE
// ============================================
export function createMockEmailService(): jest.Mocked<IEmailService> {
  return {
    sendWelcomeEmail: jest.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  };
}

// ============================================
// MOCK PASSWORD SERVICE
// ============================================
export function createMockPasswordService(): jest.Mocked<IPasswordService> {
  return {
    hash: jest.fn().mockImplementation((password: string) =>
      Promise.resolve(`hashed_${password}`),
    ),
    verify: jest.fn().mockImplementation((password: string, hash: string) =>
      Promise.resolve(hash === `hashed_${password}`),
    ),
  };
}

// ============================================
// MOCK NOTIFICATION SERVICE
// ============================================
export function createMockNotificationService(): jest.Mocked<INotificationService> {
  return {
    notifyOrderCreated: jest.fn().mockResolvedValue(undefined),
    notifyOrderStatusChanged: jest.fn().mockResolvedValue(undefined),
  };
}

// ============================================
// MOCK PAYMENT SERVICE
// ============================================
export function createMockPaymentService(): jest.Mocked<IPaymentService> {
  return {
    processPayment: jest.fn().mockImplementation((orderId: string) =>
      Promise.resolve({ transactionId: `txn_${orderId}_${Date.now()}` }),
    ),
    refundPayment: jest.fn().mockResolvedValue(undefined),
  };
}

// ============================================
// MOCK USER REPOSITORY
// ============================================
export function createMockUserRepository(
  initialData: User[] = [],
): jest.Mocked<IUserRepository> {
  const users = new Map(initialData.map((u) => [u.id, u]));

  return {
    findById: jest.fn().mockImplementation((id: string) =>
      Promise.resolve(users.get(id) || null),
    ),
    findByEmail: jest.fn().mockImplementation((email: string) => {
      for (const user of users.values()) {
        if (user.email === email) return Promise.resolve(user);
      }
      return Promise.resolve(null);
    }),
    findAll: jest.fn().mockImplementation((params: PaginationParams) => {
      const allUsers = Array.from(users.values());
      const start = (params.page - 1) * params.limit;
      const items = allUsers.slice(start, start + params.limit);
      return Promise.resolve({
        items,
        total: allUsers.length,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(allUsers.length / params.limit),
      } as PaginatedResult<User>);
    }),
    create: jest.fn().mockImplementation((data) => {
      const user = {
        ...data,
        id: `user-${Date.now()}`,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as User;
      users.set(user.id, user);
      return Promise.resolve(user);
    }),
    update: jest.fn().mockImplementation((id: string, data: Partial<User>) => {
      const existing = users.get(id);
      if (!existing) return Promise.resolve(null);
      const updated = { ...existing, ...data, updatedAt: new Date() };
      users.set(id, updated);
      return Promise.resolve(updated);
    }),
    delete: jest.fn().mockImplementation((id: string) => {
      const existed = users.has(id);
      users.delete(id);
      return Promise.resolve(existed);
    }),
  };
}

// ============================================
// MOCK ORDER REPOSITORY
// ============================================
export function createMockOrderRepository(
  initialData: Order[] = [],
): jest.Mocked<IOrderRepository> {
  const orders = new Map(initialData.map((o) => [o.id, o]));

  return {
    findById: jest.fn().mockImplementation((id: string) =>
      Promise.resolve(orders.get(id) || null),
    ),
    findByUserId: jest.fn().mockImplementation(
      (userId: string, params: PaginationParams) => {
        const userOrders = Array.from(orders.values()).filter(
          (o) => o.userId === userId,
        );
        const start = (params.page - 1) * params.limit;
        const items = userOrders.slice(start, start + params.limit);
        return Promise.resolve({
          items,
          total: userOrders.length,
          page: params.page,
          limit: params.limit,
          totalPages: Math.ceil(userOrders.length / params.limit),
        } as PaginatedResult<Order>);
      },
    ),
    findAll: jest.fn().mockImplementation((params: PaginationParams) => {
      const allOrders = Array.from(orders.values());
      const start = (params.page - 1) * params.limit;
      const items = allOrders.slice(start, start + params.limit);
      return Promise.resolve({
        items,
        total: allOrders.length,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(allOrders.length / params.limit),
      } as PaginatedResult<Order>);
    }),
    create: jest.fn().mockImplementation((data) => {
      const order = {
        ...data,
        id: `order-${Date.now()}`,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as Order;
      orders.set(order.id, order);
      return Promise.resolve(order);
    }),
    update: jest.fn().mockImplementation((id: string, data: Partial<Order>) => {
      const existing = orders.get(id);
      if (!existing) return Promise.resolve(null);
      const updated = { ...existing, ...data, updatedAt: new Date() };
      orders.set(id, updated);
      return Promise.resolve(updated);
    }),
    delete: jest.fn().mockImplementation((id: string) => {
      const existed = orders.has(id);
      orders.delete(id);
      return Promise.resolve(existed);
    }),
  };
}

// ============================================
// MOCK PRODUCT REPOSITORY
// ============================================
export function createMockProductRepository(
  initialData: Product[] = [],
): jest.Mocked<IProductRepository> {
  const products = new Map(initialData.map((p) => [p.id, p]));

  return {
    findById: jest.fn().mockImplementation((id: string) =>
      Promise.resolve(products.get(id) || null),
    ),
    findByIds: jest.fn().mockImplementation((ids: string[]) => {
      const found = ids
        .map((id) => products.get(id))
        .filter((p): p is Product => p !== undefined);
      return Promise.resolve(found);
    }),
    findAll: jest.fn().mockImplementation((params: PaginationParams) => {
      const allProducts = Array.from(products.values());
      const start = (params.page - 1) * params.limit;
      const items = allProducts.slice(start, start + params.limit);
      return Promise.resolve({
        items,
        total: allProducts.length,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(allProducts.length / params.limit),
      } as PaginatedResult<Product>);
    }),
    findByCategory: jest.fn().mockImplementation(
      (category: string, params: PaginationParams) => {
        const categoryProducts = Array.from(products.values()).filter(
          (p) => p.category === category,
        );
        const start = (params.page - 1) * params.limit;
        const items = categoryProducts.slice(start, start + params.limit);
        return Promise.resolve({
          items,
          total: categoryProducts.length,
          page: params.page,
          limit: params.limit,
          totalPages: Math.ceil(categoryProducts.length / params.limit),
        } as PaginatedResult<Product>);
      },
    ),
    updateStock: jest.fn().mockImplementation((id: string, quantity: number) => {
      const product = products.get(id);
      if (!product) return Promise.resolve(null);
      const updated = { ...product, stock: product.stock + quantity };
      products.set(id, updated);
      return Promise.resolve(updated);
    }),
    search: jest.fn().mockImplementation((query: string, params: PaginationParams) => {
      const lowerQuery = query.toLowerCase();
      const matched = Array.from(products.values()).filter(
        (p) =>
          p.name.toLowerCase().includes(lowerQuery) ||
          p.description.toLowerCase().includes(lowerQuery),
      );
      const start = (params.page - 1) * params.limit;
      const items = matched.slice(start, start + params.limit);
      return Promise.resolve({
        items,
        total: matched.length,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(matched.length / params.limit),
      } as PaginatedResult<Product>);
    }),
  };
}
