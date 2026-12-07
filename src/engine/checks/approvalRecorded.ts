/** C-3 Approval recorded (FR-012, research R4). */
import { fieldNumber, fieldText, isEmptyValue, normaliseName } from '../normalise';
import type { CheckEvaluation, CheckFn, CheckParamsByType, IssueSnapshot } from '../types';
import { COULD_NOT_VERIFY, formatNumber } from './text';

type Params = CheckParamsByType['approvalRecorded'];

const DEFAULT_APPROVED_VALUES = ['approved', 'yes', 'true'];

export const approvalRecorded: CheckFn<'approvalRecorded'> = (config, { snapshot }) => {
  const { params } = config;

  // 1. Is an approval needed at all?
  let needReason = '';
  if (params.condition === 'valueAbove') {
    if (params.threshold === undefined || !params.valueFieldId) {
      return {
        outcome: 'flag',
        reason: `${COULD_NOT_VERIFY} the value field or threshold for this check is not set.`,
      };
    }
    const raw = snapshot.fields[params.valueFieldId];
    if (isEmptyValue(raw)) {
      return {
        outcome: 'flag',
        reason:
          'The contract value is missing, so Scrutineer cannot tell whether approval is needed.',
      };
    }
    const value = fieldNumber(raw);
    if (value === null) {
      return {
        outcome: 'flag',
        reason: `${COULD_NOT_VERIFY} the contract value "${fieldText(raw)}" is not a number.`,
      };
    }
    const threshold = formatNumber(params.threshold);
    if (value <= params.threshold) {
      return {
        outcome: 'na',
        reason: `Not needed: the value ${formatNumber(value)} is not above ${threshold}.`,
      };
    }
    needReason = `The value ${formatNumber(value)} is above ${threshold}, and `;
  }

  // 2. Is one recorded?
  return params.source === 'field'
    ? fromField(params, snapshot, needReason)
    : fromJsm(params, snapshot, needReason);
};

function fromJsm(params: Params, snapshot: IssueSnapshot, needReason: string): CheckEvaluation {
  if (snapshot.approvals === null) {
    return {
      outcome: 'flag',
      reason: `${COULD_NOT_VERIFY} Scrutineer could not read the approvals on this request.`,
    };
  }
  const keyword = params.nameKeyword?.trim().toLowerCase() ?? '';
  const matching = snapshot.approvals.filter(
    (a) => keyword === '' || a.name.toLowerCase().includes(keyword),
  );
  const approved = matching.find((a) => a.finalDecision.toLowerCase() === 'approved');
  if (approved) return { outcome: 'pass', reason: `Approved: "${approved.name}".` };

  const which = keyword === '' ? 'approval' : `approval matching "${params.nameKeyword?.trim()}"`;
  const pending = matching.some((a) => a.finalDecision.toLowerCase() === 'pending')
    ? ' One is still waiting for a decision.'
    : '';
  const missing = needReason === '' ? `No ${which} is recorded.` : `no ${which} is recorded.`;
  return { outcome: 'flag', reason: `${needReason}${missing}${pending}` };
}

function fromField(params: Params, snapshot: IssueSnapshot, needReason: string): CheckEvaluation {
  if (!params.fieldId) {
    return {
      outcome: 'flag',
      reason: `${COULD_NOT_VERIFY} the approval field for this check is not set.`,
    };
  }
  const raw = snapshot.fields[params.fieldId];
  const values = (Array.isArray(raw) ? raw : [raw]).map((v) => normaliseName(fieldText(v)));
  const accepted = (params.approvedValues ?? DEFAULT_APPROVED_VALUES).map(normaliseName);
  const hit = values.find((v) => v !== '' && accepted.includes(v));
  if (hit !== undefined) {
    return { outcome: 'pass', reason: `The approval field says "${fieldText(raw)}".` };
  }
  const missing = needReason === '' ? 'No approval is recorded' : 'no approval is recorded';
  const current = isEmptyValue(raw) ? '' : ` (the approval field says "${fieldText(raw)}")`;
  return { outcome: 'flag', reason: `${needReason}${missing}${current}.` };
}
