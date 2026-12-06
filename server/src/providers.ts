import type { Message, Provider, Role } from './agent';

export type ProviderName = 'mistral' | 'groq' | 'gemini';
type Configuration = { name: ProviderName; key: string; model: string };
const endpoints = {
  mistral: 'https://api.mistral.ai/v1/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
};

/** Only the selected provider receives a request; no cross-provider fallback. */
export class ModelProvider implements Provider {
  constructor(private roles: Record<Role, Configuration>, private request: typeof fetch = fetch) {}
  async respond(messages: Message[], role: Role): Promise<string> {
    const config = this.roles[role];
    let response: Response;
    try {
      if (config.name === 'gemini') {
        // Models are IDs, never arbitrary URLs. Credentials stay in headers, not URLs.
        if (!/^[A-Za-z0-9._-]+$/.test(config.model)) throw new Error('Invalid model');
        response = await this.request(`https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.key },
          body: JSON.stringify({ contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{text: m.content}] })), generationConfig: { maxOutputTokens: 1024 } }),
          signal: AbortSignal.timeout(30_000),
        });
      } else {
        response = await this.request(endpoints[config.name], {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.key}` },
          body: JSON.stringify({ model: config.model, messages, max_tokens: 1024 }),
          signal: AbortSignal.timeout(30_000),
        });
      }
    } catch { throw new Error('Model provider unavailable'); }
    if (!response.ok) throw new Error('Model provider unavailable');
    const data: unknown = await response.json().catch(() => null);
    let content: unknown;
    if (config.name === 'gemini') {
      const parts = (data as { candidates?: { content?: { parts?: { text?: unknown }[] } }[] } | null)?.candidates?.[0]?.content?.parts;
      content = Array.isArray(parts) ? parts.map(part => typeof part.text === 'string' ? part.text : '').join('') : undefined;
    } else {
      content = (data as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0]?.message?.content;
    }
    if (typeof content !== 'string' || !content.trim()) throw new Error('Invalid model response');
    return content;
  }
}

export function createModelProvider(env: NodeJS.ProcessEnv): ModelProvider {
  const config = (role: Role): Configuration => {
    const prefix = role.toUpperCase();
    const name = env[`${prefix}_PROVIDER`];
    if (name !== 'mistral' && name !== 'groq' && name !== 'gemini') throw new Error(`${prefix}_PROVIDER must be mistral, groq or gemini`);
    const key = env[name === 'mistral' ? 'MISTRAL_API_KEY' : name === 'groq' ? 'GROQ_API_KEY' : 'GEMINI_API_KEY'];
    const model = env[`${prefix}_MODEL`];
    if (!key || !model) throw new Error(`Missing server-side key or ${prefix}_MODEL`);
    if (name === 'gemini' && !/^[A-Za-z0-9._-]+$/.test(model)) throw new Error('Invalid Gemini model ID');
    return { name, key, model };
  };
  return new ModelProvider({ fast: config('fast'), reasoning: config('reasoning') });
}
