import { createModelProvider } from '../src/providers';
import { verifyRoles } from '../src/verify';

async function main() {
  if (process.env.ZEAL_MODE !== 'live') {
    console.error('Set ZEAL_MODE=live in the server environment before verifying.');
    process.exitCode = 1;
    return;
  }
  try {
    const provider = createModelProvider(process.env);
    console.log('Sending one fixed test prompt to each configured role. Provider usage charges may apply.');
    const results = await verifyRoles(provider);
    console.log(`Fast role: ${results.fast ? 'passed' : 'failed'}`);
    console.log(`Reasoning role: ${results.reasoning ? 'passed' : 'failed'}`);
    if (!results.fast || !results.reasoning) {
      console.error('Check server configuration, provider access, model availability, network access and quotas. No provider error details are printed.');
      process.exitCode = 1;
    }
  } catch {
    console.error('Model configuration is incomplete or invalid. Check the server environment against .env.example.');
    process.exitCode = 1;
  }
}
void main();
