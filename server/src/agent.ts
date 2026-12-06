export type Role = 'fast' | 'reasoning';
export type Message = { role: 'user' | 'assistant'; content: string };
export interface Provider { respond(messages: Message[], role: Role): Promise<string> }

// A deliberately small, replaceable heuristic; no prompt is sent to multiple models.
export function routeTask(text: string): Role {
  return /\b(plan|research|analy[sz]e|compare|debug|code|strategy|complex)\b/i.test(text) || text.length > 500 ? 'reasoning' : 'fast';
}
export class MockProvider implements Provider {
  async respond(_messages: Message[], role: Role): Promise<string> {
    return `Zeal is in local preview mode. I routed your message to the ${role} role, but I can’t answer it yet because a real model provider hasn’t been configured. Your message was not sent to an AI provider.`;
  }
}
export function validateMessages(messages: unknown): asserts messages is Message[] {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 30 || messages.some(m => !m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || !m.content.trim() || m.content.length > 4000) || messages[messages.length - 1].role !== 'user') throw new Error('Invalid messages');
}
export async function reply(messages: unknown, provider: Provider = new MockProvider()) {
  validateMessages(messages);
  const role = routeTask(messages[messages.length - 1].content);
  return { message: await provider.respond(messages, role), route: role, mode: provider instanceof MockProvider ? 'mock' as const : 'live' as const };
}
