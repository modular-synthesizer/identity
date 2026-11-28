import {
  createTestApp,
  TEST_CRON_SECRET,
  type TestApp,
} from './helpers/test-app.js';

describe('identity: application skeleton', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(() => {
    t.mailbox.clear();
  });

  describe('GET /health', () => {
    it('reports the service and its database as up', async () => {
      const response = await t.app.inject({ method: 'GET', url: '/health' });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ status: 'ok', database: 'ok' });
    });
  });

  describe('errors', () => {
    it('answers an unknown route with an RFC 9457 problem', async () => {
      const response = await t.app.inject({ method: 'GET', url: '/nope' });

      expect(response.statusCode).toBe(404);
      expect(response.headers['content-type']).toContain(
        'application/problem+json',
      );
      expect(response.json()).toMatchObject({
        status: 404,
        code: 'http/not-found',
        type: 'urn:identity:problem:http/not-found',
      });
    });
  });

  describe('CORS', () => {
    it('allows a configured origin', async () => {
      const response = await t.app.inject({
        method: 'OPTIONS',
        url: '/health',
        headers: {
          origin: 'http://front.example.test',
          'access-control-request-method': 'GET',
        },
      });

      expect(response.headers['access-control-allow-origin']).toBe(
        'http://front.example.test',
      );
    });

    it('does not allow any other origin', async () => {
      const response = await t.app.inject({
        method: 'OPTIONS',
        url: '/health',
        headers: {
          origin: 'http://evil.example.test',
          'access-control-request-method': 'GET',
        },
      });

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('OpenAPI', () => {
    it('documents the routes, with response schemas generated from Zod', async () => {
      const response = await t.app.inject({ method: 'GET', url: '/docs-json' });

      expect(response.statusCode).toBe(200);
      const document = response.json();
      const healthResponse = document.paths['/health'].get.responses['200'];
      expect(JSON.stringify(healthResponse)).toContain('"database"');
    });

    it('does not document internal routes', async () => {
      const document = (
        await t.app.inject({ method: 'GET', url: '/docs-json' })
      ).json();

      expect(Object.keys(document.paths)).not.toContain('/internal/mail-check');
    });
  });

  describe('POST /internal/mail-check (temporary)', () => {
    const authorized = { authorization: `Bearer ${TEST_CRON_SECRET}` };

    it('refuses a call without the cron secret', async () => {
      const response = await t.app.inject({
        method: 'POST',
        url: '/internal/mail-check',
        payload: { to: 'someone@example.test' },
      });

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ code: 'internal/unauthorized' });
      t.mailbox.assertNotSent();
    });

    it('refuses a call with a wrong secret', async () => {
      const response = await t.app.inject({
        method: 'POST',
        url: '/internal/mail-check',
        headers: { authorization: 'Bearer wrong' },
        payload: { to: 'someone@example.test' },
      });

      expect(response.statusCode).toBe(401);
    });

    it('rejects an invalid body with the offending field', async () => {
      const response = await t.app.inject({
        method: 'POST',
        url: '/internal/mail-check',
        headers: authorized,
        payload: { to: 'not-an-email' },
      });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        code: 'request/invalid',
        errors: [{ path: 'to' }],
      });
    });

    it('rejects unknown fields', async () => {
      const response = await t.app.inject({
        method: 'POST',
        url: '/internal/mail-check',
        headers: authorized,
        payload: { to: 'someone@example.test', extra: true },
      });

      expect(response.statusCode).toBe(400);
    });

    it('sends a test mail', async () => {
      const response = await t.app.inject({
        method: 'POST',
        url: '/internal/mail-check',
        headers: authorized,
        payload: { to: 'someone@example.test' },
      });

      expect(response.statusCode).toBe(204);
      const mail = t.mailbox.assertSent({ to: 'someone@example.test' });
      expect(mail.subject).toBe('identity: SMTP check');
    });
  });
});
