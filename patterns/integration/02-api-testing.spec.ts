/**
 * PATTERN: API Integration Testing with Supertest
 *
 * Demonstrates patterns for testing HTTP APIs:
 * - Express app setup for testing
 * - Testing different HTTP methods
 * - Testing request/response bodies
 * - Testing headers and status codes
 * - Testing authentication
 * - Testing error responses
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import request from 'supertest';
import { User, UserRole, Product, Order, OrderStatus } from '../../src/types';
import { NotFoundError, ValidationError, UnauthorizedError } from '../../src/errors';

describe('API Integration Testing Pattern', () => {
  // ============================================
  // TEST APP SETUP
  // ============================================
  let app: Express;
  let users: Map<string, User>;
  let products: Map<string, Product>;

  beforeEach(() => {
    app = express();
    app.use(express.json());

    // In-memory data stores
    users = new Map();
    products = new Map();

    // Seed test data
    users.set('user-1', {
      id: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      role: UserRole.USER,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    users.set('admin-1', {
      id: 'admin-1',
      email: 'admin@example.com',
      name: 'Admin',
      role: UserRole.ADMIN,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    products.set('prod-1', {
      id: 'prod-1',
      name: 'Test Product',
      description: 'A test product',
      price: 29.99,
      stock: 100,
      category: 'Electronics',
    });

    // Auth middleware
    const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
      const authHeader = req.headers.authorization;
      if (authHeader === 'Bearer valid-user-token') {
        (req as any).user = users.get('user-1');
        return next();
      }
      if (authHeader === 'Bearer valid-admin-token') {
        (req as any).user = users.get('admin-1');
        return next();
      }
      res.status(401).json({ error: 'Unauthorized' });
    };

    // Routes
    // GET /users
    app.get('/api/users', authMiddleware, (req: Request, res: Response) => {
      const currentUser = (req as any).user;
      if (currentUser.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      res.json({ data: Array.from(users.values()) });
    });

    // GET /users/:id
    app.get('/api/users/:id', authMiddleware, (req: Request, res: Response) => {
      const user = users.get(req.params.id);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json({ data: user });
    });

    // POST /users
    app.post('/api/users', authMiddleware, (req: Request, res: Response) => {
      const currentUser = (req as any).user;
      if (currentUser.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const { email, name, role } = req.body;
      if (!email || !name) {
        return res.status(400).json({
          error: 'Validation failed',
          details: { email: !email ? 'Required' : undefined, name: !name ? 'Required' : undefined },
        });
      }

      const newUser: User = {
        id: `user-${Date.now()}`,
        email,
        name,
        role: role || UserRole.USER,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      users.set(newUser.id, newUser);
      res.status(201).json({ data: newUser });
    });

    // PUT /users/:id
    app.put('/api/users/:id', authMiddleware, (req: Request, res: Response) => {
      const user = users.get(req.params.id);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const currentUser = (req as any).user;
      if (currentUser.id !== user.id && currentUser.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const updated = { ...user, ...req.body, updatedAt: new Date() };
      users.set(user.id, updated);
      res.json({ data: updated });
    });

    // DELETE /users/:id
    app.delete('/api/users/:id', authMiddleware, (req: Request, res: Response) => {
      const currentUser = (req as any).user;
      if (currentUser.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      if (!users.has(req.params.id)) {
        return res.status(404).json({ error: 'User not found' });
      }

      users.delete(req.params.id);
      res.status(204).send();
    });

    // GET /products
    app.get('/api/products', (_req: Request, res: Response) => {
      res.json({ data: Array.from(products.values()) });
    });

    // GET /products/:id
    app.get('/api/products/:id', (req: Request, res: Response) => {
      const product = products.get(req.params.id);
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }
      res.json({ data: product });
    });

    // Error handler
    app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
      console.error(err);
      res.status(500).json({ error: 'Internal server error' });
    });
  });

  // ============================================
  // TESTING GET REQUESTS
  // ============================================
  describe('GET Requests', () => {
    test('GET /api/products returns all products', async () => {
      const response = await request(app).get('/api/products');

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe('Test Product');
    });

    test('GET /api/products/:id returns specific product', async () => {
      const response = await request(app).get('/api/products/prod-1');

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        id: 'prod-1',
        name: 'Test Product',
        price: 29.99,
      });
    });

    test('GET /api/products/:id returns 404 for non-existent product', async () => {
      const response = await request(app).get('/api/products/non-existent');

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Product not found');
    });

    test('GET with query parameters', async () => {
      // Add query parameter support to products endpoint
      app.get('/api/products/search', (req: Request, res: Response) => {
        const { category, minPrice, maxPrice } = req.query;
        let results = Array.from(products.values());

        if (category) {
          results = results.filter(p => p.category === category);
        }
        if (minPrice) {
          results = results.filter(p => p.price >= Number(minPrice));
        }
        if (maxPrice) {
          results = results.filter(p => p.price <= Number(maxPrice));
        }

        res.json({ data: results });
      });

      const response = await request(app)
        .get('/api/products/search')
        .query({ category: 'Electronics', minPrice: 20, maxPrice: 50 });

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
    });
  });

  // ============================================
  // TESTING POST REQUESTS
  // ============================================
  describe('POST Requests', () => {
    test('POST /api/users creates new user', async () => {
      const newUser = {
        email: 'bob@example.com',
        name: 'Bob',
        role: UserRole.USER,
      };

      const response = await request(app)
        .post('/api/users')
        .set('Authorization', 'Bearer valid-admin-token')
        .send(newUser);

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({
        email: 'bob@example.com',
        name: 'Bob',
      });
      expect(response.body.data.id).toBeDefined();
    });

    test('POST /api/users returns 400 for invalid data', async () => {
      const response = await request(app)
        .post('/api/users')
        .set('Authorization', 'Bearer valid-admin-token')
        .send({ name: 'No Email' }); // Missing email

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details.email).toBe('Required');
    });

    test('POST /api/users returns 403 for non-admin', async () => {
      const response = await request(app)
        .post('/api/users')
        .set('Authorization', 'Bearer valid-user-token')
        .send({ email: 'test@test.com', name: 'Test' });

      expect(response.status).toBe(403);
    });

    test('POST with JSON content type', async () => {
      const response = await request(app)
        .post('/api/users')
        .set('Authorization', 'Bearer valid-admin-token')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ email: 'test@test.com', name: 'Test' }));

      expect(response.status).toBe(201);
    });
  });

  // ============================================
  // TESTING PUT REQUESTS
  // ============================================
  describe('PUT Requests', () => {
    test('PUT /api/users/:id updates user', async () => {
      const response = await request(app)
        .put('/api/users/user-1')
        .set('Authorization', 'Bearer valid-user-token')
        .send({ name: 'Alice Updated' });

      expect(response.status).toBe(200);
      expect(response.body.data.name).toBe('Alice Updated');
    });

    test('PUT /api/users/:id returns 404 for non-existent user', async () => {
      const response = await request(app)
        .put('/api/users/non-existent')
        .set('Authorization', 'Bearer valid-admin-token')
        .send({ name: 'Test' });

      expect(response.status).toBe(404);
    });

    test('PUT /api/users/:id returns 403 when updating other user', async () => {
      const response = await request(app)
        .put('/api/users/admin-1') // User trying to update admin
        .set('Authorization', 'Bearer valid-user-token')
        .send({ name: 'Hacked' });

      expect(response.status).toBe(403);
    });
  });

  // ============================================
  // TESTING DELETE REQUESTS
  // ============================================
  describe('DELETE Requests', () => {
    test('DELETE /api/users/:id removes user', async () => {
      const response = await request(app)
        .delete('/api/users/user-1')
        .set('Authorization', 'Bearer valid-admin-token');

      expect(response.status).toBe(204);

      // Verify user is deleted
      const getResponse = await request(app)
        .get('/api/users/user-1')
        .set('Authorization', 'Bearer valid-admin-token');
      expect(getResponse.status).toBe(404);
    });

    test('DELETE /api/users/:id returns 404 for non-existent user', async () => {
      const response = await request(app)
        .delete('/api/users/non-existent')
        .set('Authorization', 'Bearer valid-admin-token');

      expect(response.status).toBe(404);
    });

    test('DELETE /api/users/:id returns 403 for non-admin', async () => {
      const response = await request(app)
        .delete('/api/users/admin-1')
        .set('Authorization', 'Bearer valid-user-token');

      expect(response.status).toBe(403);
    });
  });

  // ============================================
  // TESTING AUTHENTICATION
  // ============================================
  describe('Authentication', () => {
    test('returns 401 without authorization header', async () => {
      const response = await request(app).get('/api/users');

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Unauthorized');
    });

    test('returns 401 with invalid token', async () => {
      const response = await request(app)
        .get('/api/users')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
    });

    test('succeeds with valid user token', async () => {
      const response = await request(app)
        .get('/api/users/user-1')
        .set('Authorization', 'Bearer valid-user-token');

      expect(response.status).toBe(200);
    });

    test('admin-only endpoint with admin token', async () => {
      const response = await request(app)
        .get('/api/users')
        .set('Authorization', 'Bearer valid-admin-token');

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
    });
  });

  // ============================================
  // TESTING RESPONSE HEADERS
  // ============================================
  describe('Response Headers', () => {
    beforeEach(() => {
      // Add custom header middleware
      app.use((_req, res, next) => {
        res.set('X-Request-Id', 'test-request-id');
        res.set('X-Api-Version', '1.0');
        next();
      });
    });

    test('response includes custom headers', async () => {
      const response = await request(app).get('/api/products');

      expect(response.headers['content-type']).toMatch(/application\/json/);
      expect(response.headers['x-request-id']).toBe('test-request-id');
      expect(response.headers['x-api-version']).toBe('1.0');
    });
  });

  // ============================================
  // TESTING PAGINATION
  // ============================================
  describe('Pagination', () => {
    beforeEach(() => {
      // Add more products for pagination testing
      for (let i = 2; i <= 25; i++) {
        products.set(`prod-${i}`, {
          id: `prod-${i}`,
          name: `Product ${i}`,
          description: `Description ${i}`,
          price: 10 + i,
          stock: 50,
          category: 'General',
        });
      }

      // Add pagination endpoint
      app.get('/api/products/paginated', (req: Request, res: Response) => {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;

        const allProducts = Array.from(products.values());
        const start = (page - 1) * limit;
        const end = start + limit;

        res.json({
          data: allProducts.slice(start, end),
          pagination: {
            page,
            limit,
            total: allProducts.length,
            totalPages: Math.ceil(allProducts.length / limit),
          },
        });
      });
    });

    test('returns first page by default', async () => {
      const response = await request(app).get('/api/products/paginated');

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(10);
      expect(response.body.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      });
    });

    test('returns specific page', async () => {
      const response = await request(app)
        .get('/api/products/paginated')
        .query({ page: 2, limit: 10 });

      expect(response.body.data).toHaveLength(10);
      expect(response.body.pagination.page).toBe(2);
    });

    test('returns partial last page', async () => {
      const response = await request(app)
        .get('/api/products/paginated')
        .query({ page: 3, limit: 10 });

      expect(response.body.data).toHaveLength(5); // 25 total, page 3 has 5
      expect(response.body.pagination.page).toBe(3);
    });

    test('custom page size', async () => {
      const response = await request(app)
        .get('/api/products/paginated')
        .query({ limit: 5 });

      expect(response.body.data).toHaveLength(5);
      expect(response.body.pagination.totalPages).toBe(5);
    });
  });

  // ============================================
  // TESTING ERROR RESPONSES
  // ============================================
  describe('Error Responses', () => {
    test('400 Bad Request for invalid JSON', async () => {
      const response = await request(app)
        .post('/api/users')
        .set('Authorization', 'Bearer valid-admin-token')
        .set('Content-Type', 'application/json')
        .send('{ invalid json }');

      expect(response.status).toBe(400);
    });

    test('404 Not Found for non-existent route', async () => {
      // Add 404 handler
      app.use((_req, res) => {
        res.status(404).json({ error: 'Not found' });
      });

      const response = await request(app).get('/api/non-existent');

      expect(response.status).toBe(404);
    });

    test('error response has consistent structure', async () => {
      const response = await request(app).get('/api/products/non-existent');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
      expect(typeof response.body.error).toBe('string');
    });
  });

  // ============================================
  // TESTING FILE UPLOADS
  // ============================================
  describe('File Uploads', () => {
    beforeEach(() => {
      const multer = require('multer');
      const upload = multer({ storage: multer.memoryStorage() });

      app.post('/api/upload', upload.single('file'), (req: Request, res: Response) => {
        const file = (req as any).file;
        if (!file) {
          return res.status(400).json({ error: 'No file provided' });
        }

        res.status(201).json({
          filename: file.originalname,
          size: file.size,
          mimetype: file.mimetype,
        });
      });
    });

    test('uploads file successfully', async () => {
      const response = await request(app)
        .post('/api/upload')
        .attach('file', Buffer.from('test content'), 'test.txt');

      expect(response.status).toBe(201);
      expect(response.body.filename).toBe('test.txt');
      expect(response.body.mimetype).toBe('text/plain');
    });

    test('returns 400 when no file provided', async () => {
      const response = await request(app)
        .post('/api/upload')
        .send({});

      expect(response.status).toBe(400);
    });
  });

  // ============================================
  // TESTING RATE LIMITING (simulated)
  // ============================================
  describe('Rate Limiting', () => {
    let requestCount: number;

    beforeEach(() => {
      requestCount = 0;

      // Simple rate limiting middleware
      const rateLimit = (_req: Request, res: Response, next: NextFunction) => {
        requestCount++;
        if (requestCount > 5) {
          return res.status(429).json({ error: 'Too many requests' });
        }
        next();
      };

      app.use('/api/limited', rateLimit);
      app.get('/api/limited/resource', (_req, res) => {
        res.json({ data: 'success' });
      });
    });

    test('allows requests within limit', async () => {
      for (let i = 0; i < 5; i++) {
        const response = await request(app).get('/api/limited/resource');
        expect(response.status).toBe(200);
      }
    });

    test('returns 429 when limit exceeded', async () => {
      // Exhaust the limit
      for (let i = 0; i < 5; i++) {
        await request(app).get('/api/limited/resource');
      }

      // This should be rate limited
      const response = await request(app).get('/api/limited/resource');
      expect(response.status).toBe(429);
      expect(response.body.error).toBe('Too many requests');
    });
  });
});
