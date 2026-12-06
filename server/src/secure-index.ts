import { Pool } from 'pg';
import { createModelProvider } from './providers';
import { createPostgresQuota, createSupabaseVerifier } from './protection';
import { createProtectedServer } from './secure-http';

// Explicit opt-in, with no mock, auth, or quota bypass. Suitable for integration testing only.
function required(name: string): string { const value = process.env[name]; if (!value) throw new Error(`Missing ${name}`); return value; }
const supabaseUrl = required('SUPABASE_URL');
const dbUrl = required('DATABASE_URL');
const globalLimit = Number(required('GLOBAL_DAILY_REQUEST_LIMIT'));
const userLimit = Number(required('USER_DAILY_REQUEST_LIMIT'));
const origins = required('ALLOWED_ORIGINS').split(',').map(x => x.trim()).filter(Boolean);
if (!origins.length || origins.some(x => { try { const u = new URL(x); return !['https:', 'http:'].includes(u.protocol) || u.origin !== x; } catch { return true; } })) throw new Error('Invalid allowed origins');
const pool = new Pool({ connectionString: dbUrl, connectionTimeoutMillis: 5000, max: 5 });
const provider = createModelProvider(process.env);
const verifier = createSupabaseVerifier(supabaseUrl);
const quota = createPostgresQuota(pool, globalLimit, userLimit);
createProtectedServer(provider, verifier, quota, origins).listen(Number(process.env.PORT || 3001), process.env.HOST || '127.0.0.1', () => console.log('Zeal protected API listening'));
