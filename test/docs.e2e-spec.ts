import { createRequire } from 'node:module';
import { SWAGGER_UI_VERSION } from '../src/app.setup.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

/**
 * Where the documentation is served, per Vercel environment (`VERCEL_ENV`, set by Vercel):
 * the contract everywhere, since the front generates its types from it; the Swagger UI
 * everywhere but in production.
 */
// Each test builds its own app (PGlite and migrations): slower than the 5 s default under load.
describe('documentation', { timeout: 30_000 }, () => {
  const get = (t: TestApp, url: string) => t.inject({ method: 'GET', url });

  const withEnv = async (
    vercelEnv: string | undefined,
    run: (t: TestApp) => Promise<void>,
  ) => {
    vi.stubEnv('VERCEL_ENV', vercelEnv);
    const t = await createTestApp();
    try {
      await run(t);
    } finally {
      await t.close();
      vi.unstubAllEnvs();
    }
  };

  it('serves the contract and a UI with local assets outside Vercel', () =>
    withEnv(undefined, async (t) => {
      expect((await get(t, '/docs-json')).statusCode).toBe(200);
      expect((await get(t, '/docs-yaml')).body).toMatch(/^openapi: 3\.0\.0/);

      const ui = await get(t, '/docs');
      expect(ui.statusCode).toBe(200);
      expect(ui.body).toContain('src="./docs/swagger-ui-bundle.js"');
      expect(ui.body).not.toContain('cdn.jsdelivr.net');
      expect((await get(t, '/docs/swagger-ui-bundle.js')).statusCode).toBe(200);
    }));

  it('loads the UI assets from a pinned CDN on Vercel previews', () =>
    withEnv('preview', async (t) => {
      const ui = await get(t, '/docs');
      const cdn = `https://cdn.jsdelivr.net/npm/swagger-ui-dist@${SWAGGER_UI_VERSION}`;

      expect(ui.statusCode).toBe(200);
      for (const asset of [
        `${cdn}/swagger-ui.css`,
        `${cdn}/swagger-ui-bundle.js`,
        `${cdn}/swagger-ui-standalone-preset.js`,
      ]) {
        expect(ui.body).toContain(asset);
      }
    }));

  it('serves only the contract in production', () =>
    withEnv('production', async (t) => {
      expect((await get(t, '/docs-json')).statusCode).toBe(200);
      expect((await get(t, '/docs-yaml')).statusCode).toBe(200);
      expect((await get(t, '/docs')).statusCode).toBe(404);
    }));

  it('pins the CDN on the swagger-ui-dist version actually installed', () => {
    // swagger-ui-dist is a dependency of @nestjs/swagger, resolved from there.
    const require = createRequire(import.meta.url);
    const fromSwagger = createRequire(require.resolve('@nestjs/swagger'));
    const installed = fromSwagger('swagger-ui-dist/package.json') as {
      version: string;
    };

    expect(SWAGGER_UI_VERSION).toBe(installed.version);
  });
});
