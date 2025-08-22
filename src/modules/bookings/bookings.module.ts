import { Module } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { BookingsController } from './bookings.controller';
import { BookingsGateway } from './bookings.gateway';
import { ReminderProcessor } from './processors/reminder.processor';
import { ReminderScheduler } from './schedulers/reminder.scheduler';
import { ReminderService } from './services/reminder.service';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from '../prisma/prisma.module';
import { ReminderQueueModule } from './queues/reminder.queue';
import { RedisService } from '../redis/redis.service';

@Module({
  imports: [
    PrismaModule,
    ScheduleModule.forRoot(),
    ReminderQueueModule, // Bull queue configuration
  ],
  controllers: [BookingsController],
  providers: [
    BookingsService,
    BookingsGateway,
    RedisService,
    // Reminder system providers
    ReminderService,
    ReminderProcessor,
    ReminderScheduler,
  ],
  exports: [BookingsGateway],
})
export class BookingsModule {}
