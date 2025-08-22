import { Test, TestingModule } from '@nestjs/testing';
import { BookingsService } from './bookings.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UserRole, BookingStatus } from 'generated/prisma';
import { BookingsGateway, BOOKING_EVENTS } from './bookings.gateway';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

// Mocks
const mockPrismaService = {
  booking: {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
  },
};

const mockBookingsGateway = {
  notify: jest.fn(),
};

describe('BookingsService', () => {
  let service: BookingsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: BookingsGateway,
          useValue: mockBookingsGateway,
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createBooking', () => {
    const createBookingDto: CreateBookingDto = {
      title: 'Test Booking',
      providerId: 'provider-id',
      startTime: new Date(Date.now() + 100000).toISOString(),
      endTime: new Date(Date.now() + 3600000).toISOString(),
    };
    const mockUserId = 'user-id';

    it('should create and return a booking, and notify gateway', async () => {
      const expectedBooking = {
        id: 'booking-id',
        createdById: mockUserId,
        status: BookingStatus.PENDING,
        createdAt: new Date(),
        ...createBookingDto,
      };

      // Setup mocks for a successful creation
      mockPrismaService.user.findUnique.mockResolvedValue({ isActive: true });
      mockPrismaService.booking.findFirst.mockResolvedValue(null);
      mockPrismaService.booking.create.mockResolvedValue(expectedBooking as any);

      const result = await service.createBooking(createBookingDto, mockUserId);

      // Assertions
      expect(mockPrismaService.booking.create).toHaveBeenCalled();
      expect(mockBookingsGateway.notify).toHaveBeenCalledWith(
        BOOKING_EVENTS.CREATED,
        expect.any(Object),
      );
      expect(result).toEqual(expectedBooking);
    });

    it('should throw BadRequestException for past start time', async () => {
      const pastDto = {
        ...createBookingDto,
        startTime: new Date(Date.now() - 100000).toISOString(),
      };
      await expect(service.createBooking(pastDto, mockUserId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException if provider does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      await expect(
        service.createBooking(createBookingDto, mockUserId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException for double booking', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ isActive: true });
      mockPrismaService.booking.findFirst.mockResolvedValue({ id: 'some-id' }); // Simulate conflict
      await expect(
        service.createBooking(createBookingDto, mockUserId),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('getUpcomingBookings', () => {
    it('should return a paginated list of upcoming bookings', async () => {
      const paginationDto = { cursor: null, limit: 10 };
      const mockBookings = [{ id: '1' }, { id: '2' }];

      mockPrismaService.booking.findMany.mockResolvedValue(mockBookings as any);

      const result = await service.getUpcomingBookings(
        'user-id',
        UserRole.PROVIDER,
        paginationDto,
      );

      expect(mockPrismaService.booking.findMany).toHaveBeenCalled();
      expect(result.bookings).toEqual(mockBookings);
    });
  });
});
