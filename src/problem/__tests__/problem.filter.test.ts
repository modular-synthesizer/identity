import { type ArgumentsHost, Logger } from '@nestjs/common';
import type { HttpAdapterHost } from '@nestjs/core';
import { DrizzleQueryError } from 'drizzle-orm';
import { ProblemDetailsFilter } from '../problem.filter.js';

describe('ProblemDetailsFilter', () => {
  const reply = vi.fn();
  const filter = new ProblemDetailsFilter({
    httpAdapter: { setHeader: vi.fn(), reply },
  } as unknown as HttpAdapterHost);
  const host = {
    switchToHttp: () => ({ getResponse: () => ({}) }),
  } as unknown as ArgumentsHost;

  afterEach(() => vi.restoreAllMocks());

  it('answers 500 to an unexpected error and logs it without query parameters', () => {
    const error = vi.spyOn(Logger.prototype, 'error').mockReturnValue();

    filter.catch(
      new DrizzleQueryError(
        'insert into "sessions" ("token_hash") values ($1)',
        ['alice@example.com', 'f00dfeed-token-hash'],
        new Error('connection terminated'),
      ),
      host,
    );

    expect(reply).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ status: 500, code: 'internal/error' }),
      500,
    );
    const logged = error.mock.calls.map(([message]) => String(message)).join();
    expect(logged).toContain('Failed query: insert into "sessions"');
    expect(logged).toContain('connection terminated');
    expect(logged).not.toContain('alice');
    expect(logged).not.toContain('f00dfeed');
  });
});
