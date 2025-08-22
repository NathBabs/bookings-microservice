import { Global, Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { BookingsModule } from './bookings/bookings.module';
import { HealthModule } from './health/health.module';

@Global()
@Module({
  imports: [AuthModule, BookingsModule, PrismaModule, HealthModule],
  providers: [],
})
export class Modules {}
