import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { reply, validateMessages, type Provider } from './agent';
import type { IdentityVerifier, Quota } from './protection';

// Separate from the unauthenticated mock/development server. Never defaults to live without protection.
export function createProtectedHandler(provider: Provider, identity: IdentityVerifier, quota: Quota, origins: string[]) {
  return async (req: IncomingMessage & { body?: unknown }, res: ServerResponse) => {
    res.setHeader('Content-Type', 'application/json'); res.setHeader('Vary', 'Origin');
    res.setHeader('Cache-Control', 'no-store');
    const origin = req.headers.origin;
    if (origin && !origins.includes(origin)) { res.writeHead(403).end(JSON.stringify({error:'Origin not allowed'})); return; }
    if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    if (req.method !== 'POST' || req.url !== '/api/chat') { res.writeHead(404).end(JSON.stringify({error:'Not found'})); return; }
    const match = /^Bearer ([^\s]+)$/.exec(req.headers.authorization || '');
    if (!match || match[1].length > 8192) { res.writeHead(401).end(JSON.stringify({error:'Sign in required'})); return; }
    let user: string;
    try { user = await identity.verify(match[1]); } catch { res.writeHead(401).end(JSON.stringify({error:'Invalid session'})); return; }
    if (!/^application\/json(?:\s*;|\s*$)/i.test(req.headers['content-type'] || '')) { res.writeHead(415).end(JSON.stringify({error:'Expected JSON'})); return; }
    let messages: unknown;
    try {
      let parsed: unknown;
      if (req.body !== undefined) {
        if (Buffer.byteLength(JSON.stringify(req.body)) > 130_000) throw new Error();
        parsed = req.body;
      } else {
        let body = ''; for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body) > 130_000) throw new Error(); }
        parsed = JSON.parse(body);
      }
      messages = (parsed && typeof parsed === 'object' ? (parsed as {messages?:unknown}).messages : undefined);
      validateMessages(messages);
    } catch { res.writeHead(400).end(JSON.stringify({error:'Invalid request'})); return; }
    try {
      if (!await quota.consume(user)) { res.writeHead(429).end(JSON.stringify({error:'Daily request limit reached'})); return; }
    } catch { res.writeHead(503).end(JSON.stringify({error:'Quota service unavailable'})); return; }
    try { const result = await reply(messages, provider); res.writeHead(200).end(JSON.stringify(result)); }
    catch { res.writeHead(502).end(JSON.stringify({error:'Model service unavailable'})); }
  };
}
export function createProtectedServer(provider: Provider, identity: IdentityVerifier, quota: Quota, origins: string[]) {
  return createServer(createProtectedHandler(provider, identity, quota, origins));
}
