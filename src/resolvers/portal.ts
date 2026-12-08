/** Portal resolver (jiraServiceManagement:portalRequestDetailPanel `still-needed`). */
import Resolver from '@forge/resolver';
import { stillNeeded, type PortalContext } from '../portal/stillNeeded';
import { withEnvelope } from './envelope';

const resolver = new Resolver();
resolver.define(
  'getStillNeeded',
  withEnvelope(({ context }: { context: PortalContext }) => stillNeeded(context)),
);

export const handler = resolver.getDefinitions();
