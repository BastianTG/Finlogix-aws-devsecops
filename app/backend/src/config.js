'use strict';

function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Construye la lista de usuarios autorizados a partir del entorno.
 * - Forma recomendada: AUTH_USERS = JSON [{username,password,empresa}, ...]
 * - Alternativa de un solo usuario: AUTH_USERNAME / AUTH_PASSWORD / AUTH_EMPRESA
 * No hay credenciales por defecto en el código.
 */
function parseUsers(env) {
  const raw = env.AUTH_USERS;

  if (raw) {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('AUTH_USERS debe ser un JSON válido.');
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('AUTH_USERS debe ser un arreglo JSON no vacío.');
    }

    return parsed.map((u, i) => {
      const valid =
        u &&
        typeof u.username === 'string' && u.username.length > 0 &&
        typeof u.password === 'string' && u.password.length > 0 &&
        typeof u.empresa === 'string' && u.empresa.length > 0;

      if (!valid) {
        throw new Error(`AUTH_USERS[${i}] inválido: requiere username, password y empresa.`);
      }

      return { username: u.username, password: u.password, empresa: u.empresa };
    });
  }

  const { AUTH_USERNAME, AUTH_PASSWORD, AUTH_EMPRESA } = env;
  if (AUTH_USERNAME && AUTH_PASSWORD && AUTH_EMPRESA) {
    return [{ username: AUTH_USERNAME, password: AUTH_PASSWORD, empresa: AUTH_EMPRESA }];
  }

  throw new Error(
    'Configuración de autenticación ausente: define AUTH_USERS (JSON) ' +
      'o AUTH_USERNAME/AUTH_PASSWORD/AUTH_EMPRESA.'
  );
}

/**
 * Construye la configuración de la app a partir de variables de entorno.
 * @param {NodeJS.ProcessEnv} [env]
 */
function readConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';

  const users = parseUsers(env);

  const authSecret = env.AUTH_SECRET || '';
  if (!authSecret) {
    throw new Error('Falta la variable de entorno obligatoria AUTH_SECRET.');
  }
  if (authSecret.length < 16) {
    throw new Error('AUTH_SECRET debe tener al menos 16 caracteres.');
  }
  if (isProd && authSecret.length < 32) {
    throw new Error('AUTH_SECRET debe tener al menos 32 caracteres en producción.');
  }

  const loginMax = toInt(env.LOGIN_MAX_ATTEMPTS, 5);
  const loginWindow = toInt(env.LOGIN_WINDOW_MS, 60000);

  return {
    nodeEnv,
    isProd,
    port: toInt(env.PORT, 3000),
    corsOrigin: env.CORS_ORIGIN || '',
    auth: {
      users,
      secret: authSecret,
      tokenTtlSeconds: toInt(env.TOKEN_TTL_SECONDS, 3600),
    },
    loginRateLimit: {
      max: loginMax > 0 ? loginMax : 5,
      windowMs: loginWindow > 0 ? loginWindow : 60000,
    },
  };
}

module.exports = { readConfig };
