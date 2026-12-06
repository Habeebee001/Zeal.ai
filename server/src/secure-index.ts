import { createServer } from 'node:http';
import { protectedHandlerFromEnv } from './protected-config';
// Explicit opt-in, without mock, auth, or quota bypass. Integration testing only.
createServer(protectedHandlerFromEnv(process.env)).listen(Number(process.env.PORT || 3001), process.env.HOST || '127.0.0.1', () => console.log('Zeal protected API listening'));
