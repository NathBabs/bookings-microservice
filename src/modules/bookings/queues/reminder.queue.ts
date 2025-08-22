import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';

export interface ReminderJobData {
  bookingId: string;
  providerId: string;
  createdById: string;
  title: string;
  startTime: Date;
}

export const REMINDER_QUEUE = 'reminder-queue';

export interface ReminderJobData {
  bookingId: string;
  providerId: string;
  createdById: string;
  title: string;
  startTime: Date;
}

@Module({
  imports: [
    BullModule.forRoot({
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD,
      },
    }),
    BullModule.registerQueue({
      name: REMINDER_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    }),
  ],
  exports: [BullModule],
})
export class ReminderQueueModule {}
