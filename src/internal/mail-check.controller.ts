import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Mailer } from '@nestjs/mail';
import { ApiBearerAuth, ApiExcludeController } from '@nestjs/swagger';
import { z } from 'zod';
import { InternalGuard } from './internal.guard.js';

const mailCheckSchema = z.strictObject({ to: z.email() });

/**
 * TEMPORARY (lot 0): sends a test mail, to check that the SMTP server is reachable from
 * the Vercel runtime. Remove once that check is done.
 */
@ApiExcludeController()
@ApiBearerAuth()
@UseGuards(InternalGuard)
@Controller('internal/mail-check')
export class MailCheckController {
  constructor(@Inject(Mailer) private readonly mailer: Mailer) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async send(
    @Body({ schema: mailCheckSchema }) body: z.infer<typeof mailCheckSchema>,
  ) {
    await this.mailer.send({
      to: body.to,
      subject: 'identity: SMTP check',
      text: 'If you can read this, the identity service can send mail.',
    });
  }
}
