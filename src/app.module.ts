import { Module } from '@nestjs/common';
import { Modules } from './modules/modules';
import { ConfigModule } from '@nestjs/config';
import redisConfig from './config/redis.config';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [redisConfig],
    }),
    PrometheusModule.register(),
    Modules,
  ],
  controllers: [],
  providers: [],
  exports: [],
})
export class AppModule {}
