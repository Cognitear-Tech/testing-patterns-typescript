import { User, UserRole, CreateUserDTO, UpdateUserDTO, PaginationParams, PaginatedResult } from '../types';
import { IUserRepository } from '../repositories';
import { NotFoundError, ConflictError, ValidationError } from '../errors';
import { createUserSchema, updateUserSchema } from '../utils';

export interface IEmailService {
  sendWelcomeEmail(email: string, name: string): Promise<void>;
  sendPasswordResetEmail(email: string, token: string): Promise<void>;
}

export interface IPasswordService {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export class UserService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly emailService: IEmailService,
    private readonly passwordService: IPasswordService,
  ) {}

  async getUser(id: string): Promise<User> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundError('User', id);
    }
    return user;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    return this.userRepository.findByEmail(email);
  }

  async listUsers(params: PaginationParams): Promise<PaginatedResult<User>> {
    return this.userRepository.findAll(params);
  }

  async createUser(dto: CreateUserDTO): Promise<User> {
    const validation = createUserSchema.safeParse(dto);
    if (!validation.success) {
      throw new ValidationError('Invalid user data', {
        errors: validation.error.errors,
      });
    }

    const existingUser = await this.userRepository.findByEmail(dto.email);
    if (existingUser) {
      throw new ConflictError(`User with email ${dto.email} already exists`);
    }

    const hashedPassword = await this.passwordService.hash(dto.password);

    const user = await this.userRepository.create({
      email: dto.email.toLowerCase(),
      name: dto.name,
      role: dto.role || UserRole.USER,
    });

    await this.emailService.sendWelcomeEmail(user.email, user.name);

    return user;
  }

  async updateUser(id: string, dto: UpdateUserDTO): Promise<User> {
    const validation = updateUserSchema.safeParse(dto);
    if (!validation.success) {
      throw new ValidationError('Invalid update data', {
        errors: validation.error.errors,
      });
    }

    const existingUser = await this.userRepository.findById(id);
    if (!existingUser) {
      throw new NotFoundError('User', id);
    }

    if (dto.email && dto.email !== existingUser.email) {
      const userWithEmail = await this.userRepository.findByEmail(dto.email);
      if (userWithEmail) {
        throw new ConflictError(`Email ${dto.email} is already in use`);
      }
    }

    const updatedUser = await this.userRepository.update(id, {
      ...dto,
      email: dto.email?.toLowerCase(),
    });

    if (!updatedUser) {
      throw new NotFoundError('User', id);
    }

    return updatedUser;
  }

  async deleteUser(id: string): Promise<void> {
    const exists = await this.userRepository.findById(id);
    if (!exists) {
      throw new NotFoundError('User', id);
    }
    await this.userRepository.delete(id);
  }

  async changeUserRole(id: string, role: UserRole, adminId: string): Promise<User> {
    const admin = await this.userRepository.findById(adminId);
    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new ValidationError('Only admins can change user roles');
    }

    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundError('User', id);
    }

    const updated = await this.userRepository.update(id, { role });
    return updated!;
  }
}
