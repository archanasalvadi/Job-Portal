/**
 * Tiny static file server + API proxy for the Job Portal UI.
 *
 * Why a proxy?
 * Your Spring Boot backend (localhost:8080) does not enable CORS.
 * Serving the UI and proxying `/api/*` from the same origin (localhost:3000)
 * lets the browser talk to Spring Boot without changing a single line of Java!
 *
 * Run with: node ui/server.js
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const API_HOST = process.env.API_HOST || 'localhost';
const API_PORT = Number(process.env.API_PORT || 8080);
const UI_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function proxyToBackend(req, res) {
  const proxyReq = http.request(
    {
      hostname: API_HOST,
      port: API_PORT,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        host: `${API_HOST}:${API_PORT}`,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    }
  );

  proxyReq.on('error', (err) => {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        status: 502,
        error: 'Bad Gateway',
        message: `Cannot reach Spring Boot backend at http://${API_HOST}:${API_PORT}. Is it running? (${err.message})`,
      })
    );
  });

  req.pipe(proxyReq, { end: true });
}

function serveStatic(req, res) {
  const cleanUrl = (req.url || '/').split('?')[0];
  const fileName = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  const filePath = path.resolve(UI_DIR, fileName);

  // Prevent directory traversal outside ui/
  if (!filePath.startsWith(UI_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  if (req.url && req.url.startsWith('/api')) {
    proxyToBackend(req, res);
  } else {
    serveStatic(req, res);
  }
});

server.listen(PORT, () => {
  console.log(`Job Portal UI running at http://localhost:${PORT}`);
  console.log(`Proxying /api/* -> http://${API_HOST}:${API_PORT}/api/*`);
});
