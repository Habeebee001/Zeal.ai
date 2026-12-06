import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { verifyRoles } from '../src/verify';
import type { Role } from '../src/agent';

test('checks both roles with separate non-sensitive requests', async () => {
  const calls: Role[] = [];
  const result = await verifyRoles({ async respond(messages, role) {
    assert.equal(messages.length, 1);
    calls.push(role);
    return 'ok';
  }});
  assert.deepEqual(calls, ['fast', 'reasoning']);
  assert.deepEqual(result, { fast: true, reasoning: true });
});
test('continues to the second role if the first fails', async () => {
  const result = await verifyRoles({ async respond(_messages, role) {
    if (role === 'fast') throw new Error('sensitive provider details');
    return 'ok';
  }});
  assert.deepEqual(result, { fast: false, reasoning: true });
});
