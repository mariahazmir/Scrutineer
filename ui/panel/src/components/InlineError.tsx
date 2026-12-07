import type { ReactNode } from 'react';
import { Inline, Text } from '@atlaskit/primitives';
import { token } from '@atlaskit/tokens';
import { StatusErrorIcon } from '../icons';

/** An error line with an icon as well as colour, like @atlaskit/form's ErrorMessage. */
export function InlineError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <Inline space="space.050" alignBlock="center">
      <StatusErrorIcon label="" color={token('color.icon.danger')} size="small" />
      <Text id={id} size="small" color="color.text.danger">
        {children}
      </Text>
    </Inline>
  );
}
