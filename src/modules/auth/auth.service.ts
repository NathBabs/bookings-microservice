import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto, LoginResponseDto } from './dto/auth-response.dto';
import { JwtPayloadDto } from './dto/jwt-payload.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Register a new user with email, password, and role
   * Handles password hashing and duplicate email validation
   */
  async registerUser(registerData: RegisterDto): Promise<AuthResponseDto> {
    try {
      this.logger.log(
        `Attempting to register user with email: ${registerData.email}`,
      );

      // Check if user already exists
      const existingUser = await this.findUserByEmail(registerData.email);
      if (existingUser) {
        throw new ConflictException('User with this email already exists');
      }

      // Hash the password using Argon2
      const hashedPassword = await this.hashPassword(registerData.password);

      // Create the new user in database
      const newUser = await this.prismaService.user.create({
        data: {
          email: registerData.email,
          password: hashedPassword,
          name: registerData.name,
          role: registerData.role,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      this.logger.log(`Successfully registered user: ${newUser.email}`);
      return newUser;
    } catch (error) {
      this.logger.error(
        `Failed to register user: ${error.message}`,
        error.stack,
      );

      if (error instanceof ConflictException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to register user. Please try again',
      );
    }
  }

  /**
   * Authenticate user with email and password
   * Returns user data with JWT access token
   */
  async loginUser(loginData: LoginDto): Promise<LoginResponseDto> {
    try {
      this.logger.log(`Attempting login for user: ${loginData.email}`);

      // Find user by email including password for verification
      const user = await this.prismaService.user.findUnique({
        where: { email: loginData.email },
        select: {
          id: true,
          email: true,
          password: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      if (!user) {
        throw new UnauthorizedException('Invalid email or password');
      }

      if (!user.isActive) {
        throw new UnauthorizedException('Account has been deactivated');
      }

      // Verify password using Argon2
      const isPasswordValid = await this.verifyPassword(
        user.password,
        loginData.password,
      );
      if (!isPasswordValid) {
        throw new UnauthorizedException('Invalid email or password');
      }

      // Generate JWT token
      const accessToken = await this.generateAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      // Remove password from response
      const { password, ...userWithoutPassword } = user;

      this.logger.log(`Successfully authenticated user: ${user.email}`);

      return {
        user: userWithoutPassword,
        accessToken,
      };
    } catch (error) {
      this.logger.error(
        `Login failed for user ${loginData.email}: ${error.message}`,
        error.stack,
      );

      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new InternalServerErrorException('Login failed. Please try again');
    }
  }

  /**
   * Validate JWT payload and return user data
   * Used by JWT strategy for protected routes
   */
  async validateJwtPayload(payload: JwtPayloadDto): Promise<AuthResponseDto> {
    try {
      const user = await this.prismaService.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      if (!user || !user.isActive) {
        throw new UnauthorizedException(
          'User not found or account deactivated',
        );
      }

      return user;
    } catch (error) {
      this.logger.error(
        `JWT validation failed for user ID ${payload.sub}: ${error.message}`,
      );

      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException('Invalid authentication token');
    }
  }

  /**
   * Find user by email address
   * Helper method for user lookup
   */
  private async findUserByEmail(email: string): Promise<any> {
    try {
      return await this.prismaService.user.findUnique({
        where: { email },
        select: { id: true, email: true },
      });
    } catch (error) {
      this.logger.error(`Error finding user by email: ${error.message}`);
      throw new InternalServerErrorException('Database query failed');
    }
  }

  /**
   * Hash password using Argon2
   * More secure than bcrypt with better resistance to attacks
   */
  private async hashPassword(plainTextPassword: string): Promise<string> {
    try {
      return await argon2.hash(plainTextPassword, {
        type: argon2.argon2id,
        memoryCost: 2 ** 16,
        timeCost: 3,
        parallelism: 1,
      });
    } catch (error) {
      this.logger.error(`Password hashing failed: ${error.message}`);
      throw new BadRequestException('Password processing failed');
    }
  }

  /**
   * Verify password against hash using Argon2
   * Returns boolean indicating if password matches
   */
  private async verifyPassword(
    hashedPassword: string,
    plainTextPassword: string,
  ): Promise<boolean> {
    try {
      return await argon2.verify(hashedPassword, plainTextPassword);
    } catch (error) {
      this.logger.error(`Password verification failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Generate JWT access token with user payload
   * Token contains user ID, email, and role for authorization
   */
  private async generateAccessToken(payload: JwtPayloadDto): Promise<string> {
    try {
      return this.jwtService.signAsync(payload);
    } catch (error) {
      this.logger.error(`Token generation failed: ${error.message}`);
      throw new InternalServerErrorException(
        'Authentication token generation failed',
      );
    }
  }
}
