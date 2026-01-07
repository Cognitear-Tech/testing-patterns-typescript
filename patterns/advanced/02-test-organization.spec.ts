/**
 * PATTERN: Test Organization
 *
 * Demonstrates best practices for organizing tests:
 * - Arrange-Act-Assert (AAA)
 * - Given-When-Then (BDD)
 * - Test naming conventions
 * - Setup/Teardown patterns
 */

import { UserService } from '../../src/services/user.service';
import { UserRole } from '../../src/types';
import {
  createUser,
  createMockUserRepository,
  createMockEmailService,
  createMockPasswordService,
  resetFactories,
} from '../fixtures';

// ============================================
// PATTERN: Arrange-Act-Assert (AAA)
// ============================================
describe('AAA Pattern', () => {
  beforeEach(() => resetFactories());

  test('creates user with valid data', async () => {
    // ARRANGE - Set up test dependencies and data
    const userRepository = createMockUserRepository([]);
    const emailService = createMockEmailService();
    const passwordService = createMockPasswordService();
    const service = new UserService(userRepository, emailService, passwordService);

    const userData = {
      email: 'test@example.com',
      name: 'Test User',
      password: 'Password123',
    };

    // ACT - Execute the code under test
    const result = await service.createUser(userData);

    // ASSERT - Verify the results
    expect(result.email).toBe('test@example.com');
    expect(result.name).toBe('Test User');
    expect(emailService.sendWelcomeEmail).toHaveBeenCalled();
  });
});

// ============================================
// PATTERN: Given-When-Then (BDD Style)
// ============================================
describe('User Registration', () => {
  beforeEach(() => resetFactories());

  describe('given a new user with valid data', () => {
    const validUserData = {
      email: 'newuser@example.com',
      name: 'New User',
      password: 'ValidPass123',
    };

    describe('when registering', () => {
      let result: any;
      let service: UserService;
      let emailService: any;

      beforeEach(async () => {
        const userRepository = createMockUserRepository([]);
        emailService = createMockEmailService();
        const passwordService = createMockPasswordService();
        service = new UserService(userRepository, emailService, passwordService);

        result = await service.createUser(validUserData);
      });

      test('then the user is created', () => {
        expect(result).toBeDefined();
        expect(result.email).toBe('newuser@example.com');
      });

      test('then a welcome email is sent', () => {
        expect(emailService.sendWelcomeEmail).toHaveBeenCalledWith(
          'newuser@example.com',
          'New User',
        );
      });

      test('then the user has default role', () => {
        expect(result.role).toBe(UserRole.USER);
      });
    });
  });

  describe('given an existing user email', () => {
    const existingUser = createUser({ email: 'existing@example.com' });

    describe('when registering with same email', () => {
      test('then it throws ConflictError', async () => {
        const userRepository = createMockUserRepository([existingUser]);
        const emailService = createMockEmailService();
        const passwordService = createMockPasswordService();
        const service = new UserService(
          userRepository,
          emailService,
          passwordService,
        );

        await expect(
          service.createUser({
            email: 'existing@example.com',
            name: 'Another User',
            password: 'Password123',
          }),
        ).rejects.toThrow('already exists');
      });
    });
  });
});

