import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 3000);
const AWS_REGION = process.env.AWS_REGION || '';
const JWT_SECRET_ARN = process.env.JWT_SECRET_ARN || '';
const AUTH_SECRET_ARN = process.env.AUTH_SECRET_ARN || '';
const AVAILABILITY_ZONE = process.env.AVAILABILITY_ZONE || 'local-dev';
const TOKEN_TTL_SECONDS = 3600;

// Datos operacionales de liquidaciones y guias de despacho (zona centro-sur de Chile)
const LIQUIDACIONES = [
  {
    id: 'LIQ-2026-0412',
    guiaDespacho: 'GDE-884210',
    transportista: 'Transportes BioBio Sur Ltda.',
    cliente: 'Forestal Arauco S.A.',
    ruta: 'Concepcion -> Coronel',
    montoCLP: 1850000,
    estado: 'AUTORIZADA',
    fecha: '2026-12-10'
  },
  {
    id: 'LIQ-2026-0413',
    guiaDespacho: 'GDE-884219',
    transportista: 'Logistica Maule Express SpA',
    cliente: 'Agroindustria Curico S.A.',
    ruta: 'Talca -> San Antonio',
    montoCLP: 2490000,
    estado: 'PAGADA',
    fecha: '2026-12-11'
  },
  {
    id: 'LIQ-2026-0414',
    guiaDespacho: 'GDE-884235',
    transportista: 'Cargas Australes Temuco Ltda.',
    cliente: 'Fruticola Los Lagos S.A.',
    ruta: 'Temuco -> Puerto Montt',
    montoCLP: 3120000,
    estado: 'PENDIENTE_VALIDACION',
    fecha: '2026-12-12'
  },
  {
    id: 'LIQ-2026-0415',
    guiaDespacho: 'GDE-884251',
    transportista: 'Ruta 5 Sur Freight SpA',
    cliente: 'Maderas Valdivia S.A.',
    ruta: 'Valdivia -> Talcahuano',
    montoCLP: 2175000,
    estado: 'AUTORIZADA',
    fecha: '2026-12-14'
  }
];

// Cache en memoria de corta duracion para evitar llamadas redundantes a Secrets Manager
const secretCache = new Map();
const SECRET_CACHE_TTL_MS = 5 * 60 * 1000;

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

export function signAwsV4Request({
  method,
  host,
  path,
  service,
  region,
  headers,
  body,
  accessKeyId,
  secretAccessKey,
  sessionToken,
  amzDate
}) {
  const dateStamp = amzDate.slice(0, 8);
  const allHeaders = { ...headers, host, 'x-amz-date': amzDate };
  if (sessionToken) {
    allHeaders['x-amz-security-token'] = sessionToken;
  }

  const normalized = Object.keys(allHeaders)
    .map((k) => [k.toLowerCase(), String(allHeaders[k]).trim().replace(/\s+/g, ' ')])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const canonicalHeaders = normalized.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = normalized.map(([k]) => k).join(';');
  const payloadHash = sha256Hex(body);
  const canonicalRequest = [method, path, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const finalHeaders = {
    ...allHeaders,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  };
  return finalHeaders;
}

async function getAwsCredentials() {
  if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    return {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      sessionToken: process.env.AWS_SESSION_TOKEN || ''
    };
  }

  // Obtener credenciales temporales desde EC2 Instance Profile usando IMDSv2 obligatorio
  const tokenRes = await fetch('http://169.254.169.254/latest/api/token', {
    method: 'PUT',
    headers: { 'X-aws-ec2-metadata-token-ttl-seconds': '21600' },
    signal: AbortSignal.timeout(3000)
  });
  if (!tokenRes.ok) {
    throw new Error(`Error IMDSv2 token: HTTP ${tokenRes.status}`);
  }
  const imdsToken = await tokenRes.text();

  const roleRes = await fetch('http://169.254.169.254/latest/meta-data/iam/security-credentials/', {
    headers: { 'X-aws-ec2-metadata-token': imdsToken },
    signal: AbortSignal.timeout(3000)
  });
  if (!roleRes.ok) {
    throw new Error(`Error IMDSv2 role lookup: HTTP ${roleRes.status}`);
  }
  const roleName = (await roleRes.text()).trim().split('\n')[0];

  const credsRes = await fetch(
    `http://169.254.169.254/latest/meta-data/iam/security-credentials/${encodeURIComponent(roleName)}`,
    {
      headers: { 'X-aws-ec2-metadata-token': imdsToken },
      signal: AbortSignal.timeout(3000)
    }
  );
  if (!credsRes.ok) {
    throw new Error(`Error IMDSv2 credentials: HTTP ${credsRes.status}`);
  }
  const creds = await credsRes.json();
  return {
    accessKeyId: creds.AccessKeyId,
    secretAccessKey: creds.SecretAccessKey,
    sessionToken: creds.Token
  };
}

