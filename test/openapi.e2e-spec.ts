import { createTestApp, type TestApp } from './helpers/test-app.js';

type Schema = Record<string, any>;
interface Operation {
  operationId: string;
  summary?: string;
  security?: unknown[];
  requestBody?: { content: Record<string, { schema: Schema }> };
  responses: Record<
    string,
    { description: string; content?: Record<string, { schema: Schema }> }
  >;
}

/**
 * Rules the whole contract follows, since the front generates its types from it: named
 * schemas, typed errors, readable operation names.
 */
describe('OpenAPI contract', () => {
  let t: TestApp;
  let document: {
    paths: Record<string, Record<string, Operation>>;
    components: { schemas: Record<string, Schema>; securitySchemes: Schema };
  };
  let operations: [string, Operation][];

  beforeAll(async () => {
    t = await createTestApp();
    document = (await t.inject({ method: 'GET', url: '/docs-json' })).json();
    operations = Object.entries(document.paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(
        ([method, operation]) =>
          [`${method.toUpperCase()} ${path}`, operation] as [string, Operation],
      ),
    );
  });

  afterAll(() => t.close());

  it('names operations after their handler, with a summary', () => {
    expect(
      Object.fromEntries(
        operations.map(([route, { operationId }]) => [route, operationId]),
      ),
    ).toEqual({
      'GET /health': 'checkHealth',
      'GET /.well-known/jwks.json': 'jwks',
      'POST /registrations': 'preRegister',
      'POST /registrations/confirmation': 'confirm',
      'POST /registrations/completion': 'complete',
      'POST /password-resets': 'requestPasswordReset',
      'POST /password-resets/completion': 'completePasswordReset',
      'POST /sessions': 'signIn',
      'POST /sessions/current/token': 'refresh',
      'DELETE /sessions/current': 'signOut',
      'DELETE /accounts/{id}/sessions': 'revokeSessions',
      'GET /accounts/me': 'getMyAccount',
      'PATCH /accounts/me': 'updateMyProfile',
      'GET /accounts': 'listAccounts',
      'GET /accounts/{id}': 'getAccount',
      'GET /permissions': 'listPermissions',
      'GET /roles': 'listRoles',
      'POST /roles': 'createRole',
      'GET /roles/{id}': 'getRole',
      'PATCH /roles/{id}': 'updateRole',
      'DELETE /roles/{id}': 'deleteRole',
      'PUT /roles/{id}/permissions/{permission}': 'grantPermission',
      'DELETE /roles/{id}/permissions/{permission}': 'revokePermission',
      'PUT /accounts/{id}/roles/{roleId}': 'assignRole',
      'DELETE /accounts/{id}/roles/{roleId}': 'unassignRole',
    });
    for (const [route, operation] of operations) {
      expect(operation.summary, route).toBeTruthy();
    }
  });

  it('returns named schemas', () => {
    expect(Object.keys(document.components.schemas).sort()).toEqual([
      'AccessToken',
      'Account',
      'AccountDetails',
      'AccountPage',
      'AccountSummary',
      'Completion',
      'Confirmation',
      'Health',
      'JsonWebKeySet',
      'Permission',
      'Problem',
      'Role',
      'RoleRef',
      'Session',
    ]);
    const body = (operation: Operation, status: string) =>
      operation.responses[status].content?.['application/json'].schema;

    expect(body(document.paths['/accounts/me'].get, '200')).toEqual({
      $ref: '#/components/schemas/AccountDetails',
    });
    expect(document.components.schemas.Completion.properties.account).toEqual({
      $ref: '#/components/schemas/Account',
    });
    expect(document.components.schemas.Account.properties).toHaveProperty(
      'username',
    );
  });

  it('types every error as a problem, with the codes it can carry', () => {
    for (const [route, operation] of operations) {
      for (const [status, response] of Object.entries(operation.responses)) {
        if (Number(status) < 400) continue;
        const schema =
          response.content?.['application/problem+json']?.schema ?? {};

        expect(schema.allOf?.[0], `${route} ${status}`).toEqual({
          $ref: '#/components/schemas/Problem',
        });
        expect(
          schema.allOf?.[1]?.properties?.code?.enum,
          `${route} ${status}`,
        ).toEqual(expect.arrayContaining([expect.any(String)]));
      }
      expect(operation.responses, route).toHaveProperty('500');
    }

    const confirmErrors =
      document.paths['/registrations/confirmation'].post.responses['400']
        .content!['application/problem+json'].schema;
    expect(confirmErrors.allOf[1].properties.code.enum).toEqual([
      'request/invalid',
      'registration/invalid-code',
      'registration/code-expired',
      'registration/code-exhausted',
    ]);
    expect(document.components.schemas.Problem.required).toEqual([
      'type',
      'title',
      'status',
      'code',
    ]);
  });

  it('documents which token each route takes', () => {
    expect(document.components.securitySchemes).toEqual({
      accessToken: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: expect.any(String),
      },
      refreshToken: {
        type: 'http',
        scheme: 'bearer',
        description: expect.any(String),
      },
      completionToken: {
        type: 'http',
        scheme: 'bearer',
        description: expect.any(String),
      },
    });
    const securedBy = (scheme: string) =>
      operations
        .filter(([, operation]) =>
          (operation.security as Record<string, unknown>[] | undefined)?.some(
            (requirement) => scheme in requirement,
          ),
        )
        .map(([route]) => route)
        .sort();
    expect(securedBy('accessToken')).toEqual(
      operations
        .map(([route]) => route)
        .filter(
          (route) =>
            ![
              'GET /health',
              'GET /.well-known/jwks.json',
              'POST /registrations',
              'POST /registrations/confirmation',
              'POST /registrations/completion',
              'POST /password-resets',
              'POST /password-resets/completion',
              'POST /sessions',
              'POST /sessions/current/token',
            ].includes(route),
        )
        .sort(),
    );
    expect(securedBy('refreshToken')).toEqual(['POST /sessions/current/token']);
    expect(securedBy('completionToken')).toEqual([
      'POST /registrations/completion',
    ]);
  });

  it('documents emails sent by the front as emails', () => {
    for (const route of [
      '/registrations',
      '/registrations/confirmation',
      '/password-resets',
      '/password-resets/completion',
      '/sessions',
    ]) {
      const body =
        document.paths[route].post.requestBody!.content['application/json']
          .schema;
      expect(body.properties.email, route).toMatchObject({
        type: 'string',
        format: 'email',
      });
    }
  });
});
