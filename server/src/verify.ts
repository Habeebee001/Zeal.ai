import { reply, type Provider, type Role } from './agent';

/** Fixed, non-sensitive prompts test routing as well as both configured model roles. */
export async function verifyRoles(provider: Provider): Promise<Record<Role, boolean>> {
  const checks: Array<{ role: Role; prompt: string }> = [
    { role: 'fast', prompt: 'Say hello briefly.' },
    { role: 'reasoning', prompt: 'Plan a simple two-step morning routine.' },
  ];
  const results: Record<Role, boolean> = { fast: false, reasoning: false };
  for (const check of checks) {
    try {
      const result = await reply([{ role: 'user', content: check.prompt }], provider);
      results[check.role] = result.route === check.role && !!result.message.trim();
    } catch {
      results[check.role] = false;
    }
  }
  return results;
}
