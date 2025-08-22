import { UserRole } from 'generated/prisma';

export interface JwtPayloadDto {
  sub: string; // user id
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}
