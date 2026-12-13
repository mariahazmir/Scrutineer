/**
 * Approval not recorded by the requester (FR-078): the approval was not given by the requester
 * themself and, when a Jira group is configured, was given by a member of that group.
 * For the approval field, the person is whoever last set it to an approved value.
 */
import type { CheckFn } from '../types';
import { unreadable } from './context';
import { andList } from './text';

export const approverAuthority: CheckFn<'approverAuthority'> = (config, { snapshot }) => {
  const actors = snapshot.context?.approvalActors?.[config.id];
  if (actors === undefined || actors === null) return unreadable('Who recorded the approval');
  if (actors.length === 0) {
    return { outcome: 'na', reason: 'No approval is recorded yet, so there is no one to check.' };
  }
  const reporter = snapshot.context?.reporterAccountId ?? null;
  const group = config.params.groupName?.trim();

  const problems = actors.flatMap((a) => {
    const when = a.at.slice(0, 10);
    if (reporter !== null && a.accountId === reporter) {
      return [`${a.displayName}, who raised this request, recorded the approval on ${when}`];
    }
    if (group && a.inGroup === false) {
      return [`${a.displayName}, who is not in the ${group} group, recorded the approval on ${when}`];
    }
    return [];
  });
  if (problems.length > 0) {
    return {
      outcome: 'flag',
      reason: `${andList(problems)}.`,
      evidence: actors.map((a) => `${a.displayName} (${a.via === 'jsm' ? 'approval' : 'field'}, ${a.at.slice(0, 10)})`).join('; '),
    };
  }
  const who = andList(actors.map((a) => a.displayName));
  return {
    outcome: 'pass',
    reason: group
      ? `Approved by ${who}, in the ${group} group and not the requester.`
      : `Approved by ${who}, not the requester.`,
  };
};
