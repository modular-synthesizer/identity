import { Controller, Get } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../database/database.module.js';

const healthSchema = z
  .object({
    status: z.literal('ok'),
    database: z.literal('ok'),
  })
  .meta({ id: 'Health' });
type Health = z.infer<typeof healthSchema>;

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Liveness and database reachability. A database failure surfaces as a 500 problem. */
  @Get()
  @ApiOperation({ summary: 'Checks that the service and its database answer' })
  @ApiOkResponse({ standardSchema: healthSchema })
  async checkHealth(): Promise<Health> {
    await this.db.execute(sql`select 1`);
    return { status: 'ok', database: 'ok' };
  }
}
