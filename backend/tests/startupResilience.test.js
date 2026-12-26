import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

process.env.NODE_ENV = 'test';
process.env.FRONTEND_URL = 'https://repodecode.vercel.app';

const { connectDB } = await import('../config/db.js');
const { createApp } = await import('../server.js');

describe('Startup & Database Resilience Regression Suite', () => {
  it('configures serverSelectionTimeoutMS=20000 and recovers after transient DB connection errors', async () => {
    let calls = 0;
    let capturedOpts = null;
    const fakeConn = { connection: { host: 'mock-atlas', name: 'ai_codebase_assistant' } };

    const conn = await connectDB({
      maxAttempts: 3,
      baseDelayMs: 10,
      connectFn: async (_uri, opts) => {
        calls += 1;
        capturedOpts = opts;
        if (calls < 3) {
          throw new Error('Transient Atlas timeout');
        }
        return fakeConn;
      },
    });

    assert.equal(calls, 3);
    assert.equal(capturedOpts.serverSelectionTimeoutMS, 20000);
    assert.equal(conn.connection.host, 'mock-atlas');
  });

  it('rejects cleanly after bounded retries when DB remains unavailable', async () => {
    let calls = 0;
    await assert.rejects(
      () =>
        connectDB({
          maxAttempts: 2,
          baseDelayMs: 10,
          connectFn: async () => {
            calls += 1;
            throw new Error('MongoDB unreachable');
          },
        }),
      /MongoDB unreachable/
    );
    assert.equal(calls, 2);
  });

  it('returns 503 with CORS headers for /api/* when DB is not ready and recovers once DB is ready', async () => {
    let dbReady = false;
    const app = createApp({
      enforceDbReady: true,
      isDbReady: () => dbReady,
    });
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    try {
      // /health stays 200 while DB is warming
      const healthRes = await fetch(`${base}/health`);
      assert.equal(healthRes.status, 200);

      // /health/ready returns 503 while DB is disconnected
      const readyBefore = await fetch(`${base}/health/ready`);
      assert.equal(readyBefore.status, 503);

      // /api/auth/login returns 503 with CORS allow-origin header for allowed origin
      const login503 = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: {
          Origin: 'https://repodecode.vercel.app',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ emailOrUsername: 'x', password: 'y' }),
      });
      assert.equal(login503.status, 503);
      assert.equal(
        login503.headers.get('access-control-allow-origin'),
        'https://repodecode.vercel.app'
      );

      // OPTIONS preflight still succeeds with 204
      const preflight = await fetch(`${base}/api/auth/login`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://repodecode.vercel.app',
          'Access-Control-Request-Method': 'POST',
        },
      });
      assert.equal(preflight.status, 204);
      assert.equal(
        preflight.headers.get('access-control-allow-origin'),
        'https://repodecode.vercel.app'
      );

      // Once DB becomes ready, /health/ready returns 200 and /api/auth/login proceeds past dbGuard
      dbReady = true;
      const readyAfter = await fetch(`${base}/health/ready`);
      assert.equal(readyAfter.status, 200);
      const loginReady = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(loginReady.status, 400);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
