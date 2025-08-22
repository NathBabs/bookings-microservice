import {
  IsString,
  IsDateString,
  IsOptional,
  IsNotEmpty,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCUID } from '../../../common/decorators/is-cuid.decorator';

export class CreateBookingDto {
  @ApiProperty({
    description: 'Booking title/name',
    example: 'Team Meeting with Client',
    minLength: 1,
  })
  @IsString({ message: 'Title must be a string' })
  @IsNotEmpty({ message: 'Title cannot be empty' })
  @Transform(({ value }) => value?.trim())
  title: string;

  @ApiPropertyOptional({
    description: 'Optional booking description',
    example: 'Discuss project requirements and timeline',
  })
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  @Transform(({ value }) => value?.trim())
  description?: string;

  @ApiProperty({
    description: 'Booking start time in ISO 8601 format (UTC)',
    example: '2024-01-20T10:00:00.000Z',
    format: 'date-time',
  })
  @IsDateString({}, { message: 'Start time must be a valid ISO date string' })
  startTime: string;

  @ApiProperty({
    description: 'Booking end time in ISO 8601 format (UTC)',
    example: '2024-01-20T11:00:00.000Z',
    format: 'date-time',
  })
  @IsDateString({}, { message: 'End time must be a valid ISO date string' })
  endTime: string;

  @ApiProperty({
    description: 'Provider user ID for the booking',
    example: 'clm123abc-def4-5678-9012-123456789abc',
    format: 'uuid',
  })
  @IsCUID({
    message: 'Provider ID must be a valid cuid',
  })
  providerId: string;
}
