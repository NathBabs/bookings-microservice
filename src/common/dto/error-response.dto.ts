import { ApiProperty } from '@nestjs/swagger';

/**
 * Standard error response structure
 * Used for all error scenarios across the API
 */
export class ErrorResponseDto {
  @ApiProperty({
    description: 'Indicates the request failed',
    example: false,
  })
  success: boolean;

  @ApiProperty({
    description: 'Error message describing what went wrong',
    example: 'User with this email already exists',
  })
  message: string;

  @ApiProperty({
    description: 'HTTP error type',
    example: 'Conflict',
  })
  error: string;

  @ApiProperty({
    description: 'HTTP status code',
    example: 409,
  })
  statusCode: number;

  @ApiProperty({
    description: 'Timestamp when the error occurred',
    example: '2024-01-15T10:30:00.000Z',
    format: 'date-time',
  })
  timestamp: string;

  @ApiProperty({
    description: 'API endpoint path where error occurred',
    example: '/auth/register',
  })
  path: string;
}
