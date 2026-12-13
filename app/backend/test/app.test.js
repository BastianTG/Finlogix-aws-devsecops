'use strict';

const test = require('node:test');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createApp } = require('../src/app');
const { readConfig } = require('../src/config');
const { loadEnvFile } = require('../src/loadEnv');

const AUTH_USERS = JSON.stringify([
  { username: 'demo', password: 'demo1234', empresa: 'FinLogix Austral' },
  { username: 'andes', password: 'andes1234', empresa: 'Andes Retail SpA' },
]);

// Se genera en cada ejecución: ningún secreto queda escrito en el repositorio.
const TEST_SECRET = crypto.randomBytes(32).toString('hex');

function startServer(overrides = {}) {
  const config = readConfig({
    NODE_ENV: 'test',
    AUTH_USERS,
    AUTH_SECRET: TEST_SECRET,
    LOGIN_MAX_ATTEMPTS: '1000',
    ...overrides,
  });

  const server = http.createServer(createApp(config));

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, base: `http://127.0.0.1:${port}` });
    });
  });
}

async function login(base, username = 'demo', password = 'demo1234') {
  return fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

async function tokenFor(base, username, password) {
  const res = await login(base, username, password);
  const body = await res.json();
  return body.token;
}

test('GET /health responde ok', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);

  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'finlogix-backend');
});

test('GET /api/v1/health responde ok (ruta del proxy)', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await fetch(`${base}/api/v1/health`);
  assert.equal(res.status, 200);
});

test('login correcto devuelve token, expiración y empresa', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await login(base);
  assert.equal(res.status, 200);

  const body = await res.json();
  assert.equal(typeof body.token, 'string');
  assert.ok(body.token.includes('.'));
  assert.ok(body.expiresIn > 0);
  assert.equal(body.empresa, 'FinLogix Austral');
});

test('login con credenciales incorrectas devuelve 401', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await login(base, 'demo', 'clave-incorrecta');
  assert.equal(res.status, 401);
});

test('login con usuario inexistente devuelve 401', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await login(base, 'nadie', 'demo1234');
  assert.equal(res.status, 401);
});

test('login con JSON inválido devuelve 400', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await fetch(`${base}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{ no-es-json',
  });
  assert.equal(res.status, 400);
});

test('liquidaciones sin token devuelve 401', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await fetch(`${base}/api/v1/liquidaciones`);
  assert.equal(res.status, 401);
});

test('liquidaciones con token válido devuelve items', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const token = await tokenFor(base, 'demo', 'demo1234');

  const res = await fetch(`${base}/api/v1/liquidaciones`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);

  const body = await res.json();
  assert.ok(Array.isArray(body.items));
  assert.ok(body.items.length > 0);
  assert.equal(body.count, body.items.length);
});

test('AC-3: cada empresa solo ve sus liquidaciones', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const demoToken = await tokenFor(base, 'demo', 'demo1234');
  const andesToken = await tokenFor(base, 'andes', 'andes1234');

  const demoRes = await fetch(`${base}/api/v1/liquidaciones`, {
    headers: { Authorization: `Bearer ${demoToken}` },
  });
  const demoBody = await demoRes.json();
  assert.ok(demoBody.items.length > 0);
  assert.ok(demoBody.items.every((x) => x.empresa === 'FinLogix Austral'));

  const andesRes = await fetch(`${base}/api/v1/liquidaciones`, {
    headers: { Authorization: `Bearer ${andesToken}` },
  });
  const andesBody = await andesRes.json();
  assert.ok(andesBody.items.length > 0);
  assert.ok(andesBody.items.every((x) => x.empresa === 'Andes Retail SpA'));

  // Ninguna empresa ve registros de la otra
  const demoIds = new Set(demoBody.items.map((x) => x.id));
  assert.ok(andesBody.items.every((x) => !demoIds.has(x.id)));
});

test('liquidaciones con token manipulado devuelve 401', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await fetch(`${base}/api/v1/liquidaciones`, {
    headers: { Authorization: 'Bearer token.invalido' },
  });
  assert.equal(res.status, 401);
});

test('ruta desconocida devuelve 404', async (t) => {
  const { server, base } = await startServer();
  t.after(() => server.close());

  const res = await fetch(`${base}/api/v1/no-existe`);
  assert.equal(res.status, 404);
});

test('rate limiting bloquea tras superar el máximo', async (t) => {
  const { server, base } = await startServer({ LOGIN_MAX_ATTEMPTS: '2' });
  t.after(() => server.close());

  assert.equal((await login(base, 'demo', 'mal')).status, 401);
  assert.equal((await login(base, 'demo', 'mal')).status, 401);
  assert.equal((await login(base, 'demo', 'mal')).status, 429);
});

test('readConfig exige AUTH_SECRET', () => {
  assert.throws(
    () => readConfig({ NODE_ENV: 'test', AUTH_USERS }),
    /AUTH_SECRET/
  );
});

test('readConfig exige AUTH_SECRET robusto en producción', () => {
  assert.throws(
    () => readConfig({ NODE_ENV: 'production', AUTH_USERS, AUTH_SECRET: 'corto' }),
    /AUTH_SECRET/
  );
});

test('readConfig exige configuración de autenticación', () => {
  assert.throws(
    () => readConfig({ NODE_ENV: 'test', AUTH_SECRET: TEST_SECRET }),
    /AUTH_USERS|AUTH_USERNAME/
  );
});

test('readConfig rechaza AUTH_USERS inválido', () => {
  assert.throws(
    () => readConfig({ NODE_ENV: 'test', AUTH_USERS: 'no-es-json', AUTH_SECRET: TEST_SECRET }),
    /AUTH_USERS/
  );
});

test('readConfig soporta el modo usuario único', () => {
  const config = readConfig({
    NODE_ENV: 'test',
    AUTH_SECRET: TEST_SECRET,
    AUTH_USERNAME: 'solo',
    AUTH_PASSWORD: 'clave1234',
    AUTH_EMPRESA: 'Empresa Única SpA',
  });
  assert.equal(config.auth.users.length, 1);
  assert.equal(config.auth.users[0].empresa, 'Empresa Única SpA');
});

test('loadEnvFile no sobreescribe variables existentes', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'finlogix-env-'));
  const file = path.join(dir, '.env');
  fs.writeFileSync(file, 'FINLOGIX_TEST_A=desde-archivo\nFINLOGIX_TEST_B=desde-archivo\n');

  process.env.FINLOGIX_TEST_A = 'ya-existe';
  delete process.env.FINLOGIX_TEST_B;

  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    delete process.env.FINLOGIX_TEST_A;
    delete process.env.FINLOGIX_TEST_B;
  });

  assert.equal(loadEnvFile(file), true);
  assert.equal(process.env.FINLOGIX_TEST_A, 'ya-existe');
  assert.equal(process.env.FINLOGIX_TEST_B, 'desde-archivo');
});
