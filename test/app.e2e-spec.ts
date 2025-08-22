import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/modules/prisma/prisma.service';
import { User } from 'generated/prisma';
import * as argon2 from 'argon2';
import { CreateBookingDto } from '../src/modules/bookings/dto/create-booking.dto';

describe('AppController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let providerUser: User;
  let jwtToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = app.get(PrismaService);

    // Connect to the database
    await prisma.$connect();

    // Clean up database before tests
    await prisma.booking.deleteMany();
    await prisma.user.deleteMany();

    // Hash the password before creating the test user
    const hashedPassword = await argon2.hash('password123');

    // Create a test user to authenticate with
    providerUser = await prisma.user.create({
      data: {
        email: 'e2e-provider@test.com',
        name: 'E2E Provider',
        password: hashedPassword, // Use the hashed password
        role: 'PROVIDER',
      },
    });
  });

  afterAll(async () => {
    // Clean up database after tests
    await prisma.booking.deleteMany();
    await prisma.user.deleteMany();
    
    // Disconnect from the database
    await prisma.$disconnect();
    
    await app.close();
  });

  describe('Auth', () => {
    it('/auth/login (POST) - should authenticate and return a JWT', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: providerUser.email,
          password: 'password123',
        })
        .expect(200);

      expect(res.body.data).toHaveProperty('accessToken');
      jwtToken = res.body.data.accessToken;
    });
  });

  describe('Bookings', () => {
    let bookingId: string;

    it('/bookings (POST) - should create a new booking for an authenticated user', async () => {
      const createBookingDto: CreateBookingDto = {
        title: 'E2E Test Booking',
        providerId: providerUser.id,
        startTime: new Date(Date.now() + 3600000).toISOString(), // 1 hour from now
        endTime: new Date(Date.now() + 7200000).toISOString(), // 2 hours from now
      };

      const res = await request(app.getHttpServer())
        .post('/bookings')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send(createBookingDto)
        .expect(201);

      expect(res.body).toBeDefined();
      expect(res.body.data.provider.id).toEqual(createBookingDto.providerId);
      expect(res.body.data.status).toEqual('PENDING');
      bookingId = res.body.data.id;
    });

    it('/bookings/:id (GET) - should retrieve the created booking', async () => {
      expect(bookingId).toBeDefined();

      await request(app.getHttpServer())
        .get(`/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${jwtToken}`)
        .expect(200)
        .then((res) => {
          expect(res.body.success).toBe(true);
          expect(res.body.data.id).toEqual(bookingId);
          expect(res.body.data.provider.id).toEqual(providerUser.id);
        });
    });
  });
});
