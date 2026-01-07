import { Product, PaginationParams, PaginatedResult } from '../types';
import { IProductRepository } from './interfaces';
import { paginate } from '../utils';

export class InMemoryProductRepository implements IProductRepository {
  private products: Map<string, Product> = new Map();

  async findById(id: string): Promise<Product | null> {
    return this.products.get(id) || null;
  }

  async findByIds(ids: string[]): Promise<Product[]> {
    return ids
      .map((id) => this.products.get(id))
      .filter((product): product is Product => product !== undefined);
  }

  async findAll(params: PaginationParams): Promise<PaginatedResult<Product>> {
    const products = Array.from(this.products.values());
    return paginate(products, params);
  }

  async findByCategory(
    category: string,
    params: PaginationParams,
  ): Promise<PaginatedResult<Product>> {
    const products = Array.from(this.products.values()).filter(
      (product) => product.category === category,
    );
    return paginate(products, params);
  }

  async updateStock(id: string, quantity: number): Promise<Product | null> {
    const product = this.products.get(id);
    if (!product) return null;

    const updated: Product = {
      ...product,
      stock: product.stock + quantity,
    };
    this.products.set(id, updated);
    return updated;
  }

  async search(
    query: string,
    params: PaginationParams,
  ): Promise<PaginatedResult<Product>> {
    const lowerQuery = query.toLowerCase();
    const products = Array.from(this.products.values()).filter(
      (product) =>
        product.name.toLowerCase().includes(lowerQuery) ||
        product.description.toLowerCase().includes(lowerQuery),
    );
    return paginate(products, params);
  }

  clear(): void {
    this.products.clear();
  }

  seed(products: Product[]): void {
    products.forEach((product) => this.products.set(product.id, product));
  }
}
