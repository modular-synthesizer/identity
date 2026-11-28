import { createTestApp, type TestApp } from './helpers/test-app.js';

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
      const response = await t.inject({ method: 'GET', url: '/health' });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ status: 'ok', database: 'ok' });
    });
  });

  describe('errors', () => {
    it('answers an unknown route with an RFC 9457 problem', async () => {
      const response = await t.inject({ method: 'GET', url: '/nope' });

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
      const response = await t.inject({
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
      const response = await t.inject({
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
      const response = await t.inject({ method: 'GET', url: '/docs-json' });

      expect(response.statusCode).toBe(200);
      const document = response.json();
      expect(document.components.schemas.Health.properties).toHaveProperty(
        'database',
      );
    });

    it('does not document internal routes', async () => {
      const document = (
        await t.inject({ method: 'GET', url: '/docs-json' })
      ).json();

      expect(
        Object.keys(document.paths).filter((path) =>
          path.startsWith('/internal'),
        ),
      ).toEqual([]);
    });
  });
});
