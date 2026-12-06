import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import type { IncomingMessage, ServerResponse } from 'node:http';
import handler from '../../api/chat';

async function call(method: string, body: unknown, contentType = 'application/json') {
  let status = 0; let data = '';
  const res = { setHeader() {}, writeHead(code: number) { status = code; return this; }, end(body: string) { data = body; return this; } } as unknown as ServerResponse;
  await handler({ method, headers: { 'content-type': contentType }, body } as IncomingMessage & { body: unknown }, res);
  return { status, data: JSON.parse(data) };
}
test('Vercel route only returns mock output and validates inputs', async () => {
  const result = await call('POST', { messages: [{ role: 'user', content: 'hello' }] });
  assert.equal(result.status, 200); assert.equal(result.data.mode, 'mock');
  assert.equal((await call('POST', {})).status, 400);
  assert.equal((await call('GET', {})).status, 405);
  assert.equal((await call('POST', {}, 'text/plain')).status, 415);
});
test('protected mode fails closed if configuration is missing', async () => {
  const old = process.env.ZEAL_API_MODE;
  process.env.ZEAL_API_MODE = 'protected';
  try { assert.equal((await call('POST', {messages:[{role:'user',content:'hello'}]})).status, 503); }
  finally { if (old === undefined) delete process.env.ZEAL_API_MODE; else process.env.ZEAL_API_MODE = old; }
});
