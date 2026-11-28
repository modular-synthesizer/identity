import { Global, Injectable, Module } from '@nestjs/common';

/**
 * The only source of the current time in the imperative shell. The functional core
 * never reads the clock: it receives `now` as an argument. Tests replace this provider
 * with a controllable clock.
 */
export abstract class Clock {
  abstract now(): Date;
}

@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

@Global()
@Module({
  providers: [{ provide: Clock, useClass: SystemClock }],
  exports: [Clock],
})
export class ClockModule {}
