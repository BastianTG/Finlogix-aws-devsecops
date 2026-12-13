'use strict';

const http = require('node:http');
const { loadDefaultEnv } = require('./loadEnv');
const { readConfig } = require('./config');
const { createApp } = require('./app');

function main() {
  loadDefaultEnv();

  let config;
  try {
    config = readConfig();
  } catch (err) {
    console.error(`Configuración inválida: ${err.message}`);
    process.exit(1);
  }

  const handler = createApp(config);
  const server = http.createServer((req, res) => {
    handler(req, res).catch((err) => {
      console.error('Error fatal en handler:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      res.end(JSON.stringify({ error: 'error interno del servidor' }));
    });
  });

  server.listen(config.port, () => {
    console.log(`finlogix-backend escuchando en :${config.port} (${config.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`Recibido ${signal}, cerrando servidor...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (require.main === module) {
  main();
}

module.exports = { main };
