/**
 * Validation on save (data-model.md "Validation rules on save", FR-056). Pure: returns a list of
 * problems, each tied to a check and a field, so the admin UI can show them inline. An empty
 * list means valid. Checks that need Jira (does the status or request type exist?) live in the
 * admin service, not here.
 */
import type { ValidationDetail } from '../errors';
import { CHECK_TYPES, OWED_BY, isInfoType, type CheckConfig, type DefinitionOfReady } from './types';

export const TITLE_MAX = 80;
export const FIX_HINT_MAX = 160;
export const NAME_MAX = 120;
export const PATTERN_MAX = 200;
export const CHECKS_MAX = 30;

const CHECK_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const PLACEHOLDER = /^\$[A-Za-z]+$/;

type Detail = ValidationDetail;
type Params = Record<string, unknown>;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** A regex is valid if it compiles and is short enough to stay fast. */
export function patternProblem(pattern: unknown): string | null {
  if (!isText(pattern)) return 'Enter a pattern.';
  if (pattern.length > PATTERN_MAX) return `Patterns can be at most ${PATTERN_MAX} characters.`;
  try {
    new RegExp(pattern);
    return null;
  } catch {
    return 'This is not a valid regular expression.';
  }
}

export function validateDefinition(definition: unknown): ValidationDetail[] {
  const details: Detail[] = [];
  if (!isObject(definition))
    return [{ field: 'definition', message: 'The definition is missing.' }];
  const def = definition as Partial<DefinitionOfReady>;

  if (!isText(def.requestTypeId) || !/^\d+$/.test(def.requestTypeId)) {
    details.push({ field: 'requestTypeId', message: 'Choose a request type.' });
  }
  if (!isText(def.name)) details.push({ field: 'name', message: 'Give the definition a name.' });
  else if (def.name.length > NAME_MAX) {
    details.push({ field: 'name', message: `The name can be at most ${NAME_MAX} characters.` });
  }

  if (!Array.isArray(def.checks)) {
    details.push({ field: 'checks', message: 'The definition has no list of checks.' });
    return details;
  }
  if (def.checks.length > CHECKS_MAX) {
    details.push({
      field: 'checks',
      message: `A definition can have at most ${CHECKS_MAX} checks.`,
    });
  }

  const seen = new Set<string>();
  let counterparty: string | null = null;
  def.checks.forEach((raw: unknown, index) => {
    const check = isObject(raw) ? raw : {};
    const checkId = typeof check.id === 'string' && check.id !== '' ? check.id : `#${index + 1}`;
    const add = (field: string, message: string) => details.push({ checkId, field, message });

    if (!isText(check.id) || !CHECK_ID.test(check.id)) {
      add('id', 'Use a short ID of lower-case letters, digits and dashes, like "signed-quote".');
    } else if (seen.has(check.id)) {
      add('id', 'Another check already uses this ID.');
    } else {
      seen.add(check.id);
    }

    if (!(CHECK_TYPES as readonly unknown[]).includes(check.type)) {
      add('type', 'Choose a check type.');
      return;
    }
    const type = check.type as CheckConfig['type'];
    const isInfo = isInfoType(type);

    if (!isText(check.title)) add('title', 'Give the check a title.');
    else if (check.title.length > TITLE_MAX) {
      add('title', `The title can be at most ${TITLE_MAX} characters.`);
    }

    if (!isInfo) {
      if (!isText(check.fixHint)) add('fixHint', 'Say how to fix this when it is flagged.');
      else if (check.fixHint.length > FIX_HINT_MAX) {
        add('fixHint', `The fix hint can be at most ${FIX_HINT_MAX} characters.`);
      }
      if (!(OWED_BY as readonly unknown[]).includes(check.owedBy)) {
        add('owedBy', 'Choose who owes this item.');
      }
    }

    if (typeof check.enabled !== 'boolean') add('enabled', 'Choose whether the check is on.');

    const params = isObject(check.params) ? check.params : {};
    for (const problem of paramProblems(type, params)) add(problem.field, problem.message);

    // Context checks compare against other requests by one counterparty field (FR-073..FR-080).
    if (isText(params.counterpartyFieldId)) {
      if (counterparty === null) counterparty = params.counterpartyFieldId;
      else if (counterparty !== params.counterpartyFieldId) {
        add('params.counterpartyFieldId', 'Use the same counterparty field in every check.');
      }
    }
  });

  return details;
}

