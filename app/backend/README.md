# Backend · FinLogix API

API HTTP en **Node.js sin dependencias externas** (solo módulos nativos). Sirve
al frontend LogixPortal. Implementa control de acceso por empresa (**AC-3**).

## Estructura

```
backend/
├── Dockerfile
├── .env.example
├── .dockerignore
├── package.json
├── src/
│   ├── server.js     # arranque + apagado ordenado
│   ├── app.js        # router HTTP + handlers
│   ├── config.js     # configuración por variables de entorno (sin credenciales en código)
│   ├── auth.js       # emisión/verificación de tokens + comparación segura
│   ├── data.js       # datos de ejemplo (liquidaciones por empresa)
│   └── loadEnv.js    # carga de .env sin dependencias
└── test/
    └── app.test.js   # pruebas con node:test (sin dependencias)
```

## Endpoints

| Método | Ruta                     | Auth             | Descripción                                   |
|--------|--------------------------|------------------|-----------------------------------------------|
| GET    | `/health`                | No               | Estado del servicio                           |
| GET    | `/api/v1/health`         | No               | Estado (accesible vía proxy nginx)            |
| POST   | `/api/v1/auth/login`     | No               | Login → `{ token, expiresIn, empresa }`       |
| GET    | `/api/v1/liquidaciones`  | `Bearer <token>` | Liquidaciones **solo de la empresa del usuario** |

### Ejemplo de login

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"demo","password":"demo1234"}'
```

### Ejemplo de liquidaciones

```bash
curl http://localhost:3000/api/v1/liquidaciones \
  -H "Authorization: Bearer <TOKEN>"
```

La respuesta incluye `empresa`, `items` y `count`; los `items` están filtrados
por la empresa asociada al usuario del token.

## Usuarios y AC-3

Los usuarios se definen por entorno (nunca en el código):

- `AUTH_USERS` (JSON): lista de `{ username, password, empresa }`.
- Alternativa: `AUTH_USERNAME`, `AUTH_PASSWORD`, `AUTH_EMPRESA` para un solo usuario.

Al autenticarse, el token incluye la `empresa` del usuario. El endpoint de
liquidaciones filtra los datos por esa empresa, de modo que **cada empresa solo
ve lo suyo**.

Usuarios de ejemplo (ver `.env.example`):

| Usuario | Empresa             |
|---------|---------------------|
| `demo`  | FinLogix Austral    |
| `andes` | Andes Retail SpA    |

## Variables de entorno

| Variable             | Default       | Descripción                                       |
|----------------------|---------------|---------------------------------------------------|
| `PORT`               | `3000`        | Puerto HTTP                                       |
| `NODE_ENV`           | `development` | `production` exige secreto más largo              |
| `AUTH_USERS`         | (obligatorio) | JSON de usuarios `{username,password,empresa}`    |
| `AUTH_USERNAME`      | —             | Modo un solo usuario (alternativa a `AUTH_USERS`) |
| `AUTH_PASSWORD`      | —             | Modo un solo usuario                              |
| `AUTH_EMPRESA`       | —             | Modo un solo usuario                              |
| `AUTH_SECRET`        | (obligatorio) | Secreto HMAC (≥16; ≥32 en producción)             |
| `TOKEN_TTL_SECONDS`  | `3600`        | Vigencia del token                                |
| `CORS_ORIGIN`        | (vacío)       | Origen permitido para CORS (solo desarrollo)      |
| `LOGIN_MAX_ATTEMPTS` | `5`           | Intentos de login por IP dentro de la ventana     |
| `LOGIN_WINDOW_MS`    | `60000`       | Ventana del rate limit (ms)                       |

Copiar `.env.example` a `.env` para desarrollo local.

## Ejecutar en local

```bash
cd C:\Finlogix-aws-devsecops\app\backend
npm start        # o: npm run dev
```

## Pruebas

```bash
npm test
```

## Docker

```bash
docker build -t finlogix-backend .
docker run --rm -p 3000:3000 \
  -e AUTH_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" \
  -e 'AUTH_USERS=[{"username":"demo","password":"demo1234","empresa":"FinLogix Austral"}]' \
  finlogix-backend
```

## Notas de seguridad

- **Sin credenciales en el código ni en el Dockerfile**: todo por entorno.
- Contenedor corre como usuario `node` (no-root).
- Tokens firmados con HMAC-SHA256 y expiración; verificación en tiempo constante.
- Comparación de credenciales en tiempo constante (`crypto.timingSafeEqual`).
- Rate limiting en `/api/v1/auth/login` por IP.
- Límite de tamaño de body (100 KB) y validación de JSON.
- Cabeceras `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-store`.
- Se rechaza el arranque si falta `AUTH_SECRET` o la configuración de usuarios.
- **AC-3**: aislamiento de datos por empresa en el endpoint de liquidaciones.
