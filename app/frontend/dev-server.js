'use strict';

/**
 * Servidor de desarrollo sin dependencias para el frontend.
 * - Sirve los archivos de ./src
 * - Hace proxy de /health y /api/* hacia el backend (BACKEND_URL)
 *
 * Uso:
 *   BACKEND_URL=http://127.0.0.1:3000 PORT=8080 node dev-server.js
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number.parseInt(process.env.PORT, 10) || 8080;
const BACKEND_URL = process.env.BACKEND_URL || 'http://127.0.0.1:3000';
const ROOT = path.join(__dirname, 'src');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function proxy(req, res) {
  let target;
  try {
    target = new URL(req.url, BACKEND_URL);
  } catch {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'BACKEND_URL inválida' }));
    return;
  }

  const proxyReq = http.request(
    target,
    { method: req.method, headers: { ...req.headers, host: target.host } },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ error: 'backend no disponible' }));
  });

  req.pipe(proxyReq);
}

function serveStatic(res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }

  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const filePath = path.join(ROOT, relative);

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // Fallback SPA: siempre devolver index.html
      fs.readFile(path.join(ROOT, 'index.html'), (err2, index) => {
        if (err2) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(index);
      });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;

  if (pathname === '/health' || pathname.startsWith('/api/')) {
    proxy(req, res);
    return;
  }

  serveStatic(res, pathname);
});

server.listen(PORT, () => {
  console.log(`Frontend dev en http://localhost:${PORT}`);
  console.log(`Proxy: /health y /api/*  ->  ${BACKEND_URL}`);
});
