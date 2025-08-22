import { SetMetadata } from '@nestjs/common';
import { UserRole } from 'generated/prisma';
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthResponseDto } from '../dto/auth-response.dto';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/**
 * Custom decorator to extract authenticated user from request
 * Use as @CurrentUser() in controller methods
 */
export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): AuthResponseDto => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
