import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProblemException } from '../../problem/problem.exception.js';
import { AccessTokenGuard, RequirePermissions } from '../access-token.guard.js';
import type { AccessTokens, AccessTokenSubject } from '../access-tokens.js';

class Routes {
  @RequirePermissions()
  open() {}

  @RequirePermissions('roles:read', 'accounts:read')
  both() {}
}

@RequirePermissions('roles:manage')
class Admin {
  inherited() {}

  @RequirePermissions('roles:read')
  overridden() {}
}

describe('AccessTokenGuard', () => {
  const subject = (permissions: string[]): AccessTokenSubject => ({
    accountId: 'account-1',
    sessionId: 'session-1',
    permissions,
  });

  /** Runs the guard on `handler` of `controller`, with a token carrying `permissions`. */
  async function check(
    controller: new () => object,
    handler: string,
    permissions: string[] | undefined,
  ): Promise<{ allowed: boolean; request: Record<string, unknown> }> {
    const tokens = {
      verify: (token: string) =>
        Promise.resolve(
          token === 'valid' && permissions ? subject(permissions) : undefined,
        ),
    } as unknown as AccessTokens;
    const request: Record<string, unknown> = {
      headers: { authorization: 'Bearer valid' },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () =>
        (controller.prototype as Record<string, unknown>)[handler],
      getClass: () => controller,
    } as unknown as ExecutionContext;
    const allowed = await new AccessTokenGuard(
      tokens,
      new Reflector(),
    ).canActivate(context);
    return { allowed, request };
  }

  const problemCode = async (promise: Promise<unknown>) => {
    try {
      await promise;
      return undefined;
    } catch (error) {
      return (error as ProblemException).code;
    }
  };

  it('lets a valid token through and hands its subject to the handler', async () => {
    const { allowed, request } = await check(Routes, 'open', []);

    expect(allowed).toBe(true);
    expect(request.auth).toEqual(subject([]));
  });

  it('refuses an invalid token with session/unauthenticated', async () => {
    expect(await problemCode(check(Routes, 'open', undefined))).toBe(
      'session/unauthenticated',
    );
  });

  it('requires every listed permission', async () => {
    expect(
      (await check(Routes, 'both', ['accounts:read', 'roles:read'])).allowed,
    ).toBe(true);
    expect(await problemCode(check(Routes, 'both', ['roles:read']))).toBe(
      'authorization/forbidden',
    );
  });

  it('applies the controller requirement, unless the handler sets its own', async () => {
    expect(await problemCode(check(Admin, 'inherited', ['roles:read']))).toBe(
      'authorization/forbidden',
    );
    expect((await check(Admin, 'inherited', ['roles:manage'])).allowed).toBe(
      true,
    );
    expect((await check(Admin, 'overridden', ['roles:read'])).allowed).toBe(
      true,
    );
  });
});
