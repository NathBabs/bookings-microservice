import { ApiProperty } from '@nestjs/swagger';
import { BookingResponseDto } from './booking-response.dto';
import { PaginatedBookingsResponseDto } from './paginated-response.dto';

export class BookingSuccessResponseDto {
  @ApiProperty({ type: BookingResponseDto })
  data: BookingResponseDto;

  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'Login successful' })
  message: string;
}

export class PaginatedBookingsSuccessResponseDto {
  @ApiProperty({
    type: PaginatedBookingsResponseDto,
    description: 'Paginated bookings data with metadata',
  })
  data: PaginatedBookingsResponseDto;

  @ApiProperty({
    example: true,
    description: 'Indicates successful operation',
  })
  success: boolean;

  @ApiProperty({
    example: 'Upcoming bookings retrieved successfully',
    description: 'Human-readable success message',
  })
  message: string;
}
