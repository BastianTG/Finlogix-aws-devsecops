#!/bin/sh
set -eu

# URL del backend hacia el que nginx proxya /api/.
# Por defecto apunta al mismo host (útil para `docker run` sin backend).
# En docker-compose usar, por ejemplo: BACKEND_URL=http://backend:3000
: "${BACKEND_URL:=http://127.0.0.1:3000}"
export BACKEND_URL

# Renderiza la plantilla sustituyendo SOLO ${BACKEND_URL},
# preservando las variables nativas de nginx ($host, $uri, etc.).
envsubst '${BACKEND_URL}' < /etc/nginx/nginx.conf.template > /tmp/nginx.conf

echo "nginx config renderizada con BACKEND_URL=${BACKEND_URL}"
