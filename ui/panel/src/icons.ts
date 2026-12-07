/**
 * Atlaskit core icons ship only as CommonJS (`exports.default`). The production bundler can hand
 * a default import over as the whole module object, which crashes React with error #130
 * ("Element type is invalid ... got: object"). Import every icon from here instead.
 */
import CheckCircle from '@atlaskit/icon/core/check-circle';
import ChevronDown from '@atlaskit/icon/core/chevron-down';
import ChevronRight from '@atlaskit/icon/core/chevron-right';
import Minus from '@atlaskit/icon/core/minus';
import StatusError from '@atlaskit/icon/core/status-error';
import StatusInformation from '@atlaskit/icon/core/status-information';
import StatusWarning from '@atlaskit/icon/core/status-warning';

export function unwrapDefault<T>(mod: T): T {
  if (mod && typeof mod === 'object' && 'default' in mod) {
    return (mod as unknown as { default: T }).default;
  }
  return mod;
}

export const CheckCircleIcon = unwrapDefault(CheckCircle);
export const ChevronDownIcon = unwrapDefault(ChevronDown);
export const ChevronRightIcon = unwrapDefault(ChevronRight);
export const MinusIcon = unwrapDefault(Minus);
export const StatusErrorIcon = unwrapDefault(StatusError);
export const StatusInformationIcon = unwrapDefault(StatusInformation);
export const StatusWarningIcon = unwrapDefault(StatusWarning);
