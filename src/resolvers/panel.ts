import Resolver from '@forge/resolver';

// Phase 1 hello-world resolver. Replaced by the real panel resolvers in T039
// (contracts/resolvers.md: getPanelState, runCheck, getHistory).
const resolver = new Resolver();

resolver.define('getHello', ({ context }) => {
  const issueKey = (context.extension as { issue?: { key?: string } })?.issue?.key ?? 'unknown';
  return { ok: true, data: { message: `Scrutineer is installed on ${issueKey}.` } };
});

export const handler = resolver.getDefinitions();
