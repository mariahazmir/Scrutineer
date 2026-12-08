import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import { Box, Inline, Stack, Text, xcss } from '@atlaskit/primitives';
import type { RequestTypeRow } from '../types';

interface Props {
  requestTypes: RequestTypeRow[];
  selectedId: string | null;
  onEdit: (row: RequestTypeRow) => void;
  onPreset: (row: RequestTypeRow) => void;
}

const sectionStyles = xcss({
  padding: 'space.200',
  borderRadius: 'radius.medium',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border',
});

// Every row keeps the same inline padding, so selecting one does not shift its text.
const rowStyles = xcss({
  paddingBlock: 'space.100',
  paddingInline: 'space.100',
  borderBlockEndWidth: 'border.width',
  borderBlockEndStyle: 'solid',
  borderBlockEndColor: 'color.border',
});

const selectedRowStyles = xcss({
  backgroundColor: 'color.background.selected',
});

function summary(row: RequestTypeRow): string {
  const d = row.definition;
  if (!d) return 'No definition';
  const checks = d.checkCount === 1 ? '1 check' : `${d.checkCount} checks`;
  const off = d.checkCount - d.enabledCount;
  return `Version ${d.version} · ${checks}${off > 0 ? ` (${off} off)` : ''}`;
}

/** Each request type with its definition version and check count, or "No definition" (T061). */
export function RequestTypeList({ requestTypes, selectedId, onEdit, onPreset }: Props) {
  return (
    <Box xcss={sectionStyles} as="section">
      <Stack space="space.150">
        <Heading size="medium" as="h2">
          Definitions of ready
        </Heading>
        <Text as="p" color="color.text.subtle">
          Each request type can have its own list of checks. Requests whose type has no definition
          are not checked.
        </Text>
        {requestTypes.length === 0 ? (
          <Text as="p">This project has no request types you can see.</Text>
        ) : (
          <Stack space="space.0" role="list">
            {requestTypes.map((row) => (
              <Box
                role="listitem"
                key={row.id}
                xcss={[rowStyles, row.id === selectedId ? selectedRowStyles : undefined]}
              >
                <Inline spread="space-between" alignBlock="center" space="space.100">
                  <Stack space="space.025">
                    <Text weight="semibold">{row.name}</Text>
                    <Inline space="space.075" alignBlock="center">
                      {row.definition ? (
                        <Lozenge appearance="success">Set up</Lozenge>
                      ) : (
                        <Lozenge>Not set up</Lozenge>
                      )}
                      <Text size="small" color="color.text.subtle">
                        {summary(row)}
                      </Text>
                    </Inline>
                  </Stack>
                  {/* Default buttons only: one primary per row would put a wall of blue down the list. */}
                  <Inline space="space.075">
                    <Button
                      spacing="compact"
                      onClick={() => onPreset(row)}
                      aria-label={`Use a preset for ${row.name}`}
                    >
                      Use a preset
                    </Button>
                    <Button
                      spacing="compact"
                      onClick={() => onEdit(row)}
                      testId={`edit-${row.id}`}
                      aria-label={`${row.definition ? 'Edit' : 'Create'} the definition for ${row.name}`}
                    >
                      {row.definition ? 'Edit' : 'Create'}
                    </Button>
                  </Inline>
                </Inline>
              </Box>
            ))}
          </Stack>
        )}
      </Stack>
    </Box>
  );
}
