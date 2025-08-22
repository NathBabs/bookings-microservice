import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../../prisma/prisma.service';
import { BookingStatus } from 'generated/prisma';
// import { REMINDER_QUEUE } from 'src/config/queue.config';
import { REMINDER_QUEUE, ReminderJobData } from '../queues/reminder.queue';

const REMINDER_TIME_MINUTES = 10;

// export interface ReminderJobData {
//   bookingId: string;
//   providerId: string;
//   createdById: string;
//   title: string;
//   startTime: Date;
// }

@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);

  constructor(
    private readonly prismaService: PrismaService,
    @InjectQueue(REMINDER_QUEUE) private readonly reminderQueue: Queue,
  ) {}

  /**
   * Find bookings that need reminders and enqueue jobs
   * Called by cron scheduler every 2 minutes
   */
  async scheduleReminders(): Promise<void> {
    try {
      this.logger.log('Starting reminder scheduling process');

      const now = new Date();
      const reminderTime = new Date(
        now.getTime() + REMINDER_TIME_MINUTES * 60 * 1000,
      );

      // Find bookings that:
      // 1. Start within the next 10-12 minutes (2-minute window for cron tolerance)
      // 2. Are in CONFIRMED status
      // 3. Haven't had reminder sent yet
      const bookingsNeedingReminder = await this.prismaService.booking.findMany(
        {
          where: {
            startTime: {
              gte: reminderTime,
              lte: new Date(reminderTime.getTime() + 2 * 60 * 1000), // 2-minute window
            },
            status: BookingStatus.CONFIRMED,
            reminderSent: false,
          },
          include: {
            provider: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            createdBy: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      );

      if (bookingsNeedingReminder.length === 0) {
        this.logger.log('No bookings found needing reminders');
        return;
      }

      this.logger.log(
        `Found ${bookingsNeedingReminder.length} bookings needing reminders`,
      );

      // Enqueue reminder jobs
      for (const booking of bookingsNeedingReminder) {
        const jobData: ReminderJobData = {
          bookingId: booking.id,
          providerId: booking.providerId,
          createdById: booking.createdById,
          title: booking.title,
          startTime: booking.startTime,
        };

        // Schedule the job to run at the exact reminder time
        const delay = reminderTime.getTime() - now.getTime();

        await this.reminderQueue.add('send-reminder', jobData, {
          delay: Math.max(0, delay),
          jobId: `reminder-${booking.id}`, // Prevent duplicate jobs
        });

        // mark booking reminder as sent
        await this.markReminderSent(booking.id);

        this.logger.log(
          `Enqueued reminder job for booking ${booking.id}, delay: ${delay}ms`,
        );
      }

      this.logger.log('Reminder scheduling completed successfully');
    } catch (error) {
      this.logger.error(
        `Failed to schedule reminders: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Mark booking reminder as sent
   */
  async markReminderSent(bookingId: string): Promise<void> {
    try {
      await this.prismaService.booking.update({
        where: { id: bookingId },
        data: { reminderSent: true },
      });

      this.logger.log(`Marked reminder as sent for booking ${bookingId}`);
    } catch (error) {
      this.logger.error(
        `Failed to mark reminder as sent for booking ${bookingId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Get queue statistics for monitoring
   */
  async getQueueStats(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    const [waiting, active, completed, failed] = await Promise.all([
      this.reminderQueue.getWaiting(),
      this.reminderQueue.getActive(),
      this.reminderQueue.getCompleted(),
      this.reminderQueue.getFailed(),
    ]);

    return {
      waiting: waiting.length,
      active: active.length,
      completed: completed.length,
      failed: failed.length,
    };
  }
}
