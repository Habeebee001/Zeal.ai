import type { IncomingMessage, ServerResponse } from 'node:http';
import { MockProvider, reply } from '../server/src/agent';

type Request = IncomingMessage & { body?: unknown };
// Vercel preview is intentionally mock-only. Never instantiate a live provider here.
export default async function handler(req: Request, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }).end(JSON.stringify({ error: 'Method not allowed' })); return; }
  if (!/^application\/json(?:\s*;|\s*$)/i.test(req.headers['content-type'] || '')) { res.writeHead(415).end(JSON.stringify({ error: 'Expected JSON' })); return; }
  const body = req.body;
  const messages = body && typeof body === 'object' && !Array.isArray(body) ? (body as { messages?: unknown }).messages : undefined;
  try {
    const result = await reply(messages, new MockProvider());
    res.writeHead(200).end(JSON.stringify(result));
  } catch { res.writeHead(400).end(JSON.stringify({ error: 'Invalid request' })); }
}
