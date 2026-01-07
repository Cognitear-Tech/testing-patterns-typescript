import {
  Order,
  OrderItem,
  OrderStatus,
  PaginationParams,
  PaginatedResult,
} from '../types';
import { IOrderRepository, IProductRepository, IUserRepository } from '../repositories';
import { NotFoundError, ValidationError } from '../errors';
import { calculateOrderTotal } from '../utils';

export interface INotificationService {
  notifyOrderCreated(userId: string, orderId: string): Promise<void>;
  notifyOrderStatusChanged(userId: string, orderId: string, status: OrderStatus): Promise<void>;
}

export interface IPaymentService {
  processPayment(orderId: string, amount: number): Promise<{ transactionId: string }>;
  refundPayment(transactionId: string, amount: number): Promise<void>;
}

export class OrderService {
  constructor(
    private readonly orderRepository: IOrderRepository,
    private readonly productRepository: IProductRepository,
    private readonly userRepository: IUserRepository,
    private readonly notificationService: INotificationService,
    private readonly paymentService: IPaymentService,
  ) {}

  async getOrder(id: string): Promise<Order> {
    const order = await this.orderRepository.findById(id);
    if (!order) {
      throw new NotFoundError('Order', id);
    }
    return order;
  }

  async getUserOrders(
    userId: string,
    params: PaginationParams,
  ): Promise<PaginatedResult<Order>> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User', userId);
    }
    return this.orderRepository.findByUserId(userId, params);
  }

  async createOrder(
    userId: string,
    items: Array<{ productId: string; quantity: number }>,
  ): Promise<Order> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User', userId);
    }

    if (items.length === 0) {
      throw new ValidationError('Order must have at least one item');
    }

    const productIds = items.map((item) => item.productId);
    const products = await this.productRepository.findByIds(productIds);

    if (products.length !== productIds.length) {
      const foundIds = new Set(products.map((p) => p.id));
      const missingIds = productIds.filter((id) => !foundIds.has(id));
      throw new ValidationError(`Products not found: ${missingIds.join(', ')}`);
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const orderItems: OrderItem[] = [];
    const stockUpdates: Array<{ productId: string; quantity: number }> = [];

    for (const item of items) {
      const product = productMap.get(item.productId)!;

      if (product.stock < item.quantity) {
        throw new ValidationError(
          `Insufficient stock for ${product.name}. Available: ${product.stock}`,
        );
      }

      orderItems.push({
        productId: product.id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        total: item.quantity * product.price,
      });

      stockUpdates.push({ productId: product.id, quantity: -item.quantity });
    }

    // Update stock
    for (const update of stockUpdates) {
      await this.productRepository.updateStock(update.productId, update.quantity);
    }

    const total = calculateOrderTotal(orderItems);

    const order = await this.orderRepository.create({
      userId,
      items: orderItems,
      status: OrderStatus.PENDING,
      total,
    });

    await this.notificationService.notifyOrderCreated(userId, order.id);

    return order;
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
  ): Promise<Order> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order', orderId);
    }

    this.validateStatusTransition(order.status, status);

    const updated = await this.orderRepository.update(orderId, { status });
    if (!updated) {
      throw new NotFoundError('Order', orderId);
    }

    await this.notificationService.notifyOrderStatusChanged(
      order.userId,
      orderId,
      status,
    );

    return updated;
  }

  async cancelOrder(orderId: string): Promise<Order> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw new NotFoundError('Order', orderId);
    }

    if (
      order.status === OrderStatus.SHIPPED ||
      order.status === OrderStatus.DELIVERED
    ) {
      throw new ValidationError('Cannot cancel shipped or delivered orders');
    }

    // Restore stock
    for (const item of order.items) {
      await this.productRepository.updateStock(item.productId, item.quantity);
    }

    const updated = await this.orderRepository.update(orderId, {
      status: OrderStatus.CANCELLED,
    });

    await this.notificationService.notifyOrderStatusChanged(
      order.userId,
      orderId,
      OrderStatus.CANCELLED,
    );

    return updated!;
  }

  private validateStatusTransition(
    currentStatus: OrderStatus,
    newStatus: OrderStatus,
  ): void {
    const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
      [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
      [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
      [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
      [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
      [OrderStatus.DELIVERED]: [],
      [OrderStatus.CANCELLED]: [],
    };

    if (!allowedTransitions[currentStatus].includes(newStatus)) {
      throw new ValidationError(
        `Cannot transition from ${currentStatus} to ${newStatus}`,
      );
    }
  }
}
