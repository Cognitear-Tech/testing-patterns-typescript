import { User, Order, Product, PaginationParams, PaginatedResult } from '../types';

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(params: PaginationParams): Promise<PaginatedResult<User>>;
  create(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User>;
  update(id: string, data: Partial<User>): Promise<User | null>;
  delete(id: string): Promise<boolean>;
}

export interface IOrderRepository {
  findById(id: string): Promise<Order | null>;
  findByUserId(userId: string, params: PaginationParams): Promise<PaginatedResult<Order>>;
  findAll(params: PaginationParams): Promise<PaginatedResult<Order>>;
  create(order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order>;
  update(id: string, data: Partial<Order>): Promise<Order | null>;
  delete(id: string): Promise<boolean>;
}

export interface IProductRepository {
  findById(id: string): Promise<Product | null>;
  findByIds(ids: string[]): Promise<Product[]>;
  findAll(params: PaginationParams): Promise<PaginatedResult<Product>>;
  findByCategory(category: string, params: PaginationParams): Promise<PaginatedResult<Product>>;
  updateStock(id: string, quantity: number): Promise<Product | null>;
  search(query: string, params: PaginationParams): Promise<PaginatedResult<Product>>;
}

export interface ICacheRepository {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<boolean>;
  exists(key: string): Promise<boolean>;
  clear(): Promise<void>;
}
