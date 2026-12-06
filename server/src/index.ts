import { MockProvider, type Provider } from './agent';
import { createModelProvider } from './providers';
import { createApiServer, DEFAULT_ORIGINS } from './http';

const port = Number(process.env.PORT || 3001);
const mode = process.env.ZEAL_MODE || 'mock';
if (mode !== 'mock' && mode !== 'live') throw new Error('ZEAL_MODE must be mock or live');
const provider: Provider = mode === 'live' ? createModelProvider(process.env) : new MockProvider();
const origins = process.env.ALLOWED_ORIGINS === undefined ? DEFAULT_ORIGINS : process.env.ALLOWED_ORIGINS.split(',').map(x => x.trim()).filter(Boolean);
createApiServer(provider, origins).listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Zeal ${mode} API listening on ${port}`));
