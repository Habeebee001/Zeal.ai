import type { IncomingMessage, ServerResponse } from 'node:http';
import { MockProvider, reply } from '../server/src/agent';
import { protectedHandlerFromEnv } from '../server/src/protected-config';

type Request = IncomingMessage & { body?: unknown };
let protectedHandler: ReturnType<typeof protectedHandlerFromEnv> | undefined;
export default async function handler(req: Request, res: ServerResponse) {
  const mode = process.env.ZEAL_API_MODE || 'mock';
  if (mode === 'protected') {
    try { protectedHandler ||= protectedHandlerFromEnv(process.env); }
    catch { res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control':'no-store' }).end(JSON.stringify({error:'Protected service is not configured'})); return; }
    return protectedHandler(req, res);
  }
  if (mode !== 'mock') { res.writeHead(503, { 'Content-Type': 'application/json' }).end(JSON.stringify({error:'Service configuration invalid'})); return; }
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }).end(JSON.stringify({ error: 'Method not allowed' })); return; }
  if (!/^application\/json(?:\s*;|\s*$)/i.test(req.headers['content-type'] || '')) { res.writeHead(415).end(JSON.stringify({ error: 'Expected JSON' })); return; }
  const body = req.body;
  const messages = body && typeof body === 'object' && !Array.isArray(body) ? (body as { messages?: unknown }).messages : undefined;
  try { const result = await reply(messages, new MockProvider()); res.writeHead(200).end(JSON.stringify(result)); }
  catch { res.writeHead(400).end(JSON.stringify({ error: 'Invalid request' })); }
}
