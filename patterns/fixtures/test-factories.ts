/**
 * TEST FACTORIES
 *
 * Factory functions for creating test data with sensible defaults.
 * Use these to avoid duplication and make tests more readable.
 */

import { User, UserRole, Order, OrderItem, OrderStatus, Product } from '../../src/types';

// ============================================
// USER FACTORY
// ============================================
let userIdCounter = 0;

export interface CreateUserOptions {
  id?: string;
  email?: string;
  name?: string;
  role?: UserRole;
  createdAt?: Date;
  updatedAt?: Date;
}

export function createUser(options: CreateUserOptions = {}): User {
  userIdCounter++;
  const now = new Date();

  return {
    id: options.id ?? `user-${userIdCounter}`,
    email: options.email ?? `user${userIdCounter}@example.com`,
    name: options.name ?? `Test User ${userIdCounter}`,
    role: options.role ?? UserRole.USER,
    createdAt: options.createdAt ?? now,
    updatedAt: options.updatedAt ?? now,
  };
}

export function createAdmin(options: Omit<CreateUserOptions, 'role'> = {}): User {
  return createUser({ ...options, role: UserRole.ADMIN });
}

export function createUsers(count: number, options: CreateUserOptions = {}): User[] {
  return Array.from({ length: count }, () => createUser(options));
}

// ============================================
// PRODUCT FACTORY
// ============================================
let productIdCounter = 0;

export interface CreateProductOptions {
  id?: string;
  name?: string;
  description?: string;
  price?: number;
  stock?: number;
  category?: string;
}

export function createProduct(options: CreateProductOptions = {}): Product {
  productIdCounter++;

  return {
    id: options.id ?? `product-${productIdCounter}`,
    name: options.name ?? `Product ${productIdCounter}`,
    description: options.description ?? `Description for product ${productIdCounter}`,
    price: options.price ?? 9.99 + productIdCounter,
    stock: options.stock ?? 100,
    category: options.category ?? 'General',
  };
}

export function createProducts(count: number, options: CreateProductOptions = {}): Product[] {
  return Array.from({ length: count }, () => createProduct(options));
}

// ============================================
// ORDER ITEM FACTORY
// ============================================
export interface CreateOrderItemOptions {
  productId?: string;
  productName?: string;
  quantity?: number;
  unitPrice?: number;
}

export function createOrderItem(options: CreateOrderItemOptions = {}): OrderItem {
  const quantity = options.quantity ?? 1;
  const unitPrice = options.unitPrice ?? 10.0;

  return {
    productId: options.productId ?? `product-${Date.now()}`,
    productName: options.productName ?? 'Test Product',
    quantity,
    unitPrice,
    total: quantity * unitPrice,
  };
}

export function createOrderItems(count: number): OrderItem[] {
  return Array.from({ length: count }, (_, i) =>
    createOrderItem({
      productId: `product-${i + 1}`,
      productName: `Product ${i + 1}`,
    }),
  );
}

// ============================================
// ORDER FACTORY
// ============================================
let orderIdCounter = 0;

export interface CreateOrderOptions {
  id?: string;
  userId?: string;
  items?: OrderItem[];
  status?: OrderStatus;
  total?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export function createOrder(options: CreateOrderOptions = {}): Order {
  orderIdCounter++;
  const now = new Date();
  const items = options.items ?? [createOrderItem()];
  const total = options.total ?? items.reduce((sum, item) => sum + item.total, 0);

  return {
    id: options.id ?? `order-${orderIdCounter}`,
    userId: options.userId ?? `user-1`,
    items,
    status: options.status ?? OrderStatus.PENDING,
    total,
    createdAt: options.createdAt ?? now,
    updatedAt: options.updatedAt ?? now,
  };
}

export function createPendingOrder(options: Omit<CreateOrderOptions, 'status'> = {}): Order {
  return createOrder({ ...options, status: OrderStatus.PENDING });
}

export function createConfirmedOrder(options: Omit<CreateOrderOptions, 'status'> = {}): Order {
  return createOrder({ ...options, status: OrderStatus.CONFIRMED });
}

export function createShippedOrder(options: Omit<CreateOrderOptions, 'status'> = {}): Order {
  return createOrder({ ...options, status: OrderStatus.SHIPPED });
}

// ============================================
// BUILDER PATTERN
// ============================================
export class UserBuilder {
  private user: User;

  constructor() {
    this.user = createUser();
  }

  withId(id: string): this {
    this.user.id = id;
    return this;
  }

  withEmail(email: string): this {
    this.user.email = email;
    return this;
  }

  withName(name: string): this {
    this.user.name = name;
    return this;
  }

  withRole(role: UserRole): this {
    this.user.role = role;
    return this;
  }

  asAdmin(): this {
    this.user.role = UserRole.ADMIN;
    return this;
  }

  build(): User {
    return { ...this.user };
  }
}

export class OrderBuilder {
  private order: Order;

  constructor() {
    this.order = createOrder();
  }

  withId(id: string): this {
    this.order.id = id;
    return this;
  }

  forUser(userId: string): this {
    this.order.userId = userId;
    return this;
  }

  withItems(items: OrderItem[]): this {
    this.order.items = items;
    this.order.total = items.reduce((sum, item) => sum + item.total, 0);
    return this;
  }

  withStatus(status: OrderStatus): this {
    this.order.status = status;
    return this;
  }

  pending(): this {
    return this.withStatus(OrderStatus.PENDING);
  }

  confirmed(): this {
    return this.withStatus(OrderStatus.CONFIRMED);
  }

  shipped(): this {
    return this.withStatus(OrderStatus.SHIPPED);
  }

  delivered(): this {
    return this.withStatus(OrderStatus.DELIVERED);
  }

  cancelled(): this {
    return this.withStatus(OrderStatus.CANCELLED);
  }

  build(): Order {
    return { ...this.order };
  }
}

// ============================================
// RESET COUNTERS (for test isolation)
// ============================================
export function resetFactories(): void {
  userIdCounter = 0;
  productIdCounter = 0;
  orderIdCounter = 0;
}
