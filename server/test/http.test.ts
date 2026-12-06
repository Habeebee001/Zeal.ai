import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { createApiServer } from '../src/http';
import { MockProvider } from '../src/agent';

test('HTTP endpoint handles mock chat and rejects untrusted browser origins', async () => {
  const server = createApiServer(new MockProvider(), ['http://localhost:8081']);
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const addr = server.address(); if (!addr || typeof addr === 'string') throw new Error('No address');
  const url = `http://127.0.0.1:${addr.port}/api/chat`;
  try {
    const body = JSON.stringify({messages:[{role:'user',content:'Hello'}]});
    const ok = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json', Origin:'http://localhost:8081'}, body });
    assert.equal(ok.status, 200); assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:8081');
    const result = await ok.json() as {mode:string,route:string}; assert.equal(result.mode, 'mock'); assert.equal(result.route, 'fast');
    const bad = await fetch(url, {method:'POST',headers:{'Content-Type':'application/json',Origin:'https://untrusted.example'},body});
    assert.equal(bad.status,403); assert.equal(bad.headers.get('access-control-allow-origin'), null);
    const wrongType = await fetch(url, {method:'POST',headers:{'Content-Type':'text/plain'},body}); assert.equal(wrongType.status,415);
    const invalid = await fetch(url, {method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}); assert.equal(invalid.status,400);
  } finally { server.close(); await once(server, 'close'); }
});
