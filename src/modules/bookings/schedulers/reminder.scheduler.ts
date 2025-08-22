import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ReminderService } from '../services/reminder.service';

@Injectable()
export class ReminderScheduler {
  private readonly logger = new Logger(ReminderScheduler.name);
  private isProcessing = false;

  constructor(private readonly reminderService: ReminderService) {}

  /**
   * Cron job that runs every 2 minutes to check for bookings needing reminders
   * Pattern: Every 2 minutes
   */
  @Cron('0 */2 * * * *', {
    name: 'reminder-scheduler',
    timeZone: 'UTC',
  })
  async handleReminderScheduling(): Promise<void> {
    // Prevent overlapping executions
    if (this.isProcessing) {
      this.logger.warn('Reminder scheduling already in progress, skipping...');
      return;
    }

    this.isProcessing = true;
    const startTime = Date.now();

    try {
      this.logger.log('Starting scheduled reminder processing');

      await this.reminderService.scheduleReminders();

      const duration = Date.now() - startTime;
      this.logger.log(`Reminder scheduling completed in ${duration}ms`);
    } catch (error) {
      this.logger.error(
        `Reminder scheduling failed: ${error.message}`,
        error.stack,
      );
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Optional: Health check cron job every 5 minutes
   * Monitors queue health and logs statistics
   */
  @Cron(CronExpression.EVERY_5_MINUTES, {
    name: 'queue-health-check',
    timeZone: 'UTC',
  })
  async handleQueueHealthCheck(): Promise<void> {
    try {
      const stats = await this.reminderService.getQueueStats();

      this.logger.log(
        `Queue Stats - Waiting: ${stats.waiting}, Active: ${stats.active}, Completed: ${stats.completed}, Failed: ${stats.failed}`,
      );

      // Alert if there are too many failed jobs
      if (stats.failed > 10) {
        this.logger.warn(
          `High number of failed jobs detected: ${stats.failed}`,
        );
      }

      // Alert if queue is backing up
      if (stats.waiting > 50) {
        this.logger.warn(
          `Queue backlog detected: ${stats.waiting} jobs waiting`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Queue health check failed: ${error.message}`,
        error.stack,
      );
    }
  }
}
