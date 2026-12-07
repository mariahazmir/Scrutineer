import Resolver from '@forge/resolver';
import { withEnvelope } from './envelope';

// Phase 1 hello-world resolver. Replaced by the real panel resolvers in T039
// (contracts/resolvers.md: getPanelState, runCheck, getHistory).
const resolver = new Resolver();

resolver.define(
  'getHello',
  withEnvelope(({ context }: { context: { extension?: unknown } }) => {
    const issueKey =
      (context.extension as { issue?: { key?: string } } | undefined)?.issue?.key ?? 'unknown';
    return { message: `Scrutineer is installed on ${issueKey}.` };
  }),
);

export const handler = resolver.getDefinitions();
