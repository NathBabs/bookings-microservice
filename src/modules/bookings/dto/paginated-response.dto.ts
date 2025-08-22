import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BookingResponseDto } from './booking-response.dto';

export class PaginationMetaDto {
  @ApiProperty({
    description: 'Total number of items in current page',
    example: 10,
  })
  count: number;

  @ApiProperty({
    description: 'Whether there are more items available',
    example: true,
  })
  hasNext: boolean;

  @ApiPropertyOptional({
    description: 'Cursor for next page',
    example: 'clm456def-abc1-2345-6789-123456789def_2024-01-20T10:00:00.000Z',
  })
  nextCursor?: string;

  @ApiProperty({
    description: 'Current page limit',
    example: 10,
  })
  limit: number;
}

export class PaginatedBookingsResponseDto {
  @ApiProperty({
    description: 'List of bookings',
    type: [BookingResponseDto],
  })
  bookings: BookingResponseDto[];

  @ApiProperty({
    description: 'Pagination metadata',
    type: PaginationMetaDto,
  })
  pagination: PaginationMetaDto;
}
