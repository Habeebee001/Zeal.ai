import { createServer } from 'node:http';
import { reply, type Provider } from './agent';

export const DEFAULT_ORIGINS = ['http://localhost:8081', 'http://127.0.0.1:8081', 'http://localhost:19006', 'http://127.0.0.1:19006'];

// Development only: CORS limits browsers, but is not authentication.
export function createApiServer(provider: Provider, allowedOrigins = DEFAULT_ORIGINS) {
  return createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Vary', 'Origin');
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) {
      res.writeHead(403).end(JSON.stringify({error:'Origin not allowed.'})); return;
    }
    if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    if (req.method !== 'POST' || req.url !== '/api/chat') { res.writeHead(404).end(JSON.stringify({error:'Not found'})); return; }
    if (!/^application\/json(?:\s*;|\s*$)/i.test(req.headers['content-type'] || '')) {
      res.writeHead(415).end(JSON.stringify({error:'Expected JSON.'})); return;
    }
    let body = '';
    try {
      for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body) > 130_000) throw new Error('Too large'); }
      const result = await reply(JSON.parse(body).messages, provider);
      res.writeHead(200).end(JSON.stringify(result));
    } catch (error) {
      const invalid = error instanceof SyntaxError || (error instanceof Error && ['Invalid messages', 'Too large'].includes(error.message));
      res.writeHead(invalid ? 400 : 502).end(JSON.stringify({error: invalid ? 'Invalid request.' : 'The model service is unavailable. Please try again.'}));
    }
  });
}
