/**
 * Playbook unchanged (FR-079): the linked Confluence playbook was not edited after the rules were
 * last saved. Information only: the request is not at fault, so it never counts as a flag.
 */
import type { CheckFn } from '../types';
import { CONFLUENCE_NOT_INSTALLED, unavailable } from './text';

export const playbookCurrent: CheckFn<'playbookCurrent'> = (config, { snapshot, definitionUpdatedAt }) => {
  const pages = snapshot.context?.playbookPages;
  const page = pages?.find((p) => p.url === config.params.pageUrl);
  if (unavailable(snapshot, 'confluenceNotInstalled') && (!page || !page.found)) {
    return { outcome: 'na', info: true, reason: `The playbook page was not compared. ${CONFLUENCE_NOT_INSTALLED}` };
  }
  if (!page || !page.found || !page.lastEdited) {
    return { outcome: 'na', info: true, reason: 'The playbook page could not be read, so it was not compared.' };
  }
  const title = page.title ? `"${page.title}"` : 'The playbook';
  const edited = page.lastEdited.slice(0, 10);
  if (definitionUpdatedAt && page.lastEdited > definitionUpdatedAt) {
    const by = page.lastEditedBy ? ` by ${page.lastEditedBy}` : '';
    return {
      outcome: 'flag',
      info: true,
      reason: `${title} was edited on ${edited}${by}, after these rules were saved on ${definitionUpdatedAt.slice(0, 10)}. A Jira admin should check the rules still match it.`,
    };
  }
  return {
    outcome: 'pass',
    info: true,
    reason: `The rules were saved after the last edit to ${title} (${edited}).`,
  };
};
