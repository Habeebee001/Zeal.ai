import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createModelProvider, ModelProvider } from '../src/providers';

const env = { FAST_PROVIDER:'mistral', FAST_MODEL:'small', REASONING_PROVIDER:'groq', REASONING_MODEL:'large', MISTRAL_API_KEY:'test-key', GROQ_API_KEY:'test-key-2' };
test('requires configuration for both roles', () => { assert.throws(() => createModelProvider({})); assert.doesNotThrow(() => createModelProvider(env)); });
test('sends only to selected provider with configured model', async () => {
  const calls: {url:string, init?:RequestInit}[] = [];
  const request: typeof fetch = async (url, init) => { calls.push({url:String(url),init}); return new Response(JSON.stringify({choices:[{message:{content:'Hello'}}]}), {status:200}); };
  const provider = new ModelProvider({fast:{name:'mistral',key:'test',model:'small'},reasoning:{name:'groq',key:'test2',model:'large'}}, request);
  assert.equal(await provider.respond([{role:'user',content:'Hi'}], 'reasoning'), 'Hello');
  assert.equal(calls.length,1); assert.equal(calls[0].url,'https://api.groq.com/openai/v1/chat/completions'); assert.equal(JSON.parse(String(calls[0].init?.body)).model,'large');
});
test('sanitizes provider errors and rejects malformed responses', async () => {
  const roles = {fast:{name:'mistral' as const,key:'test',model:'small'},reasoning:{name:'groq' as const,key:'test',model:'large'}};
  const failure = new ModelProvider(roles, async () => new Response('secret provider details', {status:401}));
  await assert.rejects(() => failure.respond([{role:'user',content:'Hi'}], 'fast'), {message:'Model provider unavailable'});
  const bad = new ModelProvider(roles, async () => new Response('{}'));
  await assert.rejects(() => bad.respond([{role:'user',content:'Hi'}], 'fast'), {message:'Invalid model response'});
});
test('Gemini maps history and authenticates in a header', async () => {
  let seenUrl = ''; let seen: RequestInit | undefined;
  const gemini = {name:'gemini' as const,key:'test-gemini',model:'gemini-flash-latest'};
  const provider = new ModelProvider({fast:gemini,reasoning:gemini}, async (url, init) => {
    seenUrl = String(url); seen = init;
    return new Response(JSON.stringify({candidates:[{content:{parts:[{text:'Hello '},{text:'there'}]}}]}));
  });
  const answer = await provider.respond([{role:'user',content:'Hi'},{role:'assistant',content:'Hello'},{role:'user',content:'Go on'}], 'fast');
  assert.equal(answer, 'Hello there');
  assert.equal(seenUrl, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent');
  assert.equal((seen?.headers as Record<string,string>)['x-goog-api-key'], 'test-gemini');
  assert.deepEqual(JSON.parse(String(seen?.body)).contents.map((x: {role:string}) => x.role), ['user','model','user']);
});
test('Gemini rejects invalid IDs and empty or blocked answers', async () => {
  assert.throws(() => createModelProvider({FAST_PROVIDER:'gemini',FAST_MODEL:'../bad',REASONING_PROVIDER:'gemini',REASONING_MODEL:'good',GEMINI_API_KEY:'test'}));
  const role = {name:'gemini' as const,key:'test',model:'gemini-flash-latest'};
  const p = new ModelProvider({fast:role,reasoning:role}, async () => new Response(JSON.stringify({promptFeedback:{blockReason:'SAFETY'}})));
  await assert.rejects(() => p.respond([{role:'user',content:'Hi'}], 'fast'), {message:'Invalid model response'});
});