function paramProblems(type: CheckConfig['type'], p: Params): { field: string; message: string }[] {
  const out: { field: string; message: string }[] = [];
  const add = (key: string, message: string) => out.push({ field: `params.${key}`, message });

  const field = (key: string, required: boolean, label = 'Choose a field.') => {
    const value = p[key];
    if (value === undefined || value === '') {
      if (required) add(key, label);
      return;
    }
    if (!isText(value)) add(key, label);
    else if (PLACEHOLDER.test(value)) add(key, `Map ${value} to one of your fields.`);
  };
  const text = (key: string, required: boolean, label: string) => {
    const value = p[key];
    if (value === undefined && !required) return;
    if (!isText(value)) add(key, label);
  };
  const number = (key: string, required: boolean, label: string) => {
    const value = p[key];
    if (value === undefined && !required) return;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) add(key, label);
  };
  const words = (key: string, required: boolean, label: string) => {
    const value = p[key];
    if (value === undefined && !required) return;
    if (!Array.isArray(value) || value.length === 0 || !value.every(isText)) add(key, label);
  };

  switch (type) {
    case 'requiredAttachment':
      words('keywords', true, 'Add at least one filename keyword.');
      break;
    case 'requiredField':
      field('fieldId', true);
      text('fieldName', true, 'Give the field a name to show in the panel.');
      break;
    case 'approvalRecorded':
      if (p.source !== 'jsm' && p.source !== 'field') {
        add('source', 'Choose where the approval is recorded.');
      }
      if (p.source === 'field') field('fieldId', true, 'Choose the approval field.');
      text('nameKeyword', false, 'Enter the approval name to look for, or leave it empty.');
      words('approvedValues', false, 'Add at least one value that counts as approved.');
      if (p.condition !== 'always' && p.condition !== 'valueAbove') {
        add('condition', 'Choose when approval is needed.');
      }
      if (p.condition === 'valueAbove') {
        field('valueFieldId', true, 'Choose the field that holds the value.');
        number('threshold', true, 'Enter a threshold of 0 or more.');
      }
      break;
    case 'reviewerAssigned':
      field('reviewerFieldId', false);
      break;
    case 'deadline':
      field('dueFieldId', false);
      break;
    case 'latestVersion':
      text('finalKeyword', true, 'Enter the word that marks the final version, like "final".');
      words('keywords', false, 'Add at least one keyword, or leave it empty.');
      break;
    case 'linkedPage':
      number('minContentChars', true, 'Enter a minimum length of 0 or more.');
      break;
    case 'placeholderScan': {
      const extra = p.extraPatterns;
      if (extra !== undefined) {
        if (!Array.isArray(extra)) add('extraPatterns', 'Patterns must be a list.');
        else {
          for (const pattern of extra) {
            const problem = patternProblem(pattern);
            if (problem) add('extraPatterns', problem);
          }
        }
      }
      break;
    }
    case 'partyNameMatch':
      field('fieldId', true, 'Choose the counterparty field.');
      break;
    case 'signatureBlock':
      words('markers', true, 'Add at least one signature marker.');
      break;
    case 'referencedAttachments':
      words('labels', true, 'Add at least one label, such as Schedule.');
      break;
    case 'routingHint':
      if (typeof p.highRisk !== 'boolean') add('highRisk', 'Choose whether this marks high risk.');
      field('valueFieldId', false);
      number('threshold', false, 'Enter a threshold of 0 or more.');
      text('suggestion', true, 'Enter the routing suggestion to show.');
      break;
    case 'otherDealNames':
    case 'counterpartyHistory':
      field('counterpartyFieldId', true, 'Choose the counterparty field.');
      break;
    case 'fieldInDraft':
      field('fieldId', true);
      text('fieldName', true, 'Give the field a name to show in the panel.');
      if (p.match !== 'text' && p.match !== 'amount') add('match', 'Choose whether to compare text or an amount.');
      break;
    case 'priorRequest':
      field('counterpartyFieldId', true, 'Choose the counterparty field.');
      text('requestTypeId', true, 'Choose the earlier request type.');
      text('requestTypeName', true, 'Choose the earlier request type.');
      number('withinDays', false, 'Enter a number of days, or leave it empty.');
      break;
    case 'linkedWorkActive':
      words('notDoneResolutions', false, 'Add at least one resolution, or leave it empty.');
      break;
    case 'approverAuthority':
      if (p.source !== 'jsm' && p.source !== 'field') add('source', 'Choose where the approval is recorded.');
      if (p.source === 'field') {
        field('fieldId', true, 'Choose the approval field.');
        words('approvedValues', true, 'Add at least one value that counts as approved.');
      }
      text('groupName', false, 'Enter a Jira group name, or leave it empty.');
      break;
    case 'playbookCurrent':
      if (!isText(p.pageUrl) || !/^https:\/\/[^/]+\.atlassian\.net\/wiki\//.test(p.pageUrl)) {
        add('pageUrl', 'Paste the link to a Confluence page on this site.');
      }
      break;
    case 'assetRecord':
      field('counterpartyFieldId', true, 'Choose the counterparty field.');
      text('objectTypeName', true, 'Enter the Assets object type, such as Vendor.');
      text('statusAttribute', false, 'Enter the status attribute name, or leave it empty.');
      words('okStatuses', false, 'Add at least one accepted status, or leave it empty.');
      if (isText(p.statusAttribute) && !(Array.isArray(p.okStatuses) && p.okStatuses.length > 0)) {
        add('okStatuses', 'Add at least one accepted status.');
      }
      text('expiryAttribute', false, 'Enter the expiry date attribute name, or leave it empty.');
      break;
  }
  return out;
}

