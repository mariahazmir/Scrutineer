/** C-2 Required field (FR-011). */
import { isEmptyValue } from '../normalise';
import type { CheckFn } from '../types';

export const requiredField: CheckFn<'requiredField'> = (config, { snapshot }) => {
  const { fieldId, fieldName } = config.params;
  return isEmptyValue(snapshot.fields[fieldId])
    ? { outcome: 'flag', reason: `${fieldName} is empty.` }
    : { outcome: 'pass', reason: `${fieldName} is filled in.` };
};
