import type { CheckRegistry } from '../types';
import { approvalRecorded } from './approvalRecorded';
import { deadline } from './deadline';
import { latestVersion } from './latestVersion';
import { linkedPage } from './linkedPage';
import { partyNameMatch } from './partyNameMatch';
import { placeholderScan } from './placeholderScan';
import { requiredAttachment } from './requiredAttachment';
import { requiredField } from './requiredField';
import { reviewerAssigned } from './reviewerAssigned';
import { routingHint } from './routingHint';
import { referencedAttachments } from './referencedAttachments';
import { signatureBlock } from './signatureBlock';
import { otherDealNames } from './otherDealNames';
import { fieldInDraft } from './fieldInDraft';
import { priorRequest } from './priorRequest';
import { counterpartyHistory } from './counterpartyHistory';
import { linkedWorkActive } from './linkedWorkActive';
import { approverAuthority } from './approverAuthority';
import { playbookCurrent } from './playbookCurrent';
import { assetRecord } from './assetRecord';

/**
 * The check registry: one implementation per CheckType, each in its own file in this folder.
 * Checks are registered story by story (tasks.md): C-1..C-5 in Phase 3 (T034), document
 * checks (C-6..C-9) in Phase 7, signatureBlock and routingHint in Phase 9 (stretch), referencedAttachments on 9 Dec. A type with no entry here evaluates to N/A ("not available yet").
 */
export const checkRegistry: CheckRegistry = {
  requiredAttachment,
  requiredField,
  approvalRecorded,
  reviewerAssigned,
  deadline,
  latestVersion,
  linkedPage,
  placeholderScan,
  partyNameMatch,
  signatureBlock,
  referencedAttachments,
  routingHint,
  otherDealNames,
  fieldInDraft,
  priorRequest,
  counterpartyHistory,
  linkedWorkActive,
  approverAuthority,
  playbookCurrent,
  assetRecord,
};
