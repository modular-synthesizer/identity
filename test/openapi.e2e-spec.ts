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
    document = (
      await t.app.inject({ method: 'GET', url: '/docs-json' })
    ).json();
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
      'POST /registrations': 'preRegister',
      'POST /registrations/confirmation': 'confirm',
      'POST /registrations/completion': 'complete',
      'POST /sessions': 'signIn',
      'DELETE /sessions/current': 'signOut',
      'GET /accounts/me': 'getMyAccount',
      'PATCH /accounts/me': 'updateMyProfile',
    });
    for (const [route, operation] of operations) {
      expect(operation.summary, route).toBeTruthy();
    }
  });

  it('returns named schemas', () => {
    expect(Object.keys(document.components.schemas).sort()).toEqual([
      'Account',
      'Completion',
      'Confirmation',
      'Health',
      'Problem',
      'Session',
    ]);
    const body = (operation: Operation, status: string) =>
      operation.responses[status].content?.['application/json'].schema;

    expect(body(document.paths['/accounts/me'].get, '200')).toEqual({
      $ref: '#/components/schemas/Account',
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

  it('documents session tokens as opaque bearer tokens, not JWTs', () => {
    expect(document.components.securitySchemes.bearer).toEqual({
      type: 'http',
      scheme: 'bearer',
      description: expect.any(String),
    });
    const secured = operations
      .filter(([, operation]) => operation.security)
      .map(([route]) => route);
    expect(secured.sort()).toEqual([
      'DELETE /sessions/current',
      'GET /accounts/me',
      'PATCH /accounts/me',
      'POST /registrations/completion',
    ]);
  });

  it('documents emails sent by the front as emails', () => {
    for (const route of [
      '/registrations',
      '/registrations/confirmation',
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
