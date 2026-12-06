import { Pool } from 'pg';
import { createModelProvider } from './providers';
import { createPostgresQuota, createSupabaseVerifier } from './protection';
import { createProtectedHandler } from './secure-http';

export function protectedHandlerFromEnv(env: NodeJS.ProcessEnv) {
  function required(name: string): string { const value = env[name]; if (!value) throw new Error(`Missing ${name}`); return value; }
  const supabaseUrl = required('SUPABASE_URL');
  const dbUrl = env.DATABASE_URL || required('POSTGRES_URL');
  const globalLimit = Number(required('GLOBAL_DAILY_REQUEST_LIMIT'));
  const userLimit = Number(required('USER_DAILY_REQUEST_LIMIT'));
  const origins = required('ALLOWED_ORIGINS').split(',').map(x => x.trim()).filter(Boolean);
  if (!origins.length || origins.some(x => { try { const u = new URL(x); return !['https:', 'http:'].includes(u.protocol) || u.origin !== x; } catch { return true; } })) throw new Error('Invalid allowed origins');
  const provider = createModelProvider(env);
  const verifier = createSupabaseVerifier(supabaseUrl);
  const pool = new Pool({ connectionString: dbUrl, connectionTimeoutMillis: 5000, max: 3 });
  const quota = createPostgresQuota(pool, globalLimit, userLimit);
  return createProtectedHandler(provider, verifier, quota, origins);
}
