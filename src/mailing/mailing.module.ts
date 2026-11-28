import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailModule, SmtpTransport } from '@nestjs/mail';
import type { Env } from '../config/env.js';

@Module({
  imports: [
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        transport: new SmtpTransport({
          url: config.get('SMTP_URL', { infer: true }),
        }),
        from: config.get('MAIL_FROM', { infer: true }),
        // Mail is sent within the request: one attempt, and a failure becomes a 503
        // instead of keeping the user waiting through retries.
        retry: false,
      }),
    }),
  ],
})
export class MailingModule {}
