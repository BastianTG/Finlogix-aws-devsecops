FROM node:22-alpine

ENV NODE_ENV=production

WORKDIR /app

# Parches de seguridad del sistema base. npm y yarn no se usan en ejecución y
# traen dependencias propias vulnerables (p. ej. cross-spawn), así que se eliminan.
RUN apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules /opt/yarn* \
  && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg

# Sin dependencias externas: solo copiamos el código.
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src

# Usuario no-root provisto por la imagen oficial de Node
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health > /dev/null 2>&1 || exit 1

CMD ["node", "src/server.js"]
