import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from 'generated/prisma';

export class AuthResponseDto {
  @ApiProperty({
    description: 'Unique user identifier',
    example: 'clm123abc-def4-5678-9012-123456789abc',
    format: 'uuid',
  })
  id: string;

  @ApiProperty({
    description: 'User email address',
    example: 'john.doe@example.com',
    format: 'email',
  })
  email: string;

  @ApiProperty({
    description: 'Full name of the user',
    example: 'John Doe',
  })
  name: string;

  @ApiProperty({
    description: 'User role in the system',
    enum: UserRole,
    example: UserRole.PROVIDER,
  })
  role: UserRole;

  @ApiProperty({
    description: 'Whether the user account is active',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Account creation timestamp',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  createdAt: Date;
}

export class LoginResponseDto {
  @ApiProperty({
    description: 'Authenticated user information',
    type: AuthResponseDto,
  })
  user: AuthResponseDto;

  @ApiProperty({
    description: 'JWT access token for authenticated requests',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;
}
