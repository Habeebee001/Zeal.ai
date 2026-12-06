import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { reply, routeTask, type Provider } from '../src/agent';

test('routes simple and complex tasks', () => { assert.equal(routeTask('Hello'), 'fast'); assert.equal(routeTask('Help me plan a project'), 'reasoning'); });
test('calls only one provider for a request', async () => { let calls = 0; const p: Provider = { async respond(_, role) { calls++; return role; } }; assert.equal((await reply([{role:'user',content:'compare these'}], p)).message, 'reasoning'); assert.equal(calls, 1); });
test('rejects invalid conversations', async () => { await assert.rejects(() => reply([])); await assert.rejects(() => reply([{role:'assistant',content:'hello'}])); });
test('propagates provider errors', async () => { await assert.rejects(() => reply([{role:'user',content:'hello'}], {async respond() { throw new Error('unavailable'); }})); });
