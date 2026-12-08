/**
 * Setup form for the "Run Scrutineer check" Automation step (UI Kit, bundled by Forge from the
 * root package.json). One input: which issue to check, normally the rule's own {{issue.key}}.
 * Every change is saved with view.submit, as the Automation rule builder expects.
 */
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  HelperMessage,
  Label,
  Stack,
  Text,
  Textfield,
  useProductContext,
} from '@forge/react';
import { view } from '@forge/bridge';

const DEFAULT_KEY = '{{issue.key}}';
const FIELD_ID = 'scrutineer-issue-key';

function AutomationConfig() {
  const context = useProductContext();
  const [issueKey, setIssueKey] = useState(null);

  useEffect(() => {
    if (!context || issueKey !== null) return;
    const saved = context.extension?.data?.inputs?.issueKey;
    setIssueKey(saved || DEFAULT_KEY);
    // Save the default straight away, so the step works without any typing.
    if (!saved) void view.submit({ issueKey: DEFAULT_KEY });
  }, [context, issueKey]);

  if (issueKey === null) return null;

  return (
    <Stack space="space.150">
      <Text>
        Checks the request against its definition of ready and saves the result, like the automatic
        check. Later steps can use the outputs, for example to comment when it needs attention.
      </Text>
      <Stack space="space.050">
        <Label labelFor={FIELD_ID}>Issue key</Label>
        <Textfield
          id={FIELD_ID}
          value={issueKey}
          onChange={(event) => {
            const value = event.target.value;
            setIssueKey(value);
            void view.submit({ issueKey: value });
          }}
        />
        <HelperMessage>Usually {DEFAULT_KEY}, the issue the rule is running on.</HelperMessage>
      </Stack>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <AutomationConfig />
  </React.StrictMode>,
);
