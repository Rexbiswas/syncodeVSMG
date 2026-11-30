import { Injectable, Optional, Inject, LoggerService as NestLoggerService } from '@nestjs/common';
import pino, { Logger } from 'pino';
import { ConfigService } from '../config/config.service.js';

@Injectable()
export class LoggerService implements NestLoggerService {
  private readonly logger: Logger;

  constructor(@Optional() @Inject(ConfigService) private readonly config?: ConfigService) {
    const isDev = this.config ? this.config.isDevelopment : process.env.NODE_ENV !== 'production';
    const level = this.config ? this.config.logLevel : (process.env.LOG_LEVEL || 'info');
    const nodeEnv = this.config ? this.config.nodeEnv : (process.env.NODE_ENV || 'development');

    this.logger = pino({
      level,
      transport: isDev
        ? {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
      base: {
        env: nodeEnv,
        service: 'syncode-api',
      },
    });
  }

  log(message: string, context?: string) {
    this.logger.info({ context }, message);
  }

  error(message: string, trace?: string, context?: string) {
    this.logger.error({ trace, context }, message);
  }

  warn(message: string, context?: string) {
    this.logger.warn({ context }, message);
  }

  debug(message: string, context?: string) {
    this.logger.debug({ context }, message);
  }

  verbose(message: string, context?: string) {
    this.logger.trace({ context }, message);
  }

  getPinoInstance(): Logger {
    return this.logger;
  }
}

