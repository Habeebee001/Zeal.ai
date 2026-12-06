import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { Pool } from 'pg';

export interface IdentityVerifier { verify(token: string): Promise<string> }
export interface Quota { consume(userId: string): Promise<boolean> }

export function createJwtVerifier(issuer: string, keys: JWTVerifyGetKey): IdentityVerifier {
  return { async verify(token) {
    const { payload } = await jwtVerify(token, keys, { issuer, audience: 'authenticated', algorithms: ['RS256', 'ES256'] });
    if (payload.role !== 'authenticated' || typeof payload.sub !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.sub) || typeof payload.exp !== 'number') throw new Error('Invalid identity');
    return payload.sub;
  }};
}
export function createSupabaseVerifier(baseUrl: string): IdentityVerifier {
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co') || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash) throw new Error('Invalid Supabase URL');
  const issuer = `${url.origin}/auth/v1`;
  return createJwtVerifier(issuer, createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`), { timeoutDuration: 5000 }));
}

/** Transactionally reserve one request against global and user daily limits. */
export function createPostgresQuota(pool: Pool, globalLimit: number, userLimit: number): Quota {
  if (![globalLimit, userLimit].every(n => Number.isSafeInteger(n) && n > 0)) throw new Error('Invalid quota limits');
  return { async consume(userId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Take the global row lock first in every request to prevent deadlocks and overspending due to races.
      for (const [scope, subject, limit] of [['global', '*', globalLimit], ['user', userId, userLimit]] as const) {
        const result = await client.query(`INSERT INTO zeal_daily_quotas (day, scope, subject, requests)
          VALUES ((now() AT TIME ZONE 'UTC')::date, $1, $2, 1)
          ON CONFLICT (day, scope, subject) DO UPDATE SET requests = zeal_daily_quotas.requests + 1
          WHERE zeal_daily_quotas.requests < $3 RETURNING requests`, [scope, subject, limit]);
        if (!result.rowCount) { await client.query('ROLLBACK'); return false; }
      }
      await client.query('COMMIT'); return true;
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
  }};
}
