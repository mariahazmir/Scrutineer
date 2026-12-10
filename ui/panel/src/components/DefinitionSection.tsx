import { useId, useState } from 'react';
import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import type { CheckConfig, DefinitionOfReady } from '../types';
import { ChevronDownIcon, ChevronRightIcon } from '../icons';

const quoted = (words: string[]) => words.map((w) => `"${w}"`).join(' or ');
const money = (n: number) => n.toLocaleString();

/** One plain-language line per rule, so the definition reads like a checklist. */
export function describeCheck(check: CheckConfig): string {
  switch (check.type) {
    case 'requiredAttachment':
      return `An attachment with ${quoted(check.params.keywords)} in its filename.`;
    case 'requiredField':
      return `${check.params.fieldName} is filled in.`;
    case 'approvalRecorded': {
      const when =
        check.params.condition === 'valueAbove' && check.params.threshold !== undefined
          ? `when the value is above ${money(check.params.threshold)}`
          : 'always';
      const source = check.params.source === 'field' ? 'an approval field' : 'request approvals';
      return `Approval recorded (${when}), read from ${source}.`;
    }
    case 'reviewerAssigned':
      return check.params.reviewerFieldId
        ? 'The request is assigned, or a legal reviewer is set.'
        : 'The request is assigned.';
    case 'deadline':
      return 'A due date is set and has not passed.';
    case 'latestVersion':
      return `The newest matching file has "${check.params.finalKeyword}" in its name.`;
    case 'linkedPage':
      return `Linked Confluence pages have more than ${check.params.minContentChars} characters.`;
    case 'placeholderScan':
      return 'No placeholder text (such as [VENDOR] or TBC) in any attached draft.';
    case 'partyNameMatch':
      return 'The counterparty name appears in the latest draft.';
    case 'signatureBlock':
      return 'The latest draft has a signature block.';
    case 'referencedAttachments':
    {
      const labels = check.params.labels.map((l) => l.toLowerCase());
      const list =
        labels.length > 1 ? `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}` : labels.join('');
      return `Every ${list} the latest draft refers to is attached or included.`;
    }
    case 'routingHint':
      return check.params.suggestion;
    case 'otherDealNames':
      return "The latest draft does not name another request's counterparty.";
    case 'fieldInDraft':
      return `${check.params.fieldName} on the request matches the latest draft.`;
    case 'priorRequest':
      return `A resolved ${check.params.requestTypeName} request exists for the same counterparty${check.params.withinDays ? ` (last ${check.params.withinDays} days)` : ''}.`;
    case 'counterpartyHistory':
      return 'Shows earlier requests with the same counterparty (information only).';
    case 'linkedWorkActive':
      return 'No linked work was closed as cancelled or not needed.';
    case 'approverAuthority':
      return check.params.groupName
        ? `The approval was recorded by a member of ${check.params.groupName}, not the requester.`
        : 'The approval was recorded by someone other than the requester.';
    case 'playbookCurrent':
      return 'Notes when the legal playbook changed after these rules were saved (information only).';
    case 'assetRecord':
      return `The counterparty is approved in the ${check.params.objectTypeName} list in Assets.`;
  }
}

const listStyles = xcss({ padding: 'space.0', margin: 'space.0' });
const itemStyles = xcss({ paddingBlock: 'space.050' });

/** Collapsible list of every rule for this request type, disabled ones greyed out (T042). */
export function DefinitionSection({ definition }: { definition: DefinitionOfReady }) {
  const [open, setOpen] = useState(false);
  const regionId = useId();
  return (
    <Stack space="space.100">
      <Box>
        <Button
          appearance="subtle"
          spacing="compact"
          iconBefore={open ? ChevronDownIcon : ChevronRightIcon}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={regionId}
        >
          Definition of ready: {definition.name} ({definition.checks.length} rules)
        </Button>
      </Box>
      {open && (
        <Stack as="ul" id={regionId} xcss={listStyles}>
          {definition.checks.map((check) => (
            <Box as="li" key={check.id} xcss={itemStyles}>
              <Stack space="space.025">
                <Inline space="space.100" alignBlock="center" shouldWrap>
                  <Text
                    weight="semibold"
                    color={check.enabled ? 'color.text' : 'color.text.disabled'}
                  >
                    {check.title}
                  </Text>
                  {!check.enabled && <Lozenge>Off</Lozenge>}
                  {check.enabled && check.owedBy && (
                    <Text size="small" color="color.text.subtle">
                      Owed by {check.owedBy}
                    </Text>
                  )}
                </Inline>
                <Text
                  size="small"
                  color={check.enabled ? 'color.text.subtle' : 'color.text.disabled'}
                >
                  {describeCheck(check)}
                </Text>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