export interface SettingsInput {
  projectKey?: unknown;
  readyStatusId?: unknown;
  privacyMode?: unknown;
  timeZone?: unknown;
  placeholderPatterns?: unknown;
}

/**
 * The pure part of settings validation. Whether the project and status exist, and whether the
 * time zone is known, are checked by the admin service.
 */
export function validateSettings(input: SettingsInput): ValidationDetail[] {
  const details: Detail[] = [];
  if (!isText(input.projectKey)) {
    details.push({ field: 'projectKey', message: 'Choose the legal service project.' });
  }
  if (
    input.readyStatusId !== undefined &&
    input.readyStatusId !== '' &&
    !isText(input.readyStatusId)
  ) {
    details.push({ field: 'readyStatusId', message: 'Choose a status.' });
  }
  if (input.privacyMode !== undefined && typeof input.privacyMode !== 'boolean') {
    details.push({ field: 'privacyMode', message: 'Privacy mode must be on or off.' });
  }
  if (input.timeZone !== undefined && !isText(input.timeZone)) {
    details.push({ field: 'timeZone', message: 'Choose a time zone.' });
  }
  if (input.placeholderPatterns !== undefined) {
    if (!Array.isArray(input.placeholderPatterns)) {
      details.push({ field: 'placeholderPatterns', message: 'Patterns must be a list.' });
    } else {
      input.placeholderPatterns.forEach((pattern, i) => {
        const problem = patternProblem(pattern);
        if (problem) details.push({ field: `placeholderPatterns.${i}`, message: problem });
      });
    }
  }
  return details;
}
