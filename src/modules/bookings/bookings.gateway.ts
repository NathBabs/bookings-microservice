import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { RedisService } from '../redis/redis.service';
import { Logger } from '@nestjs/common';
import { Booking } from 'generated/prisma';

export const BOOKING_EVENTS = {
  CREATED: 'booking.created',
  REMINDER_SENT: 'booking.reminder_sent',
  STATUS_UPDATED: 'booking.status_updated',
  CANCELLED: 'booking.cancelled',
} as const;

// Type for event names
export type BookingEventType =
  (typeof BOOKING_EVENTS)[keyof typeof BOOKING_EVENTS];

// Generic notification payload interface
export interface NotificationPayload {
  bookingId: string;
  timestamp: string;
  [key: string]: any; // Allow additional properties
}
@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class BookingsGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit
{
  @WebSocketServer()
  server: Server;
  private readonly logger = new Logger(BookingsGateway.name);
  private readonly connectedClients: Set<Socket> = new Set();

  constructor(private readonly redisService: RedisService) {}

  /**
   * Initializes the WebSocket Gateway and establishes Redis subscriptions for booking-related events.
   * This method is called after the gateway has been initialized.
   * It waits for the Redis service to be ready, subscribes to booking creation  events,
   * and sets up a message listener to emit the events to connected clients.
   */
  async afterInit() {
    try {
      // Wait for Redis service to be ready
      await this.waitForRedisConnection();

      const subscriber = this.redisService.getSubscriber();

      await Promise.all([subscriber.subscribe(BOOKING_EVENTS.CREATED)]);

      this.logger.log(
        'WebSocket Gateway initialized and Redis subscriptions established',
      );

      subscriber.on('message', (channel, message) => {
        const booking = JSON.parse(message);
        // Change this line to match the event names we're listening for
        this.server.emit(channel, booking);
      });
    } catch (error) {
      this.logger.error('Failed to initialize WebSocket Gateway:', error);
      throw error;
    }
  }

  /**
   * Waits for the Redis connection to be established, retrying a specified number of times with a delay.
   * This method is used to ensure the Redis service is ready before attempting to subscribe to events.
   *
   * @param retries - The number of times to retry the connection (default is 5).
   * @param delay - The delay in milliseconds between each retry (default is 1000).
   * @throws {Error} If the Redis connection cannot be established after the specified number of retries.
   */
  private async waitForRedisConnection(
    retries = 5,
    delay = 1000,
  ): Promise<void> {
    for (let i = 0; i < retries; i++) {
      try {
        const subscriber = this.redisService.getSubscriber();
        if (subscriber) return;
      } catch (error) {
        this.logger.log(
          `Waiting for Redis connection... Attempt ${i + 1}/${retries}`,
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
    throw new Error('Redis connection timeout');
  }

  /**
   * Handles the connection of a client to the WebSocket connection.
   * Adds the client to the `connectedClients` set and logs the connection.
   *
   * @param client - The `Socket` object representing the connected client.
   */
  handleConnection(client: Socket) {
    this.connectedClients.add(client);
    this.logger.log(
      `Client connected: ${client.id}. Total clients: ${this.connectedClients.size}`,
    );
  }

  /**
   * Handles the disconnection of a client from the WebSocket connection.
   * Removes the client from the `connectedClients` set and logs the disconnection.
   *
   * @param client - The `Socket` object representing the disconnected client.
   */
  handleDisconnect(client: Socket) {
    this.connectedClients.delete(client);
    this.logger.log(
      `Client disconnected: ${client.id}. Total clients: ${this.connectedClients.size}`,
    );
  }

  /**
   * Generic method to notify clients of booking-related events
   * @param eventType - The type of event to broadcast
   * @param payload - The data to send with the event
   */
  async notify<T extends NotificationPayload>(
    eventType: BookingEventType,
    payload: T,
  ): Promise<void> {
    try {
      const enrichedPayload = {
        ...payload,
        timestamp: payload.timestamp || new Date().toISOString(),
      };

      await this.redisService
        .getPublisher()
        .publish(eventType, JSON.stringify(enrichedPayload));

      this.logger.log(
        `Published ${eventType} event for booking ${payload.bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to publish ${eventType} event for booking ${payload.bookingId}:`,
        error.message,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Publishes a message to the Redis channel for the 'bookings.created' event.
   *
   * @param booking - The booking object to be published.
   * @deprecated
   */
  async notifyBookingCreated(booking: Booking) {
    await this.redisService
      .getPublisher()
      .publish(BOOKING_EVENTS.CREATED, JSON.stringify(booking));
  }
}
