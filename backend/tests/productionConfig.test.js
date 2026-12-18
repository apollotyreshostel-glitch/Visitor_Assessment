import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

async function runEnvCheck(extraEnv) {
  const script = `
    import { validateEnv } from './src/config/env.js';
    validateEnv();
    console.log('ENV_VALID_OK');
  `;
  return execFileAsync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: process.cwd(),
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      ...extraEnv
    }
  });
}

test('1. Production env validation passes with valid Render production configuration', async () => {
  const { stdout } = await runEnvCheck({
    NODE_ENV: 'production',
    USE_IN_MEMORY_DB: 'false',
    MONGO_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/Visitor_Assessment',
    JWT_SECRET: 'a_very_strong_production_secret_with_more_than_32_characters_12345',
    JWT_EXPIRES_IN: '12h',
    CORS_ORIGIN: 'https://visitorassessment.vercel.app',
    PUBLIC_VISITOR_URL: 'https://visitorassessment.vercel.app/visitor/register'
  });
  assert.match(stdout, /ENV_VALID_OK/);
});

test('2. Production env validation rejects missing JWT_SECRET, dev fallback, localhost CORS, and in-memory DB', async () => {
  await assert.rejects(
    runEnvCheck({
      NODE_ENV: 'production',
      USE_IN_MEMORY_DB: 'true',
      MONGO_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/Visitor_Assessment',
      JWT_SECRET: 'dev_fallback_secret_change_in_production_32chars',
      CORS_ORIGIN: 'http://localhost:5175',
      PUBLIC_VISITOR_URL: 'http://localhost:5175/visitor/register'
    }),
    (err) => {
      assert.match(err.stderr, /USE_IN_MEMORY_DB must be false in production/);
      assert.match(err.stderr, /JWT_SECRET must be explicitly set/);
      assert.match(err.stderr, /CORS_ORIGIN cannot contain localhost URLs/);
      assert.match(err.stderr, /PUBLIC_VISITOR_URL must be a valid non-localhost URL/);
      return true;
    }
  );
});

test('3. Production app allows Vercel origin on /healthz and OPTIONS preflight, blocks localhost', async () => {
  const script = `
    import request from 'supertest';
    import assert from 'node:assert/strict';
    const { createApp } = await import('./src/app.js');
    const app = createApp();

    const rootRes = await request(app).get('/');
    assert.equal(rootRes.status, 200);
    assert.equal(rootRes.body.success, true);
    assert.equal(rootRes.body.message, 'Apollo Tyres Visitor Assessment API is running');
    assert.equal(rootRes.body.status, 'healthy');
    assert.equal(rootRes.body.environment, 'production');

    const healthDisconnected = await request(app).get('/health');
    assert.equal(healthDisconnected.status, 503);
    assert.equal(healthDisconnected.body.success, false);
    assert.equal(healthDisconnected.body.dbConnected, false);

    const healthz = await request(app).get('/healthz');
    assert.equal(healthz.status, 200);
    assert.equal(healthz.body.status, 'ok');

    const preflightAllowed = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://visitorassessment.vercel.app')
      .set('Access-Control-Request-Method', 'POST');
    assert.equal(preflightAllowed.status, 204);
    assert.equal(
      preflightAllowed.headers['access-control-allow-origin'],
      'https://visitorassessment.vercel.app'
    );
    assert.equal(preflightAllowed.headers['access-control-allow-credentials'], 'true');

    const blockedLocalhost = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5175');
    assert.equal(blockedLocalhost.status, 403);

    const blockedLocalhost5173 = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    assert.equal(blockedLocalhost5173.status, 403);
    console.log('CORS_HEALTHZ_OK');
  `;

  const { stdout } = await execFileAsync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: process.cwd(),
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: 'production',
      USE_IN_MEMORY_DB: 'false',
      MONGO_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/Visitor_Assessment',
      JWT_SECRET: 'a_very_strong_production_secret_with_more_than_32_characters_12345',
      JWT_EXPIRES_IN: '12h',
      CORS_ORIGIN: 'https://visitorassessment.vercel.app',
      PUBLIC_VISITOR_URL: 'https://visitorassessment.vercel.app/visitor/register'
    }
  });
  assert.match(stdout, /CORS_HEALTHZ_OK/);
});

