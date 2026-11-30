import { Global, Module } from '@nestjs/common';
import { LoggerService } from './logger.service.js';
import { ConfigModule } from '../config/config.module.js';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [LoggerService],
  exports: [LoggerService],
})
export class LoggerModule {}