// ============================================
// PATTERN: Test Naming Conventions
// ============================================
describe('Test Naming Conventions', () => {
  beforeEach(() => resetFactories());

  // Convention 1: should_expectedBehavior_when_condition
  describe('Convention: should_when', () => {
    test('should_returnUser_when_userExists', async () => {
      const existingUser = createUser({ id: 'user-123' });
      const userRepository = createMockUserRepository([existingUser]);
      const service = new UserService(
        userRepository,
        createMockEmailService(),
        createMockPasswordService(),
      );

      const result = await service.getUser('user-123');

      expect(result).toEqual(existingUser);
    });

    test('should_throwNotFoundError_when_userDoesNotExist', async () => {
      const userRepository = createMockUserRepository([]);
      const service = new UserService(
        userRepository,
        createMockEmailService(),
        createMockPasswordService(),
      );

      await expect(service.getUser('nonexistent')).rejects.toThrow('not found');
    });
  });

  // Convention 2: methodName_condition_expectedResult
  describe('Convention: method_condition_result', () => {
    test('getUser_withValidId_returnsUser', async () => {
      const existingUser = createUser({ id: 'user-123' });
      const service = new UserService(
        createMockUserRepository([existingUser]),
        createMockEmailService(),
        createMockPasswordService(),
      );

      const result = await service.getUser('user-123');

      expect(result).toEqual(existingUser);
    });

    test('getUser_withInvalidId_throwsNotFoundError', async () => {
      const service = new UserService(
        createMockUserRepository([]),
        createMockEmailService(),
        createMockPasswordService(),
      );

      await expect(service.getUser('invalid')).rejects.toThrow();
    });
  });

  // Convention 3: it/test with descriptive sentence
  describe('Convention: Descriptive sentences', () => {
    test('returns the user when found by ID', async () => {
      const existingUser = createUser({ id: 'user-123' });
      const service = new UserService(
        createMockUserRepository([existingUser]),
        createMockEmailService(),
        createMockPasswordService(),
      );

      const result = await service.getUser('user-123');

      expect(result).toEqual(existingUser);
    });

    test('throws NotFoundError when user does not exist', async () => {
      const service = new UserService(
        createMockUserRepository([]),
        createMockEmailService(),
        createMockPasswordService(),
      );

      await expect(service.getUser('nonexistent')).rejects.toThrow();
    });
  });
});

// ============================================
// PATTERN: Setup/Teardown Best Practices
// ============================================
describe('Setup/Teardown Patterns', () => {
  // Shared state that needs setup/teardown
  let service: UserService;
  let userRepository: ReturnType<typeof createMockUserRepository>;
  let emailService: ReturnType<typeof createMockEmailService>;
  let passwordService: ReturnType<typeof createMockPasswordService>;

  // Run once before all tests in this describe block
  beforeAll(() => {
    // Good for expensive setup that doesn't change between tests
    // e.g., database connection, loading fixtures
    resetFactories();
  });

  // Run before each test
  beforeEach(() => {
    // Reset mocks and create fresh instances for isolation
    userRepository = createMockUserRepository([]);
    emailService = createMockEmailService();
    passwordService = createMockPasswordService();
    service = new UserService(userRepository, emailService, passwordService);
  });

  // Run after each test
  afterEach(() => {
    // Clean up any side effects
    jest.clearAllMocks();
  });

  // Run once after all tests
  afterAll(() => {
    // Clean up expensive resources
    // e.g., close database connections
  });

  test('test 1 has fresh mocks', async () => {
    await service.createUser({
      email: 'test1@example.com',
      name: 'Test 1',
      password: 'Password123',
    });

    expect(emailService.sendWelcomeEmail).toHaveBeenCalledTimes(1);
  });

  test('test 2 also has fresh mocks (independent of test 1)', async () => {
    await service.createUser({
      email: 'test2@example.com',
      name: 'Test 2',
      password: 'Password123',
    });

    // This passes because mocks were reset
    expect(emailService.sendWelcomeEmail).toHaveBeenCalledTimes(1);
  });
});

// ============================================
// PATTERN: Test Data Builders in Setup
// ============================================
describe('Builder Pattern in Setup', () => {
  const createTestContext = (options: {
    existingUsers?: ReturnType<typeof createUser>[];
    mockEmailToFail?: boolean;
  } = {}) => {
    const userRepository = createMockUserRepository(options.existingUsers ?? []);
    const emailService = createMockEmailService();
    const passwordService = createMockPasswordService();

    if (options.mockEmailToFail) {
      emailService.sendWelcomeEmail.mockRejectedValue(new Error('Email failed'));
    }

    const service = new UserService(userRepository, emailService, passwordService);

    return {
      service,
      userRepository,
      emailService,
      passwordService,
    };
  };

  test('creates user when no existing users', async () => {
    const { service } = createTestContext();

    const result = await service.createUser({
      email: 'new@example.com',
      name: 'New User',
      password: 'Password123',
    });

    expect(result.email).toBe('new@example.com');
  });

  test('fails when email already exists', async () => {
    const existingUser = createUser({ email: 'taken@example.com' });
    const { service } = createTestContext({ existingUsers: [existingUser] });

    await expect(
      service.createUser({
        email: 'taken@example.com',
        name: 'New User',
        password: 'Password123',
      }),
    ).rejects.toThrow();
  });
});