test('4. Zod v4 finalRegisterSchema preserves custom mandatory acknowledgement error', async () => {
  const { finalRegisterSchema } = await import('../src/controllers/visitorPublicController.js');
  const res = finalRegisterSchema.safeParse({
    visitorDetails: {
      visitorName: 'Test Visitor',
      companyName: 'Test Corp',
      whomToMeet: 'Host Name',
      buArea: 'Plant Operations',
      visitDateString: '2026-12-16',
      visitTimeString: '10:00',
      mobileNumber: '9876543210'
    },
    attemptToken: 'valid-token-123',
    healthDeclaration: {
      responses: [],
      acknowledged: false
    },
    signatureText: 'Test Visitor',
    submissionIdempotencyKey: 'idem-key-123456'
  });
  assert.equal(res.success, false);
  assert.equal(res.error.issues[0].message, 'Mandatory acknowledgement must be accepted.');
});

test('5. Production env validation supports CLIENT_ORIGIN and FRONTEND_URL aliases', async () => {
  const { stdout } = await runEnvCheck({
    NODE_ENV: 'production',
    USE_IN_MEMORY_DB: 'false',
    MONGO_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/Visitor_Assessment',
    JWT_SECRET: 'a_very_strong_production_secret_with_more_than_32_characters_12345',
    JWT_EXPIRES_IN: '12h',
    CLIENT_ORIGIN: 'https://visitorassessment.vercel.app',
    FRONTEND_URL: 'https://visitorassessment.vercel.app'
  });
  assert.match(stdout, /ENV_VALID_OK/);
});

test('6. Production env validation rejects localhost FRONTEND_URL even if PUBLIC_VISITOR_URL is set', async () => {
  await assert.rejects(
    runEnvCheck({
      NODE_ENV: 'production',
      USE_IN_MEMORY_DB: 'false',
      MONGO_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/Visitor_Assessment',
      JWT_SECRET: 'a_very_strong_production_secret_with_more_than_32_characters_12345',
      CORS_ORIGIN: 'https://visitorassessment.vercel.app',
      FRONTEND_URL: 'http://localhost:5175',
      PUBLIC_VISITOR_URL: 'https://visitorassessment.vercel.app/visitor/register'
    }),
    (err) => {
      assert.match(err.stderr, /FRONTEND_URL must be a valid non-localhost URL/);
      return true;
    }
  );
});

test('7. Production QR resolver ignores localhost customPublicBaseUrl stored in DB', async () => {
  const script = `
    import assert from 'node:assert/strict';
    const { resolveFixedRegistrationUrl } = await import('./src/controllers/qrController.js');
    const url = resolveFixedRegistrationUrl({
      qrConfig: {
        registrationPath: '/visitor/register',
        customPublicBaseUrl: 'http://localhost:5175'
      }
    });
    assert.equal(url, 'https://visitorassessment.vercel.app/visitor/register');
    console.log('QR_PROD_FALLBACK_OK');
  `;
  const { stdout } = await execFileAsync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: process.cwd(),
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: 'production',
      USE_IN_MEMORY_DB: 'false',
      MONGO_URI: 'mongodb+srv://user:pass@cluster0.example.mongodb.net/Visitor_Assessment',
      JWT_SECRET: 'a_very_strong_production_secret_with_more_than_32_characters_12345',
      CORS_ORIGIN: 'https://visitorassessment.vercel.app',
      PUBLIC_VISITOR_URL: 'https://visitorassessment.vercel.app/visitor/register'
    }
  });
  assert.match(stdout, /QR_PROD_FALLBACK_OK/);
});
