# Frontend · LogixPortal

SPA estática (HTML/CSS/JS) servida por **nginx** como usuario no-root dentro de un contenedor.

## Estructura

```
frontend/
├── Dockerfile                          # Imagen nginx:1.27-alpine no-root
├── nginx.conf.template                 # Config nginx con ${BACKEND_URL}
├── docker-entrypoint.d/
│   └── 30-render-nginx-conf.sh         # Renderiza la config al arrancar
├── .env.example                        # Variables de entorno de ejemplo
├── .dockerignore
└── src/
    ├── index.html
    ├── app.js                          # Lógica: health, login, liquidaciones
    └── styles.css
```

## Variables de entorno

| Variable      | Default                  | Descripción                                   |
|---------------|--------------------------|-----------------------------------------------|
| `BACKEND_URL` | `http://127.0.0.1:3000`  | Destino del proxy de `/api/` hacia el backend |

`.env.example` documenta la variable. Ni nginx ni `dev-server.js` leen un archivo
`.env`: se define en la terminal o con `docker run -e` / `--env-file`.

## Desarrollo local sin Docker

`dev-server.js` sirve los archivos de `src/` y hace de proxy de `/health` y
`/api/*` hacia el backend (igual que nginx en producción).

```bash
# Terminal 1: backend
cd ../backend
copy .env.example .env
npm start

# Terminal 2: frontend
npm run dev
```

Abrir <http://localhost:8080>. Variables: `PORT` (default 8080) y
`BACKEND_URL` (default `http://127.0.0.1:3000`).

## Build y ejecución local (Docker)

```bash
docker build -t finlogix-frontend .
docker run --rm -p 8080:8080 -e BACKEND_URL=http://127.0.0.1:3000 finlogix-frontend
```

Abrir <http://localhost:8080>.

## Endpoints que consume

| UI                   | Método | Ruta                    |
|----------------------|--------|-------------------------|
| Verificar /health    | GET    | `/health`               |
| Iniciar sesión       | POST   | `/api/v1/auth/login`    |
| Cargar liquidaciones | GET    | `/api/v1/liquidaciones` |

> `/healthz` es el healthcheck interno de nginx (devuelve `ok`).

## Notas de seguridad

- El contenedor corre como usuario `nginx` (no-root) en el puerto `8080`.
- Las rutas temporales de nginx viven en `/tmp`.
- `BACKEND_URL` se inyecta en tiempo de arranque; no se hornean secretos en la imagen.
- Cabeceras de seguridad: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`.
