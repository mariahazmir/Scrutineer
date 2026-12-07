/** C-6 Latest version (FR-015): the newest matching file is the one, and only one, marked final. */
import type { CheckFn } from '../types';
import { compare, quotedList } from './text';

export const latestVersion: CheckFn<'latestVersion'> = (config, { snapshot }) => {
  const finalWord = config.params.finalKeyword.trim();
  const keywords = (config.params.keywords ?? []).map((k) => k.trim()).filter((k) => k !== '');
  const has = (filename: string, word: string) => filename.toLowerCase().includes(word.toLowerCase());

  const files = snapshot.attachments
    .filter((a) => keywords.length === 0 || keywords.some((k) => has(a.filename, k)))
    .sort((a, b) => compare(b.created, a.created) || compare(a.filename, b.filename));

  const newest = files[0];
  if (!newest) {
    return {
      outcome: 'na',
      reason:
        keywords.length > 0
          ? `No attachment has ${quotedList(keywords)} in its filename.`
          : 'Nothing is attached yet.',
    };
  }

  const finals = files.filter((a) => has(a.filename, finalWord));
  if (finals.length >= 2) {
    return {
      outcome: 'flag',
      reason: `${finals.length} files are marked "${finalWord}": ${quotedList(
        finals.map((a) => a.filename),
        'and',
      )}. Only one should be.`,
    };
  }
  if (!has(newest.filename, finalWord)) {
    return {
      outcome: 'flag',
      reason: `The newest file, "${newest.filename}", is not marked "${finalWord}".`,
    };
  }
  return {
    outcome: 'pass',
    reason: `The newest file, "${newest.filename}", is the only one marked "${finalWord}".`,
  };
};
