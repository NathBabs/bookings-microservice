import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from 'generated/prisma';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { CurrentUser, Roles } from '../auth/decorators/roles.decorator';
import { AuthResponseDto } from '../auth/dto/auth-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { PaginationDto } from './dto/pagination.dto';
import {
  BookingSuccessResponseDto,
  PaginatedBookingsSuccessResponseDto,
} from './dto/swagger-response.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { ParseCUIDPipe } from '../../common/pipes/cuid.pipe';

@ApiTags('Bookings')
@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth('JWT-auth')
@ApiUnauthorizedResponse({
  description: 'Invalid or missing JWT token',
  type: ErrorResponseDto,
})
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  /**
   * Create a new booking
   * Available to both providers and admins
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.PROVIDER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Create new booking',
    description: 'Create a new booking with specified details and time slot',
  })
  @ApiBody({
    type: CreateBookingDto,
    description: 'Booking creation details',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Booking created successfully',
    type: BookingSuccessResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid input data, validation errors, or invalid time range',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Provider not found or inactive',
    type: ErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Booking conflict - time slot already taken',
    type: ErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Insufficient permissions',
    type: ErrorResponseDto,
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error during booking creation',
    type: ErrorResponseDto,
  })
  async createBooking(
    @Body() createBookingDto: CreateBookingDto,
    @CurrentUser() currentUser: AuthResponseDto,
  ) {
    const bookingData = await this.bookingsService.createBooking(
      createBookingDto,
      currentUser.id,
    );

    return {
      data: bookingData,
      success: true,
      message: 'Booking created successfully',
    };
  }

  /**
   * Get upcoming bookings with pagination
   * Returns bookings with future start times and active status
   */
  @Get('upcoming')
  @Roles(UserRole.PROVIDER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get upcoming bookings',
    description:
      'Retrieve paginated list of upcoming bookings (future start times)',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Pagination cursor for next page',
    example: 'clm456def-abc1-2345-6789-123456789def_2024-01-20T10:00:00.000Z',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of items per page (max 50)',
    example: 10,
    type: 'number',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Upcoming bookings retrieved successfully',
    type: PaginatedBookingsSuccessResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid pagination parameters',
    type: ErrorResponseDto,
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error while retrieving bookings',
    type: ErrorResponseDto,
  })
  async getUpcomingBookings(
    @Query() paginationDto: PaginationDto,
    @CurrentUser() currentUser: AuthResponseDto,
  ) {
    const bookingsData = await this.bookingsService.getUpcomingBookings(
      currentUser.id,
      currentUser.role,
      paginationDto,
    );

    return {
      data: bookingsData,
      success: true,
      message: 'Upcoming bookings retrieved successfully',
    };
  }

  /**
   * Get booking by ID
   * Providers can only access their own bookings, admins can access all
   */
  @Get(':id')
  @Roles(UserRole.PROVIDER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get booking by ID',
    description: 'Retrieve specific booking details by ID (role-based access)',
  })
  @ApiParam({
    name: 'id',
    description: 'Booking unique identifier',
    example: 'clm456def-abc1-2345-6789-123456789def',
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Booking retrieved successfully',
    type: BookingSuccessResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Booking not found',
    type: ErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Access denied - can only view your own bookings',
    type: ErrorResponseDto,
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error while retrieving booking',
    type: ErrorResponseDto,
  })
  async getBookingById(
    @Param('id', ParseCUIDPipe) bookingId: string,
    @CurrentUser() currentUser: AuthResponseDto,
  ) {
    const bookingData = await this.bookingsService.getBookingById(
      bookingId,
      currentUser.id,
      currentUser.role,
    );

    return {
      data: bookingData,
      success: true,
      message: 'Booking retrieved successfully',
    };
  }

  /**
   * Get past bookings with pagination
   * Returns completed bookings with past start times
   */
  @Get('status/past')
  @Roles(UserRole.PROVIDER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get past bookings',
    description:
      'Retrieve paginated list of completed bookings (past start times)',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Pagination cursor for next page',
    example: 'clm456def-abc1-2345-6789-123456789def_2024-01-15T14:00:00.000Z',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of items per page (max 50)',
    example: 10,
    type: 'number',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Past bookings retrieved successfully',
    type: PaginatedBookingsSuccessResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid pagination parameters',
    type: ErrorResponseDto,
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error while retrieving bookings',
    type: ErrorResponseDto,
  })
  async getPastBookings(
    @Query() paginationDto: PaginationDto,
    @CurrentUser() currentUser: AuthResponseDto,
  ) {
    const bookingsData = await this.bookingsService.getPastBookings(
      currentUser.id,
      currentUser.role,
      paginationDto,
    );

    return {
      data: bookingsData,
      success: true,
      message: 'Past bookings retrieved successfully',
    };
  }

  /**
   * Update booking status
   * Change booking status following state machine rules
   */
  @Patch(':id/status')
  @Roles(UserRole.PROVIDER, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update booking status',
    description: 'Update booking status following valid state transitions',
  })
  @ApiParam({
    name: 'id',
    description: 'Booking unique identifier',
    example: 'clm456def-abc1-2345-6789-123456789def',
    format: 'uuid',
  })
  @ApiBody({
    type: UpdateBookingStatusDto,
    description: 'New booking status',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Booking status updated successfully',
    type: BookingSuccessResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid status transition or input data',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Booking not found',
    type: ErrorResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Access denied - can only update your own bookings',
    type: ErrorResponseDto,
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error while updating status',
    type: ErrorResponseDto,
  })
  async updateBookingStatus(
    @Param('id', ParseCUIDPipe) bookingId: string,
    @Body() updateStatusDto: UpdateBookingStatusDto,
    @CurrentUser() currentUser: AuthResponseDto,
  ) {
    const updatedBooking = await this.bookingsService.updateBookingStatus(
      bookingId,
      updateStatusDto,
      currentUser.id,
      currentUser.role,
    );

    return {
      data: updatedBooking,
      success: true,
      message: 'Booking status updated successfully',
    };
  }
}
