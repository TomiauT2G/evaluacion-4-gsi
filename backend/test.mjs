import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createServer, createJwt, verifyJwt, signAwsV4Request } from './server.mjs';

const ephemeralSigningKey = crypto.randomBytes(32).toString('hex');
const ephemeralPass = crypto.randomBytes(16).toString('hex');
const ephemeralKeyId = `TEST${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
const ephemeralSecret = crypto.randomBytes(20).toString('hex');

process.env.LOCAL_JWT_SECRET = ephemeralSigningKey;
process.env.LOCAL_AUTH_JSON = JSON.stringify({
  username: 'operador@finlogix.cl',
  password: ephemeralPass
});

test('JWT HS256 genera y valida tokens correctamente', () => {
  const token = createJwt({ sub: 'operador@finlogix.cl' }, ephemeralSigningKey);
  const claims = verifyJwt(token, ephemeralSigningKey);
  assert.equal(claims.sub, 'operador@finlogix.cl');
  assert.equal(verifyJwt(token, 'invalid-key'), null);
});

test('Firma AWS SigV4 produce cabecera Authorization valida', () => {
  const headers = signAwsV4Request({
    method: 'POST',
    host: 'secretsmanager.us-east-1.amazonaws.com',
    path: '/',
    service: 'secretsmanager',
    region: 'us-east-1',
    headers: {
      'content-type': 'application/x-amz-json-1.1',
      'x-amz-target': 'secretsmanager.GetSecretValue'
    },
    body: '{"SecretId":"demo"}',
    accessKeyId: ephemeralKeyId,
    secretAccessKey: ephemeralSecret,
    sessionToken: 'ephemeral-session',
    amzDate: '20261214T120000Z'
  });
  assert.match(
    headers.Authorization,
    /^AWS4-HMAC-SHA256 Credential=TEST[0-9A-F]{12}\/20261214\/us-east-1\/secretsmanager\/aws4_request, SignedHeaders=.*, Signature=[0-9a-f]{64}$/
  );
});

test('Rutas /health, /api/v1/auth/login y /api/v1/liquidaciones responden segun contrato', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.status, 'ok');
    assert.equal(healthBody.service, 'LogixPay-API');

    const unauthRes = await fetch(`${base}/api/v1/liquidaciones`);
    assert.equal(unauthRes.status, 401);

    const badLogin = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'operador@finlogix.cl', password: 'wrong' })
    });
    assert.equal(badLogin.status, 401);

    const okLogin = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'operador@finlogix.cl', password: ephemeralPass })
    });
    assert.equal(okLogin.status, 200);
    const loginData = await okLogin.json();
    assert.equal(loginData.tokenType, 'Bearer');
    assert.ok(loginData.accessToken);

    const liqRes = await fetch(`${base}/api/v1/liquidaciones`, {
      headers: { Authorization: `Bearer ${loginData.accessToken}` }
    });
    assert.equal(liqRes.status, 200);
    const liqBody = await liqRes.json();
    assert.equal(liqBody.empresa, 'FinLogix Austral SpA');
    assert.ok(liqBody.liquidaciones.length >= 4);
  } finally {
    server.close();
  }
});
