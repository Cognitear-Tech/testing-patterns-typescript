import { Order, PaginationParams, PaginatedResult } from '../types';
import { IOrderRepository } from './interfaces';
import { generateId, paginate } from '../utils';

export class InMemoryOrderRepository implements IOrderRepository {
  private orders: Map<string, Order> = new Map();

  async findById(id: string): Promise<Order | null> {
    return this.orders.get(id) || null;
  }

  async findByUserId(
    userId: string,
    params: PaginationParams,
  ): Promise<PaginatedResult<Order>> {
    const userOrders = Array.from(this.orders.values())
      .filter((order) => order.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return paginate(userOrders, params);
  }

  async findAll(params: PaginationParams): Promise<PaginatedResult<Order>> {
    const orders = Array.from(this.orders.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
    return paginate(orders, params);
  }

  async create(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order> {
    const now = new Date();
    const order: Order = {
      ...data,
      id: generateId(),
      createdAt: now,
      updatedAt: now,
    };
    this.orders.set(order.id, order);
    return order;
  }

  async update(id: string, data: Partial<Order>): Promise<Order | null> {
    const order = this.orders.get(id);
    if (!order) return null;

    const updated: Order = {
      ...order,
      ...data,
      id: order.id,
      createdAt: order.createdAt,
      updatedAt: new Date(),
    };
    this.orders.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    return this.orders.delete(id);
  }

  clear(): void {
    this.orders.clear();
  }

  seed(orders: Order[]): void {
    orders.forEach((order) => this.orders.set(order.id, order));
  }
}
