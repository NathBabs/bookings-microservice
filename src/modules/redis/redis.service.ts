import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CommonRedisOptions, Redis } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private publisher: Redis;
  private subscriber: Redis;
  private readonly logger = new Logger(RedisService.name);
  private isReady = false;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    const host = this.configService.get<string>('redis.host');
    const port = this.configService.get<number>('redis.port');
    const password = this.configService.get<string>('redis.password');

    this.logger.log(`Connecting to Redis at ${host}:${port}`);

    await this.initializeRedisConnections(host, port, password);
  }

  private async initializeRedisConnections(
    host: string,
    port: number,
    password: string = null,
    username: string = null,
  ): Promise<void> {
    const connectionPromise = (client: Redis) =>
      new Promise<void>((resolve, reject) => {
        client.on('connect', () => {
          this.logger.log('Redis client connected');
          resolve();
        });
        client.on('error', (err) => {
          this.logger.error('Redis connection error:', err);
          reject(err);
        });
      });

    // construct object with username and passowrd if available
    let redisOpt: Partial<CommonRedisOptions> = {
      ...(username && { username }),
      ...(password && { password }),
    };

    this.publisher = new Redis({
      host,
      port,
      ...(Object.keys(redisOpt).length > 0 && redisOpt),
    });
    this.subscriber = new Redis({
      host,
      port,
      ...(Object.keys(redisOpt).length > 0 && redisOpt),
    });

    await Promise.all([
      connectionPromise(this.publisher),
      connectionPromise(this.subscriber),
    ]);
  }

  async onModuleDestroy() {
    await this.publisher?.quit();
    await this.subscriber?.quit();
    this.logger.log('Redis connections closed');
  }

  getPublisher(): Redis {
    if (!this.publisher) throw new Error('Redis publisher not initialized');
    return this.publisher;
  }

  getSubscriber(): Redis {
    if (!this.subscriber) throw new Error('Redis subscriber not initialized');
    return this.subscriber;
  }
}
