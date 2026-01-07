/**
 * PATTERN: Service Testing
 *
 * Demonstrates testing services with dependency injection.
 * Shows how to:
 * - Mock dependencies
 * - Test success paths
 * - Test error handling
 * - Verify interactions
 */

import { UserService } from '../../src/services/user.service';
import { UserRole } from '../../src/types';
import { NotFoundError, ConflictError, ValidationError } from '../../src/errors';
import {
  createUser,
  createAdmin,
  createMockUserRepository,
  createMockEmailService,
  createMockPasswordService,
  resetFactories,
} from '../fixtures';

describe('Service Testing Pattern', () => {
  // Reset factories before each test to ensure isolation
  beforeEach(() => {
    resetFactories();
  });

  describe('UserService', () => {
    // Setup with fresh mocks for each test
    const setup = (existingUsers = [createUser()]) => {
      const userRepository = createMockUserRepository(existingUsers);
      const emailService = createMockEmailService();
      const passwordService = createMockPasswordService();

      const service = new UserService(
        userRepository,
        emailService,
        passwordService,
      );

      return { service, userRepository, emailService, passwordService };
    };

    // ============================================
    // TESTING SUCCESS PATHS
    // ============================================
    describe('getUser', () => {
      test('returns user when found', async () => {
        const existingUser = createUser({ id: 'user-123', name: 'John Doe' });
        const { service } = setup([existingUser]);

        const result = await service.getUser('user-123');

        expect(result).toEqual(existingUser);
      });

      test('throws NotFoundError when user does not exist', async () => {
        const { service } = setup([]);

        await expect(service.getUser('nonexistent')).rejects.toThrow(
          NotFoundError,
        );

        await expect(service.getUser('nonexistent')).rejects.toMatchObject({
          code: 'NOT_FOUND',
          statusCode: 404,
        });
      });
    });

    // ============================================
    // TESTING CREATE OPERATIONS
    // ============================================
    describe('createUser', () => {
      const validCreateDTO = {
        email: 'new@example.com',
        name: 'New User',
        password: 'Password123',
      };

      test('creates user with valid data', async () => {
        const { service, userRepository, emailService, passwordService } =
          setup([]);

        const result = await service.createUser(validCreateDTO);

        // Verify result
        expect(result).toMatchObject({
          email: 'new@example.com',
          name: 'New User',
        });

        // Verify password was hashed
        expect(passwordService.hash).toHaveBeenCalledWith('Password123');

        // Verify welcome email was sent
        expect(emailService.sendWelcomeEmail).toHaveBeenCalledWith(
          'new@example.com',
          'New User',
        );

        // Verify user was persisted
        expect(userRepository.create).toHaveBeenCalled();
      });

      test('normalizes email to lowercase', async () => {
        const { service, userRepository } = setup([]);

        await service.createUser({
          ...validCreateDTO,
          email: 'NEW@EXAMPLE.COM',
        });

        expect(userRepository.create).toHaveBeenCalledWith(
          expect.objectContaining({
            email: 'new@example.com',
          }),
        );
      });

      test('assigns default role when not specified', async () => {
        const { service, userRepository } = setup([]);

        await service.createUser(validCreateDTO);

        expect(userRepository.create).toHaveBeenCalledWith(
          expect.objectContaining({
            role: UserRole.USER,
          }),
        );
      });

      test('throws ConflictError when email already exists', async () => {
        const existingUser = createUser({ email: 'existing@example.com' });
        const { service } = setup([existingUser]);

        await expect(
          service.createUser({
            ...validCreateDTO,
            email: 'existing@example.com',
          }),
        ).rejects.toThrow(ConflictError);
      });

      test('throws ValidationError with invalid email', async () => {
        const { service } = setup([]);

        await expect(
          service.createUser({
            ...validCreateDTO,
            email: 'invalid-email',
          }),
        ).rejects.toThrow(ValidationError);
      });

      test('throws ValidationError with weak password', async () => {
        const { service } = setup([]);

        await expect(
          service.createUser({
            ...validCreateDTO,
            password: 'weak',
          }),
        ).rejects.toThrow(ValidationError);
      });
    });

    // ============================================
    // TESTING UPDATE OPERATIONS
    // ============================================
    describe('updateUser', () => {
      test('updates user successfully', async () => {
        const existingUser = createUser({ id: 'user-123', name: 'Old Name' });
        const { service, userRepository } = setup([existingUser]);

        const result = await service.updateUser('user-123', {
          name: 'New Name',
        });

        expect(result.name).toBe('New Name');
        expect(userRepository.update).toHaveBeenCalledWith(
          'user-123',
          expect.objectContaining({ name: 'New Name' }),
        );
      });

      test('allows email change when new email is unique', async () => {
        const existingUser = createUser({
          id: 'user-123',
          email: 'old@example.com',
        });
        const { service } = setup([existingUser]);

        const result = await service.updateUser('user-123', {
          email: 'new@example.com',
        });

        expect(result.email).toBe('new@example.com');
      });

      test('throws ConflictError when new email is taken', async () => {
        const user1 = createUser({ id: 'user-1', email: 'user1@example.com' });
        const user2 = createUser({ id: 'user-2', email: 'user2@example.com' });
        const { service } = setup([user1, user2]);

        await expect(
          service.updateUser('user-1', { email: 'user2@example.com' }),
        ).rejects.toThrow(ConflictError);
      });

      test('throws NotFoundError for non-existent user', async () => {
        const { service } = setup([]);

        await expect(
          service.updateUser('nonexistent', { name: 'New Name' }),
        ).rejects.toThrow(NotFoundError);
      });
    });

    // ============================================
    // TESTING DELETE OPERATIONS
    // ============================================
    describe('deleteUser', () => {
      test('deletes existing user', async () => {
        const existingUser = createUser({ id: 'user-123' });
        const { service, userRepository } = setup([existingUser]);

        await service.deleteUser('user-123');

        expect(userRepository.delete).toHaveBeenCalledWith('user-123');
      });

      test('throws NotFoundError for non-existent user', async () => {
        const { service } = setup([]);

        await expect(service.deleteUser('nonexistent')).rejects.toThrow(
          NotFoundError,
        );
      });
    });

    // ============================================
    // TESTING AUTHORIZATION LOGIC
    // ============================================
    describe('changeUserRole', () => {
      test('allows admin to change roles', async () => {
        const admin = createAdmin({ id: 'admin-1' });
        const user = createUser({ id: 'user-1', role: UserRole.USER });
        const { service } = setup([admin, user]);

        const result = await service.changeUserRole(
          'user-1',
          UserRole.ADMIN,
          'admin-1',
        );

        expect(result.role).toBe(UserRole.ADMIN);
      });

      test('denies non-admin from changing roles', async () => {
        const user1 = createUser({ id: 'user-1', role: UserRole.USER });
        const user2 = createUser({ id: 'user-2', role: UserRole.USER });
        const { service } = setup([user1, user2]);

        await expect(
          service.changeUserRole('user-2', UserRole.ADMIN, 'user-1'),
        ).rejects.toThrow(ValidationError);
      });

      test('throws NotFoundError when admin does not exist', async () => {
        const user = createUser({ id: 'user-1' });
        const { service } = setup([user]);

        await expect(
          service.changeUserRole('user-1', UserRole.ADMIN, 'nonexistent'),
        ).rejects.toThrow(ValidationError);
      });

      test('throws NotFoundError when target user does not exist', async () => {
        const admin = createAdmin({ id: 'admin-1' });
        const { service } = setup([admin]);

        await expect(
          service.changeUserRole('nonexistent', UserRole.ADMIN, 'admin-1'),
        ).rejects.toThrow(NotFoundError);
      });
    });

    // ============================================
    // TESTING INTERACTIONS
    // ============================================
    describe('Interaction Verification', () => {
      test('does not send email if creation fails', async () => {
        const existingUser = createUser({ email: 'taken@example.com' });
        const { service, emailService } = setup([existingUser]);

        await expect(
          service.createUser({
            email: 'taken@example.com',
            name: 'New User',
            password: 'Password123',
          }),
        ).rejects.toThrow();

        expect(emailService.sendWelcomeEmail).not.toHaveBeenCalled();
      });

      test('calls dependencies in correct order', async () => {
        const { service, userRepository, emailService, passwordService } =
          setup([]);
        const callOrder: string[] = [];

        // Track call order
        userRepository.findByEmail.mockImplementation(async () => {
          callOrder.push('findByEmail');
          return null;
        });
        passwordService.hash.mockImplementation(async () => {
          callOrder.push('hash');
          return 'hashed';
        });
        userRepository.create.mockImplementation(async (data) => {
          callOrder.push('create');
          return { ...data, id: '1', createdAt: new Date(), updatedAt: new Date() } as any;
        });
        emailService.sendWelcomeEmail.mockImplementation(async () => {
          callOrder.push('sendEmail');
        });

        await service.createUser({
          email: 'test@example.com',
          name: 'Test',
          password: 'Password123',
        });

        expect(callOrder).toEqual([
          'findByEmail', // Check for existing user
          'hash', // Hash password
          'create', // Create user in DB
          'sendEmail', // Send welcome email
        ]);
      });
    });
  });
});
