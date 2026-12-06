// Local/demo preview only: static Expo web export + mock API on one origin.
// It intentionally never loads provider credentials or runs live model requests.
import { createServer, request } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { createApiServer } from '../src/http';
import { MockProvider } from '../src/agent';

const root = resolve('dist');
const api = createApiServer(new MockProvider(), []);
api.listen(0, '127.0.0.1', () => {
  const address = api.address();
  if (!address || typeof address === 'string') throw new Error('Unable to start mock API');
  const apiPort = address.port;
  createServer(async (req, res) => {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname === '/api/chat') {
      const origin = req.headers.origin;
      // Allow same-origin browser requests only; do not turn this into an open CORS proxy.
      if (origin) {
        try { if (new URL(origin).host !== req.headers.host) throw new Error(); }
        catch { res.writeHead(403).end('Forbidden'); return; }
      }
      const headers = { ...req.headers }; delete headers.origin;
      const proxy = request({ hostname: '127.0.0.1', port: apiPort, path: req.url, method: req.method, headers }, upstream => {
        res.writeHead(upstream.statusCode || 502, upstream.headers); upstream.pipe(res);
      });
      proxy.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
      req.pipe(proxy); return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    let decoded: string;
    try { decoded = decodeURIComponent(pathname); } catch { res.writeHead(400).end(); return; }
    const path = resolve(root, `.${decoded === '/' ? '/index.html' : decoded}`);
    if (!path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    try {
      if (!(await stat(path)).isFile()) throw new Error();
      const types: Record<string, string> = { '.html':'text/html; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.ttf':'font/ttf', '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.json':'application/json' };
      res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' });
      if (req.method === 'HEAD') res.end(); else res.end(await readFile(path));
    } catch { res.writeHead(404).end('Not found'); }
  }).listen(Number(process.env.PORT || 3001), '0.0.0.0', () => console.log('Zeal mock preview listening on port ' + (process.env.PORT || 3001)));
});
