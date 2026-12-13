'use strict';

const { issueToken, verifyToken, safeEqual } = require('./auth');
const { liquidaciones } = require('./data');

const MAX_BODY_BYTES = 100 * 1024; // 100 KB

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('payload demasiado grande'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (size === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('JSON inválido'), { statusCode: 400 }));
      }
    });

    req.on('error', reject);
  });
}

function createRateLimiter({ max, windowMs }) {
  const attempts = new Map();

  return function isLimited(key) {
    const now = Date.now();
    const entry = attempts.get(key);

    if (!entry || now - entry.start > windowMs) {
      attempts.set(key, { count: 1, start: now });
      return false;
    }

    entry.count += 1;
    return entry.count > max;
  };
}

/** Busca un usuario comparando el nombre en tiempo constante. */
function findUser(users, username) {
  let matched = null;
  for (const candidate of users) {
    if (safeEqual(username, candidate.username)) {
      matched = candidate;
    }
  }
  return matched;
}

function createApp(config) {
  const loginLimiter = createRateLimiter(config.loginRateLimit);

  return async function handler(req, res) {
    let path;
    try {
      path = new URL(req.url, 'http://localhost').pathname.replace(/\/+$/, '') || '/';
    } catch {
      sendJson(res, 400, { error: 'solicitud inválida' });
      return;
    }

    if (config.corsOrigin) {
      res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }
    }

    try {
      // Health (raíz y bajo /api/v1 para el proxy de nginx)
      if (req.method === 'GET' && (path === '/health' || path === '/api/v1/health')) {
        sendJson(res, 200, {
          status: 'ok',
          service: 'finlogix-backend',
          uptime: Number(process.uptime().toFixed(3)),
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Login
      if (req.method === 'POST' && path === '/api/v1/auth/login') {
        const ip = req.socket.remoteAddress || 'unknown';
        if (loginLimiter(ip)) {
          sendJson(res, 429, { error: 'demasiados intentos, intente más tarde' });
          return;
        }

        const body = await readJsonBody(req);
        const username = body && body.username;
        const password = body && body.password;

        const user = findUser(config.auth.users, username ?? '');

        // Comparar siempre la contraseña (aunque el usuario no exista) para
        // reducir diferencias de tiempo entre usuarios válidos e inválidos.
        const reference = user ? user.password : config.auth.users[0].password;
        const passwordOk = safeEqual(password ?? '', reference);

        if (!user || !passwordOk) {
          sendJson(res, 401, { error: 'credenciales inválidas' });
          return;
        }

        const { token, expiresIn } = issueToken(
          { sub: user.username, empresa: user.empresa },
          config.auth.secret,
          config.auth.tokenTtlSeconds
        );
        sendJson(res, 200, { token, expiresIn, empresa: user.empresa });
        return;
      }

      // Liquidaciones (requiere token); AC-3: cada empresa ve lo suyo
      if (req.method === 'GET' && path === '/api/v1/liquidaciones') {
        const header = req.headers.authorization || '';
        const match = /^Bearer (.+)$/.exec(header);
        const payload = match ? verifyToken(match[1], config.auth.secret) : null;

        if (!payload || !payload.empresa) {
          sendJson(res, 401, { error: 'no autorizado' });
          return;
        }

        const visibles = liquidaciones.filter((item) => item.empresa === payload.empresa);
        sendJson(res, 200, {
          empresa: payload.empresa,
          items: visibles,
          count: visibles.length,
        });
        return;
      }

      sendJson(res, 404, { error: 'recurso no encontrado' });
    } catch (err) {
      const status = err.statusCode || 500;
      if (status >= 500) {
        console.error('Error no controlado:', err);
      }
      sendJson(res, status, {
        error: err.statusCode ? err.message : 'error interno del servidor',
      });
    }
  };
}

module.exports = { createApp };
