/** C-4 Reviewer assigned (FR-013). The assignee always counts. */
import { fieldText, isEmptyValue } from '../normalise';
import type { CheckFn } from '../types';

export const reviewerAssigned: CheckFn<'reviewerAssigned'> = (config, { snapshot }) => {
  if (snapshot.assigneeAccountId) return { outcome: 'pass', reason: 'The request is assigned.' };

  const fieldId = config.params.reviewerFieldId;
  if (fieldId) {
    const value = snapshot.fields[fieldId];
    if (!isEmptyValue(value)) {
      const name = fieldText(value);
      return {
        outcome: 'pass',
        reason: name ? `Legal reviewer is set: ${name}.` : 'Legal reviewer is set.',
      };
    }
    return {
      outcome: 'flag',
      reason: 'Nobody is assigned and the legal reviewer field is empty.',
    };
  }
  return { outcome: 'flag', reason: 'Nobody is assigned.' };
};
