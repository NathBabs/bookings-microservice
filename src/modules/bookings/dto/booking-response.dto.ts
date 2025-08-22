import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BookingStatus } from 'generated/prisma';
import { AuthResponseDto } from '../../auth/dto/auth-response.dto';

export class BookingResponseDto {
  @ApiProperty({
    description: 'Unique booking identifier',
    example: 'clm456def-abc1-2345-6789-123456789def',
    format: 'uuid',
  })
  id: string;

  @ApiProperty({
    description: 'Booking title',
    example: 'Team Meeting with Client',
  })
  title: string;

  @ApiPropertyOptional({
    description: 'Booking description',
    example: 'Discuss project requirements and timeline',
  })
  description?: string;

  @ApiProperty({
    description: 'Booking start time',
    example: '2024-01-20T10:00:00.000Z',
    format: 'date-time',
  })
  startTime: Date;

  @ApiProperty({
    description: 'Booking end time',
    example: '2024-01-20T11:00:00.000Z',
    format: 'date-time',
  })
  endTime: Date;

  @ApiProperty({
    description: 'Current booking status',
    enum: BookingStatus,
    example: BookingStatus.CONFIRMED,
  })
  status: BookingStatus;

  @ApiProperty({
    description: 'Provider user ID',
    example: 'clm123abc-def4-5678-9012-123456789abc',
  })
  providerId: string;

  @ApiProperty({
    description: 'User who created the booking',
    example: 'clm123abc-def4-5678-9012-123456789abc',
  })
  createdById: string;

  @ApiProperty({
    description: 'Whether reminder has been sent',
    example: false,
  })
  reminderSent: boolean;

  @ApiProperty({
    description: 'Booking creation timestamp',
    example: '2024-01-15T09:00:00.000Z',
    format: 'date-time',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2024-01-15T09:00:00.000Z',
    format: 'date-time',
  })
  updatedAt: Date;

  // Optional populated relations
  @ApiPropertyOptional({
    description: 'Provider user information',
    type: AuthResponseDto,
  })
  provider?: AuthResponseDto;

  @ApiPropertyOptional({
    description: 'Creator user information',
    type: AuthResponseDto,
  })
  createdBy?: AuthResponseDto;
}
