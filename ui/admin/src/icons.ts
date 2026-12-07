/**
 * Atlaskit core icons ship only as CommonJS (`exports.default`). The production bundler can hand
 * a default import over as the whole module object, which crashes React with error #130
 * ("Element type is invalid ... got: object"). Import every icon from here instead, as the
 * panel does (ui/panel/src/icons.ts).
 */
import ArrowDown from '@atlaskit/icon/core/arrow-down';
import ArrowUp from '@atlaskit/icon/core/arrow-up';

export function unwrapDefault<T>(mod: T): T {
  if (mod && typeof mod === 'object' && 'default' in mod) {
    return (mod as unknown as { default: T }).default;
  }
  return mod;
}

export const ArrowDownIcon = unwrapDefault(ArrowDown);
export const ArrowUpIcon = unwrapDefault(ArrowUp);
