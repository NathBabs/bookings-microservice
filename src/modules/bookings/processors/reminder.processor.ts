import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
// import { REMINDER_QUEUE, ReminderJobData } from '../queues/reminder.queue';
import { ReminderService } from '../services/reminder.service';
import { BOOKING_EVENTS, BookingsGateway } from '../bookings.gateway';
import { PrismaService } from '../../prisma/prisma.service';
import { REMINDER_QUEUE, ReminderJobData } from '../queues/reminder.queue';

// const BOOKING_EVENTS = {
//   REMINDER_SENT: 'booking.reminder_sent',
// };

@Processor(REMINDER_QUEUE)
export class ReminderProcessor {
  private readonly logger = new Logger(ReminderProcessor.name);

  constructor(
    private readonly reminderService: ReminderService,
    private readonly bookingsGateway: BookingsGateway,
    private readonly prismaService: PrismaService,
  ) {}

  @Process('send-reminder')
  async sendReminderJob(job: Job<ReminderJobData>): Promise<void> {
    const { bookingId, providerId, createdById, title, startTime } = job.data;

    try {
      this.logger.log(`Processing reminder job for booking ${bookingId}`);

      // Check if booking is still valid for reminder
      const isValid = await this.validateBookingForReminder(bookingId);
      if (!isValid) {
        this.logger.warn(
          `Skipping reminder for booking ${bookingId} - no longer valid`,
        );
        return;
      }

      // Create reminder notification payload
      const reminderPayload = {
        bookingId,
        title,
        startTime: startTime.toISOString(),
        message: `Reminder: Your booking "${title}" starts in 10 minutes`,
        type: 'booking_reminder',
        timestamp: new Date().toISOString(),
      };

      // Mark reminder as sent in database
      // await this.reminderService.markReminderSent(bookingId);

      // Broadcast reminder sent event to all connected clients
      this.bookingsGateway.notify(
        BOOKING_EVENTS.REMINDER_SENT,
        reminderPayload,
      );

      this.logger.log(
        `Successfully processed reminder for booking ${bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process reminder job for booking ${bookingId}: ${error.message}`,
        error.stack,
      );
      throw error; // Bull will handle retries
    }
  }

  /**
   * Validate if booking is still eligible for reminder
   */
  private async validateBookingForReminder(
    bookingId: string,
  ): Promise<boolean> {
    try {
      const booking = await this.prismaService.booking.findUnique({
        where: { id: bookingId },
        select: {
          id: true,
          status: true,
          reminderSent: true,
          startTime: true,
        },
      });

      if (!booking) {
        this.logger.warn(`Booking ${bookingId} not found`);
        return false;
      }

      if (booking.reminderSent) {
        this.logger.warn(`Reminder already sent for booking ${bookingId}`);
        return false;
      }

      if (booking.status !== 'CONFIRMED') {
        this.logger.warn(
          `Booking ${bookingId} is not in CONFIRMED status: ${booking.status}`,
        );
        return false;
      }

      // Check if booking start time is still in the future
      if (booking.startTime <= new Date()) {
        this.logger.warn(`Booking ${bookingId} has already started`);
        return false;
      }

      return true;
    } catch (error) {
      this.logger.error(
        `Error validating booking ${bookingId}: ${error.message}`,
      );
      return false;
    }
  }
}
