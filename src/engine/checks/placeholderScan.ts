/** C-8 Placeholder scan (FR-017): leftover template text such as "[VENDOR]" or "TBC". */
import type { CheckFn } from '../types';
import { evidenceList, located, readableDocuments, skippedNote, snippet } from './documents';

interface Match {
  text: string;
  filename: string;
  paragraph: number;
}

interface Span {
  start: number;
  end: number;
  text: string;
}

export const placeholderScan: CheckFn<'placeholderScan'> = (config, { snapshot, settings }) => {
  const docs = readableDocuments(snapshot);
  if (!Array.isArray(docs)) return docs;

  const sources = [...new Set([...settings.placeholderPatterns, ...(config.params.extraPatterns ?? [])])];
  // Patterns are validated on save; a broken one throws here and the engine reports
  // "Could not verify" for this check only.
  const patterns = sources.map((source) => new RegExp(source, 'g'));

  const matches: Match[] = [];
  for (const doc of docs) {
    doc.paragraphs.forEach((text, i) => {
      for (const span of spansIn(text, patterns)) {
        matches.push({ text: span.text, filename: doc.filename, paragraph: i + 1 });
      }
    });
  }

  const files = docs.map((d) => d.filename).join(', ');
  const first = matches[0];
  if (!first) {
    return { outcome: 'pass', reason: `No placeholder text in ${files}.${skippedNote(snapshot)}` };
  }
  const quoted = `"${snippet(first.text)}"`;
  const place = `${first.filename}, paragraph ${first.paragraph}`;
  const reason =
    matches.length === 1
      ? `Placeholder ${quoted} is still in ${place}.`
      : `${matches.length} placeholders are still in the draft. The first is ${quoted} in ${place}.`;
  return {
    outcome: 'flag',
    reason,
    evidence: evidenceList(matches.map((m) => located(m.text, m.filename, m.paragraph))),
  };
};

/**
 * Every non-empty match of every pattern, in text order. A match inside another match (such as
 * "TBC" inside "[TBC]") is the same placeholder, so it is dropped.
 */
function spansIn(text: string, patterns: readonly RegExp[]): Span[] {
  const spans: Span[] = [];
  for (const pattern of patterns) {
    for (const m of text.matchAll(pattern)) {
      if (m[0] !== '') spans.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    }
  }
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: Span[] = [];
  for (const span of spans) {
    const last = kept[kept.length - 1];
    if (!last || span.start >= last.end) kept.push(span);
  }
  return kept;
}
