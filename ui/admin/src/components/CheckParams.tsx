import { Stack } from '@atlaskit/primitives';
import Toggle from '@atlaskit/toggle';
import type { CheckConfig, FieldOption, RequestTypeRow } from '../types';
import { Choice, FieldPicker, LabeledField, ListInput, NumberInput, TextInput } from './fields';

interface Props {
  check: CheckConfig;
  fields: FieldOption[];
  /** Other request types in the project, for "Earlier request required". */
  requestTypes?: RequestTypeRow[];
  /** Validation message for a params key, e.g. error("keywords"). */
  error: (key: string) => string | undefined;
  onChange: (params: Record<string, unknown>) => void;
}

/** Drops keys set to undefined or '' so optional params are left out rather than empty. */
function clean(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));
}

/** The parameter form for one check, by type (T062). */
export function CheckParams({ check, fields, requestTypes = [], error, onChange }: Props) {
  const p = check.params as Record<string, unknown>;
  const set = (patch: Record<string, unknown>) => onChange(clean({ ...p, ...patch }));
  const str = (key: string) => (typeof p[key] === 'string' ? (p[key] as string) : '');
  const num = (key: string) => (typeof p[key] === 'number' ? (p[key] as number) : undefined);
  const list = (key: string) => (Array.isArray(p[key]) ? (p[key] as string[]) : undefined);
  const counterparty = (
    <FieldPicker
      label="Counterparty field"
      required
      value={str('counterpartyFieldId') || undefined}
      fields={fields}
      onChange={(f) => set({ counterpartyFieldId: f?.id ?? '' })}
      error={error('counterpartyFieldId')}
      help="The field that names the other party. Use the same field in every check."
    />
  );

  switch (check.type) {
    case 'requiredAttachment':
      return (
        <ListInput
          label="Filename keywords"
          required
          value={list('keywords')}
          onChange={(keywords) => set({ keywords })}
          error={error('keywords')}
          placeholder="quote, signed"
          help="Separate with commas. An attachment passes if its name contains any of them (case ignored)."
        />
      );
    case 'requiredField':
      return (
        <FieldPicker
          label="Field"
          required
          value={str('fieldId') || undefined}
          fields={fields}
          onChange={(f) => set({ fieldId: f?.id ?? '', fieldName: f?.name ?? '' })}
          error={error('fieldId') ?? error('fieldName')}
        />
      );
    case 'approvalRecorded': {
      const fromField = p.source === 'field';
      const aboveValue = p.condition === 'valueAbove';
      return (
        <Stack space="space.150">
          <Choice
            label="Where the approval is recorded"
            required
            value={p.source as 'jsm' | 'field' | undefined}
            options={[
              { label: 'Jira Service Management approvals', value: 'jsm' },
              { label: 'A field on the request', value: 'field' },
            ]}
            onChange={(source) =>
              set({
                source,
                ...(source === 'jsm' ? { fieldId: undefined, approvedValues: undefined } : {}),
              })
            }
            error={error('source')}
          />
          {fromField ? (
            <>
              <FieldPicker
                label="Approval field"
                required
                value={str('fieldId') || undefined}
                fields={fields}
                onChange={(f) => set({ fieldId: f?.id })}
                error={error('fieldId')}
              />
              <ListInput
                label="Values that count as approved"
                value={list('approvedValues')}
                onChange={(approvedValues) =>
                  set({ approvedValues: approvedValues.length ? approvedValues : undefined })
                }
                error={error('approvedValues')}
                placeholder="Approved"
                help="Separate with commas. Leave empty to accept Approved, Yes or True."
              />
            </>
          ) : (
            <TextInput
              label="Approval name contains"
              value={str('nameKeyword')}
              onChange={(nameKeyword) => set({ nameKeyword })}
              error={error('nameKeyword')}
              placeholder="finance"
              help="Only approvals whose name contains this count. Leave empty to accept any approval."
            />
          )}
          <Choice
            label="When approval is needed"
            required
            value={p.condition as 'always' | 'valueAbove' | undefined}
            options={[
              { label: 'Always', value: 'always' },
              { label: 'When a value is above a threshold', value: 'valueAbove' },
            ]}
            onChange={(condition) =>
              set({
                condition,
                ...(condition === 'always'
                  ? { valueFieldId: undefined, threshold: undefined }
                  : {}),
              })
            }
            error={error('condition')}
          />
          {aboveValue && (
            <>
              <FieldPicker
                label="Field that holds the value"
                required
                value={str('valueFieldId') || undefined}
                fields={fields.filter((f) => f.type === 'number' || f.id === str('valueFieldId'))}
                onChange={(f) => set({ valueFieldId: f?.id })}
                error={error('valueFieldId')}
                help="Number fields only."
              />
              <NumberInput
                label="Threshold"
                required
                value={num('threshold')}
                onChange={(threshold) => set({ threshold })}
                error={error('threshold')}
                help="Approval is needed only when the value is above this. Otherwise the check is N/A."
              />
            </>
          )}
        </Stack>
      );
    }
    case 'reviewerAssigned':
      return (
        <FieldPicker
          label="Reviewer field"
          value={str('reviewerFieldId') || undefined}
          fields={fields.filter((f) => f.type === 'user' || f.id === str('reviewerFieldId'))}
          onChange={(f) => set({ reviewerFieldId: f?.id })}
          error={error('reviewerFieldId')}
          help="Optional. The check passes if the request has an assignee or this user field is filled in."
        />
      );
    case 'deadline':
      return (
        <FieldPicker
          label="Due date field"
          value={str('dueFieldId') || undefined}
          fields={fields.filter(
            (f) => f.type === 'date' || f.type === 'datetime' || f.id === str('dueFieldId'),
          )}
          onChange={(f) => set({ dueFieldId: f?.id })}
          error={error('dueFieldId')}
          help="Optional. Uses the standard Due date when empty."
        />
      );
    case 'latestVersion':
      return (
        <Stack space="space.150">
          <TextInput
            label="Final keyword"
            required
            value={str('finalKeyword')}
            onChange={(finalKeyword) => set({ finalKeyword })}
            error={error('finalKeyword')}
            placeholder="final"
          />
          <ListInput
            label="Draft filename keywords"
            value={list('keywords')}
            onChange={(keywords) => set({ keywords: keywords.length ? keywords : undefined })}
            error={error('keywords')}
            help="Optional. Only attachments whose names contain one of these count as drafts."
          />
        </Stack>
      );
    case 'linkedPage':
      return (
        <NumberInput
          label="Minimum page length (characters)"
          required
          value={num('minContentChars')}
          onChange={(minContentChars) => set({ minContentChars })}
          error={error('minContentChars')}
        />
      );
    case 'placeholderScan':
      return (
        <ListInput
          label="Extra patterns"
          separator="line"
          value={list('extraPatterns')}
          onChange={(extraPatterns) =>
            set({ extraPatterns: extraPatterns.length ? extraPatterns : undefined })
          }
          error={error('extraPatterns')}
          help="Optional. One regular expression per line, used on top of the patterns in Settings."
        />
      );
    case 'partyNameMatch':
      return (
        <FieldPicker
          label="Counterparty field"
          required
          value={str('fieldId') || undefined}
          fields={fields}
          onChange={(f) => set({ fieldId: f?.id ?? '' })}
          error={error('fieldId')}
        />
      );
    case 'signatureBlock':
      return (
        <ListInput
          label="Signature markers"
          required
          value={list('markers')}
          onChange={(markers) => set({ markers })}
          error={error('markers')}
          help="Separate with commas. The draft passes if it contains any of them."
        />
      );
    case 'referencedAttachments':
      return (
        <ListInput
          label="Labels to look for"
          required
          value={list('labels')}
          onChange={(labels) => set({ labels })}
          error={error('labels')}
          help='Separate with commas. "Schedule" finds "Schedule 2", "SCHEDULE B" and "schedule IV".'
        />
      );
    case 'routingHint':
      return (
        <Stack space="space.150">
          <TextInput
            label="Suggestion"
            required
            value={str('suggestion')}
            onChange={(suggestion) => set({ suggestion })}
            error={error('suggestion')}
            placeholder="Route to senior counsel."
          />
          <LabeledField
            label="Always suggest: this request type is high risk"
            error={error('highRisk')}
            help="Or leave this off and suggest only when the value below is above a threshold."
          >
            {({ inputId, describedBy }) => (
              <Toggle
                id={inputId}
                isChecked={p.highRisk === true}
                onChange={() => set({ highRisk: p.highRisk !== true })}
                aria-describedby={describedBy}
              />
            )}
          </LabeledField>
          <FieldPicker
            label="Only when this value…"
            value={str('valueFieldId') || undefined}
            fields={fields.filter((f) => f.type === 'number' || f.id === str('valueFieldId'))}
            onChange={(f) => set({ valueFieldId: f?.id })}
            error={error('valueFieldId')}
            help="Optional. Number fields only."
          />
          <NumberInput
            label="…is above"
            value={num('threshold')}
            onChange={(threshold) => set({ threshold })}
            error={error('threshold')}
          />
        </Stack>
      );
    case 'otherDealNames':
    case 'counterpartyHistory':
      return counterparty;
    case 'fieldInDraft':
      return (
        <Stack space="space.150">
          <FieldPicker
            label="Field"
            required
            value={str('fieldId') || undefined}
            fields={fields}
            onChange={(f) =>
              set({
                fieldId: f?.id ?? '',
                fieldName: f?.name ?? '',
                ...(f ? { match: f.type === 'number' ? 'amount' : 'text' } : {}),
              })
            }
            error={error('fieldId') ?? error('fieldName')}
          />
          <Choice
            label="Compare as"
            required
            value={p.match as 'text' | 'amount' | undefined}
            options={[
              { label: 'An amount (120,000 matches $120,000.00 and 120k)', value: 'amount' },
              { label: 'Text (case and punctuation ignored)', value: 'text' },
            ]}
            onChange={(match) => set({ match })}
            error={error('match')}
          />
        </Stack>
      );
    case 'priorRequest':
      return (
        <Stack space="space.150">
          {counterparty}
          <Choice
            label="Earlier request type"
            required
            value={str('requestTypeId') || undefined}
            options={requestTypes.map((t) => ({ label: t.name, value: t.id }))}
            onChange={(id) =>
              set({ requestTypeId: id, requestTypeName: requestTypes.find((t) => t.id === id)?.name ?? '' })
            }
            error={error('requestTypeId') ?? error('requestTypeName')}
            help="A resolved request of this type for the same counterparty must exist in the project."
          />
          <NumberInput
            label="Within the last (days)"
            value={num('withinDays')}
            onChange={(withinDays) => set({ withinDays })}
            error={error('withinDays')}
            help="Optional. Leave empty to accept any earlier request."
          />
        </Stack>
      );
    case 'linkedWorkActive':
      return (
        <ListInput
          label="Resolutions that mean the work is off"
          value={list('notDoneResolutions')}
          onChange={(notDoneResolutions) =>
            set({ notDoneResolutions: notDoneResolutions.length ? notDoneResolutions : undefined })
          }
          error={error('notDoneResolutions')}
          placeholder="Won't Do, Cancelled"
          help="Optional. Leave empty for Won't Do, Won't Fix, Cancelled, Declined, Duplicate and Rejected."
        />
      );
    case 'approverAuthority': {
      const fromField = p.source === 'field';
      return (
        <Stack space="space.150">
          <Choice
            label="Where the approval is recorded"
            required
            value={p.source as 'jsm' | 'field' | undefined}
            options={[
              { label: 'Jira Service Management approvals', value: 'jsm' },
              { label: 'A field on the request', value: 'field' },
            ]}
            onChange={(source) =>
              set({ source, ...(source === 'jsm' ? { fieldId: undefined, approvedValues: undefined } : {}) })
            }
            error={error('source')}
          />
          {fromField && (
            <>
              <FieldPicker
                label="Approval field"
                required
                value={str('fieldId') || undefined}
                fields={fields}
                onChange={(f) => set({ fieldId: f?.id })}
                error={error('fieldId')}
              />
              <ListInput
                label="Values that count as approved"
                required
                value={list('approvedValues')}
                onChange={(approvedValues) => set({ approvedValues })}
                error={error('approvedValues')}
                placeholder="Approved"
              />
            </>
          )}
          <TextInput
            label="Approver group"
            value={str('groupName')}
            onChange={(groupName) => set({ groupName })}
            error={error('groupName')}
            placeholder="finance-approvers"
            help="Optional. A Jira group whose members may approve. The requester can never approve their own request."
          />
        </Stack>
      );
    }
    case 'playbookCurrent':
      return (
        <TextInput
          label="Playbook page link"
          required
          value={str('pageUrl')}
          onChange={(pageUrl) => set({ pageUrl: pageUrl.trim() })}
          error={error('pageUrl')}
          placeholder="https://your-site.atlassian.net/wiki/spaces/LEGAL/pages/123/Vendor+playbook"
          help="The Confluence page these rules come from."
        />
      );
    case 'assetRecord':
      return (
        <Stack space="space.150">
          {counterparty}
          <TextInput
            label="Assets object type"
            required
            value={str('objectTypeName')}
            onChange={(objectTypeName) => set({ objectTypeName })}
            error={error('objectTypeName')}
            placeholder="Vendor"
            help="Objects of this type are matched to the counterparty by name."
          />
          <TextInput
            label="Status attribute"
            value={str('statusAttribute')}
            onChange={(statusAttribute) => set({ statusAttribute })}
            error={error('statusAttribute')}
            placeholder="Status"
            help="Optional."
          />
          <ListInput
            label="Accepted statuses"
            value={list('okStatuses')}
            onChange={(okStatuses) => set({ okStatuses: okStatuses.length ? okStatuses : undefined })}
            error={error('okStatuses')}
            placeholder="Approved"
            help="Needed when a status attribute is set."
          />
          <TextInput
            label="Expiry date attribute"
            value={str('expiryAttribute')}
            onChange={(expiryAttribute) => set({ expiryAttribute })}
            error={error('expiryAttribute')}
            placeholder="Review expires"
            help="Optional. Flags the vendor when this date has passed."
          />
        </Stack>
      );
  }
}
