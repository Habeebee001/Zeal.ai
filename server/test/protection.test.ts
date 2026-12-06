import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { SignJWT, generateKeyPair, exportJWK, createLocalJWKSet } from 'jose';
import { createJwtVerifier, createPostgresQuota, createSupabaseVerifier } from '../src/protection';
import { createProtectedServer } from '../src/secure-http';
import type { Pool } from 'pg';

const userId = '1ab48b64-3aae-4a10-9000-000000000001';
test('JWT verifier enforces signature, issuer, audience, role and expiration', async () => {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = await exportJWK(publicKey); jwk.kid = 'test'; jwk.alg = 'ES256';
  const verify = createJwtVerifier('https://example.supabase.co/auth/v1', createLocalJWKSet({keys:[jwk]}));
  const token = async (audience: string, role: string, expiration: string) => new SignJWT({role}).setProtectedHeader({alg:'ES256',kid:'test'}).setIssuer('https://example.supabase.co/auth/v1').setAudience(audience).setSubject(userId).setExpirationTime(expiration).sign(privateKey);
  assert.equal(await verify.verify(await token('authenticated','authenticated','1h')), userId);
  await assert.rejects(() => token('wrong','authenticated','1h').then(t => verify.verify(t)));
  await assert.rejects(() => token('authenticated','anon','1h').then(t => verify.verify(t)));
  await assert.rejects(() => token('authenticated','authenticated','-1h').then(t => verify.verify(t)));
  assert.throws(() => createSupabaseVerifier('https://evil.example'));
});
test('protected endpoint checks authentication and quota before calling model', async () => {
  let calls = 0; let quotaMode = 'allow';
  const server = createProtectedServer({async respond() { calls++; return 'ok'; }}, {async verify(token) { if (token !== 'valid') throw new Error(); return userId; }}, {async consume() { if (quotaMode === 'error') throw new Error(); return quotaMode === 'allow'; }}, ['https://example.com']);
  server.listen(0, '127.0.0.1'); await once(server,'listening');
  const addr = server.address(); if (!addr || typeof addr === 'string') throw new Error();
  const url = `http://127.0.0.1:${addr.port}/api/chat`;
  const send = (auth?: string, origin = 'https://example.com') => fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(auth ? {Authorization:auth} : {})},body:JSON.stringify({messages:[{role:'user',content:'hello'}]})});
  try {
    assert.equal((await send()).status,401); assert.equal((await send('Bearer bad')).status,401);
    assert.equal((await send('Bearer valid','https://evil.example')).status,403);
    quotaMode = 'deny'; assert.equal((await send('Bearer valid')).status,429);
    quotaMode = 'error'; assert.equal((await send('Bearer valid')).status,503);
    assert.equal(calls,0); quotaMode = 'allow'; assert.equal((await send('Bearer valid')).status,200); assert.equal(calls,1);
  } finally { server.close(); await once(server,'close'); }
});
test('quota rolls back if either limit is reached', async () => {
  const queries: string[] = []; let increments = 0; let released = false;
  const client = { async query(sql:string) { queries.push(sql); if (sql.startsWith('INSERT')) { increments++; return {rowCount: increments === 2 ? 0 : 1}; } return {}; }, release() { released = true; } };
  const quota = createPostgresQuota({async connect() {return client;}} as unknown as Pool, 10, 2);
  assert.equal(await quota.consume(userId), false); assert.equal(queries.at(-1),'ROLLBACK'); assert.equal(released,true);
  assert.throws(() => createPostgresQuota({} as Pool, 0, 2));
});
