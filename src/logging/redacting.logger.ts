import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { maskEmails } from './redact.js';

/**
 * Nest's console logger, masking emails in every message and stack it prints, whoever
 * logs them (our code, Nest or a library). Codes, tokens and passwords can't be
 * recognised in free text: the code never logs them in the first place.
 */
export class RedactingLogger extends ConsoleLogger {
  protected override printMessages(
    messages: unknown[],
    context?: string,
    logLevel?: LogLevel,
    writeStreamType?: 'stdout' | 'stderr',
    errorStack?: unknown,
    params?: Record<string, unknown>,
  ): void {
    super.printMessages(
      messages.map(mask),
      context,
      logLevel,
      writeStreamType,
      mask(errorStack),
      params,
    );
  }
}

const mask = (value: unknown): unknown =>
  typeof value === 'string' ? maskEmails(value) : value;