async function fetchSecretFromAws(secretArn) {
  const cached = secretCache.get(secretArn);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const creds = await getAwsCredentials();
  const host = `secretsmanager.${AWS_REGION}.amazonaws.com`;
  const body = JSON.stringify({ SecretId: secretArn });
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');

  const signedHeaders = signAwsV4Request({
    method: 'POST',
    host,
    path: '/',
    service: 'secretsmanager',
    region: AWS_REGION,
    headers: {
      'content-type': 'application/x-amz-json-1.1',
      'x-amz-target': 'secretsmanager.GetSecretValue'
    },
    body,
    accessKeyId: creds.accessKeyId,
    secretAccessKey: creds.secretAccessKey,
    sessionToken: creds.sessionToken,
    amzDate
  });

  const res = await fetch(`https://${host}/`, {
    method: 'POST',
    headers: signedHeaders,
    body,
    signal: AbortSignal.timeout(5000)
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`SecretsManager HTTP ${res.status}: ${errText}`);
  }
  const data = await res.json();
  const parsed = JSON.parse(data.SecretString);
  secretCache.set(secretArn, { value: parsed, expiresAt: Date.now() + SECRET_CACHE_TTL_MS });
  return parsed;
}

async function getJwtSigningKey() {
  if (AWS_REGION && JWT_SECRET_ARN) {
    const secret = await fetchSecretFromAws(JWT_SECRET_ARN);
    return secret.jwt_secret;
  }
  if (process.env.LOCAL_JWT_SECRET) {
    return process.env.LOCAL_JWT_SECRET;
  }
  throw new Error('JWT secret no configurado: defina JWT_SECRET_ARN y AWS_REGION');
}

async function getAuthCredentials() {
  if (AWS_REGION && AUTH_SECRET_ARN) {
    return fetchSecretFromAws(AUTH_SECRET_ARN);
  }
  if (process.env.LOCAL_AUTH_JSON) {
    return JSON.parse(process.env.LOCAL_AUTH_JSON);
  }
  throw new Error('Auth secret no configurado: defina AUTH_SECRET_ARN y AWS_REGION');
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8');
}

export function createJwt(payload, secret) {
  const now = Math.floor(Date.now() / 1000);
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify({ ...payload, iat: now, exp: now + TOKEN_TTL_SECONDS }));
  const sig = crypto.createHmac('sha256', secret).update(`${headerB64}.${payloadB64}`).digest();
  return `${headerB64}.${payloadB64}.${base64UrlEncode(sig)}`;
}

export function verifyJwt(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${headerB64}.${payloadB64}`).digest()
  );
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const payload = JSON.parse(base64UrlDecode(payloadB64));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const { pathname } = url;

    try {
      // 1. Chequeo de salud para el Application Load Balancer
      if (req.method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, {
          status: 'ok',
          service: 'LogixPay-API',
          version: '1.0.0',
          availabilityZone: AVAILABILITY_ZONE,
          secretsSource: AWS_REGION && JWT_SECRET_ARN ? 'aws-secrets-manager' : 'local-env',
          timestamp: new Date().toISOString()
        });
      }

      // 2. Autenticacion contra credenciales cifradas en AWS Secrets Manager
      if (req.method === 'POST' && pathname === '/api/v1/auth/login') {
        const body = await readJsonBody(req);
        const { username, password } = body;
        if (!username || !password) {
          return sendJson(res, 400, { error: 'Debe proporcionar username y password' });
        }

        const authSecret = await getAuthCredentials();
        const validUser = safeCompare(username, authSecret.username);
        const validPass = safeCompare(password, authSecret.password);
        if (!validUser || !validPass) {
          return sendJson(res, 401, { error: 'Credenciales invalidas' });
        }

        const jwtKey = await getJwtSigningKey();
        const token = createJwt({ sub: authSecret.username, role: 'operador-finlogix', iss: 'logixpay-api' }, jwtKey);
        return sendJson(res, 200, {
          accessToken: token,
          tokenType: 'Bearer',
          expiresIn: TOKEN_TTL_SECONDS,
          availabilityZone: AVAILABILITY_ZONE
        });
      }

      // 3. Consulta protegida de liquidaciones financieras
      if (req.method === 'GET' && pathname === '/api/v1/liquidaciones') {
        const authHeader = req.headers.authorization || '';
        if (!authHeader.startsWith('Bearer ')) {
          return sendJson(res, 401, { error: 'Token Bearer requerido' });
        }

        const token = authHeader.slice(7).trim();
        const jwtKey = await getJwtSigningKey();
        const claims = verifyJwt(token, jwtKey);
        if (!claims) {
          return sendJson(res, 401, { error: 'Token invalido o expirado' });
        }

        return sendJson(res, 200, {
          empresa: 'FinLogix Austral SpA',
          usuario: claims.sub,
          availabilityZone: AVAILABILITY_ZONE,
          total: LIQUIDACIONES.length,
          liquidaciones: LIQUIDACIONES
        });
      }

      return sendJson(res, 404, { error: 'Ruta no encontrada' });
    } catch (err) {
      if (err.message === 'INVALID_JSON') {
        return sendJson(res, 400, { error: 'JSON invalido en el cuerpo de la solicitud' });
      }
      if (err.message === 'PAYLOAD_TOO_LARGE') {
        return sendJson(res, 413, { error: 'Solicitud excede el tamano permitido' });
      }
      console.error('[LogixPay-API] Error interno:', err.message);
      return sendJson(res, 500, { error: 'Error interno al procesar la solicitud' });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = createServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[LogixPay-API] Escuchando en puerto ${PORT} (AZ: ${AVAILABILITY_ZONE})`);
  });
}
