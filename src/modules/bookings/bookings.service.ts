import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  InternalServerErrorException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { UserRole, BookingStatus } from 'generated/prisma';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { BookingResponseDto } from './dto/booking-response.dto';
import { PaginationDto } from './dto/pagination.dto';
import {
  PaginatedBookingsResponseDto,
  PaginationMetaDto,
} from './dto/paginated-response.dto';
import { BOOKING_EVENTS, BookingsGateway } from './bookings.gateway';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  // Valid status transitions mapping
  private readonly statusTransitions: Record<BookingStatus, BookingStatus[]> = {
    [BookingStatus.PENDING]: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
    [BookingStatus.CONFIRMED]: [
      BookingStatus.COMPLETED,
      BookingStatus.CANCELLED,
    ],
    [BookingStatus.COMPLETED]: [],
    [BookingStatus.CANCELLED]: [], // Final state
  };

  constructor(
    private readonly prismaService: PrismaService,
    private readonly bookingsGateway: BookingsGateway,
  ) {}

  /**
   * Create a new booking with conflict detection
   * Validates time ranges, provider existence, and prevents double booking
   */
  async createBooking(
    bookingData: CreateBookingDto,
    createdById: string,
  ): Promise<BookingResponseDto> {
    try {
      this.logger.log(
        `Creating booking for provider ${bookingData.providerId} by user ${createdById}`,
      );

      // Parse and validate date strings
      const startTime = new Date(bookingData.startTime);
      const endTime = new Date(bookingData.endTime);

      this.validateBookingTimes(startTime, endTime);

      // Verify provider exists and is active
      await this.validateProviderExists(bookingData.providerId);

      // Check for booking conflicts using database constraint
      await this.checkBookingConflicts(bookingData.providerId, startTime);

      const newBooking = await this.prismaService.booking.create({
        data: {
          title: bookingData.title,
          description: bookingData.description,
          startTime,
          endTime,
          providerId: bookingData.providerId,
          createdById,
          status: BookingStatus.PENDING,
        },
        include: {
          provider: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
        },
      });

      // Broadcast reminder sent event to all connected clients
      let { id, ...rest } = newBooking;
      this.bookingsGateway.notify(BOOKING_EVENTS.CREATED, {
        bookingId: id,
        timestamp: rest.createdAt.toISOString(),
        ...rest,
      });

      this.logger.log(`Successfully created booking: ${newBooking.id}`);
      return newBooking;
    } catch (error) {
      this.logger.error(
        `Failed to create booking: ${error.message}`,
        error.stack,
      );

      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      // Handle unique constraint violation from database
      if (
        error.code === 'P2002' &&
        error.meta?.target?.includes('providerId')
      ) {
        throw new ConflictException(
          'A booking already exists for this provider at the specified time',
        );
      }

      throw new InternalServerErrorException(
        'Failed to create booking. Please try again',
      );
    }
  }

  /**
   * Get booking by ID with role-based access control
   * Providers can only access their own bookings, admins can access all
   */
  async getBookingById(
    bookingId: string,
    currentUserId: string,
    userRole: UserRole,
  ): Promise<BookingResponseDto> {
    try {
      this.logger.log(
        `Fetching booking ${bookingId} for user ${currentUserId}`,
      );

      const booking = await this.prismaService.booking.findUnique({
        where: { id: bookingId },
        include: {
          provider: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
        },
      });

      if (!booking) {
        throw new NotFoundException(`Booking with ID ${bookingId} not found`);
      }

      // Role-based access control
      if (
        userRole !== UserRole.ADMIN &&
        booking.providerId !== currentUserId &&
        booking.createdById !== currentUserId
      ) {
        throw new ForbiddenException(
          'You can only access your own bookings or bookings you created',
        );
      }

      this.logger.log(`Successfully retrieved booking: ${booking.id}`);
      return booking;
    } catch (error) {
      this.logger.error(
        `Failed to fetch booking ${bookingId}: ${error.message}`,
        error.stack,
      );

      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to retrieve booking information',
      );
    }
  }

  /**
   * Get upcoming bookings with cursor-based pagination
   * Returns bookings with start time in the future and status PENDING or CONFIRMED
   */
  async getUpcomingBookings(
    currentUserId: string,
    userRole: UserRole,
    paginationDto: PaginationDto,
  ): Promise<PaginatedBookingsResponseDto> {
    try {
      this.logger.log(
        `Fetching upcoming bookings for user ${currentUserId} with limit ${paginationDto.limit}`,
      );

      const now = new Date();
      const limit = paginationDto.limit || 10;

      // Build where clause based on user role
      const whereClause: any = {
        startTime: { gt: now },
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
      };

      // Providers can only see their own bookings
      if (userRole !== UserRole.ADMIN) {
        whereClause.OR = [
          { providerId: currentUserId },
          { createdById: currentUserId },
        ];
      }

      // Handle cursor-based pagination
      if (paginationDto.cursor) {
        const [cursorId, cursorTime] = this.parseCursor(paginationDto.cursor);
        whereClause.OR = [
          {
            startTime: { gt: new Date(cursorTime) },
          },
          {
            startTime: new Date(cursorTime),
            id: { gt: cursorId },
          },
        ];
      }

      const bookings = await this.prismaService.booking.findMany({
        where: whereClause,
        include: {
          provider: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
        },
        orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
        take: limit + 1, // Take one extra to check if there's a next page
      });

      const hasNext = bookings.length > limit;
      const resultBookings = hasNext ? bookings.slice(0, limit) : bookings;

      const pagination: PaginationMetaDto = {
        count: resultBookings.length,
        hasNext,
        nextCursor: hasNext
          ? this.createCursor(
              resultBookings[resultBookings.length - 1].id,
              resultBookings[resultBookings.length - 1].startTime,
            )
          : undefined,
        limit,
      };

      this.logger.log(
        `Successfully retrieved ${resultBookings.length} upcoming bookings`,
      );

      return {
        bookings: resultBookings,
        pagination,
      };
    } catch (error) {
      this.logger.error(
        `Failed to fetch upcoming bookings: ${error.message}`,
        error.stack,
      );

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to retrieve upcoming bookings',
      );
    }
  }

  /**
   * Get past bookings with cursor-based pagination
   * Returns completed bookings with start time in the past
   */
  async getPastBookings(
    currentUserId: string,
    userRole: UserRole,
    paginationDto: PaginationDto,
  ): Promise<PaginatedBookingsResponseDto> {
    try {
      this.logger.log(
        `Fetching past bookings for user ${currentUserId} with limit ${paginationDto.limit}`,
      );

      const now = new Date();
      const limit = paginationDto.limit || 10;

      // Build where clause based on user role
      const whereClause: any = {
        startTime: { lt: now },
        status: BookingStatus.COMPLETED,
      };

      // Providers can only see their own bookings
      if (userRole !== UserRole.ADMIN) {
        whereClause.OR = [
          { providerId: currentUserId },
          { createdById: currentUserId },
        ];
      }

      // Handle cursor-based pagination
      if (paginationDto.cursor) {
        const [cursorId, cursorTime] = this.parseCursor(paginationDto.cursor);
        whereClause.OR = [
          {
            startTime: { lt: new Date(cursorTime) },
          },
          {
            startTime: new Date(cursorTime),
            id: { lt: cursorId },
          },
        ];
      }

      const bookings = await this.prismaService.booking.findMany({
        where: whereClause,
        include: {
          provider: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
        },
        orderBy: [{ startTime: 'desc' }, { id: 'desc' }], // Most recent first
        take: limit + 1, // Take one extra to check if there's a next page
      });

      const hasNext = bookings.length > limit;
      const resultBookings = hasNext ? bookings.slice(0, limit) : bookings;

      const pagination: PaginationMetaDto = {
        count: resultBookings.length,
        hasNext,
        nextCursor: hasNext
          ? this.createCursor(
              resultBookings[resultBookings.length - 1].id,
              resultBookings[resultBookings.length - 1].startTime,
            )
          : undefined,
        limit,
      };

      this.logger.log(
        `Successfully retrieved ${resultBookings.length} past bookings`,
      );

      return {
        bookings: resultBookings,
        pagination,
      };
    } catch (error) {
      this.logger.error(
        `Failed to fetch past bookings: ${error.message}`,
        error.stack,
      );

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to retrieve past bookings',
      );
    }
  }

  /**
   * Update booking status with state machine validation
   * Ensures only valid status transitions are allowed
   */
  async updateBookingStatus(
    bookingId: string,
    statusUpdate: UpdateBookingStatusDto,
    currentUserId: string,
    userRole: UserRole,
  ): Promise<BookingResponseDto> {
    try {
      this.logger.log(
        `Updating booking ${bookingId} status to ${statusUpdate.status} by user ${currentUserId}`,
      );

      // First get the current booking
      const existingBooking = await this.getBookingById(
        bookingId,
        currentUserId,
        userRole,
      );

      // Validate status transition
      this.validateStatusTransition(
        existingBooking.status,
        statusUpdate.status,
      );

      const updatedBooking = await this.prismaService.booking.update({
        where: { id: bookingId },
        data: { status: statusUpdate.status },
        include: {
          provider: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              isActive: true,
              createdAt: true,
            },
          },
        },
      });

      this.logger.log(
        `Successfully updated booking ${bookingId} status to ${statusUpdate.status}`,
      );

      return updatedBooking;
    } catch (error) {
      this.logger.error(
        `Failed to update booking status: ${error.message}`,
        error.stack,
      );

      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to update booking status');
    }
  }

  /**
   * Validate booking start and end times
   */
  private validateBookingTimes(startTime: Date, endTime: Date): void {
    const now = new Date();

    if (startTime <= now) {
      throw new BadRequestException('Booking start time must be in the future');
    }

    if (endTime <= startTime) {
      throw new BadRequestException('End time must be after start time');
    }

    // Optional: Validate booking duration (e.g., max 8 hours)
    const durationHours =
      (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);
    if (durationHours > 8) {
      throw new BadRequestException('Booking duration cannot exceed 8 hours');
    }
  }

  /**
   * Validate that provider exists and is active
   */
  private async validateProviderExists(providerId: string): Promise<void> {
    const provider = await this.prismaService.user.findUnique({
      where: { id: providerId },
      select: { id: true, isActive: true, role: true },
    });

    if (!provider) {
      throw new NotFoundException(`Provider with ID ${providerId} not found`);
    }

    if (!provider.isActive) {
      throw new BadRequestException('Provider account is not active');
    }
  }

  /**
   * Check for booking conflicts at the specified time
   */
  private async checkBookingConflicts(
    providerId: string,
    startTime: Date,
  ): Promise<void> {
    const conflictingBooking = await this.prismaService.booking.findFirst({
      where: {
        providerId,
        startTime,
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
      },
      select: { id: true },
    });

    if (conflictingBooking) {
      throw new ConflictException(
        'A booking already exists for this provider at the specified time',
      );
    }
  }

  /**
   * Validate status transitions
   */
  private validateStatusTransition(
    currentStatus: BookingStatus,
    newStatus: BookingStatus,
  ): void {
    const allowedTransitions = this.statusTransitions[currentStatus] || [];

    if (!allowedTransitions.includes(newStatus)) {
      throw new BadRequestException(
        `Cannot transition from ${currentStatus} to ${newStatus}`,
      );
    }
  }

  /**
   * Create cursor for pagination
   */
  private createCursor(id: string, timestamp: Date): string {
    return `${id}_${timestamp.toISOString()}`;
  }

  /**
   * Parse cursor for pagination
   */
  private parseCursor(cursor: string): [string, string] {
    try {
      const [id, timestamp] = cursor.split('_');
      if (!id || !timestamp) {
        throw new Error('Invalid cursor format');
      }
      return [id, timestamp];
    } catch (error) {
      throw new BadRequestException('Invalid pagination cursor');
    }
  }
}
