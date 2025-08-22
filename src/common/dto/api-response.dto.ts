import { ApiProperty } from '@nestjs/swagger';

/**
 * Base API response structure for all endpoints
 * Generic type T represents the actual data being returned
 */
export class ApiResponseDto<T> {
  @ApiProperty({
    description: 'Actual response data',
    example: {},
  })
  data: T;

  @ApiProperty({
    description: 'Indicates if the request was successful',
    example: true,
  })
  success: boolean;

  @ApiProperty({
    description: 'Human-readable message about the operation result',
    example: 'Operation completed successfully',
  })
  message: string;
}
