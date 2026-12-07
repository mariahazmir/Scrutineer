/** T074: .docx text extraction (research R8). Fixtures are built by tests/fixtures/docs/make_fixtures.py. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  DocxError,
  MAX_DOCUMENT_XML_BYTES,
  extractParagraphs,
  paragraphsFromXml,
} from '../../../src/docx/extract';

const fixture = (name: string) =>
  new Uint8Array(readFileSync(join(__dirname, '../../fixtures/docs', name)));

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const xml = (body: string) => `<w:document ${W}><w:body>${body}</w:body></w:document>`;

function errorOf(fn: () => unknown): DocxError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DocxError);
    return error as DocxError;
  }
  throw new Error('expected a DocxError');
}

describe('extractParagraphs', () => {
  it('splits the draft into non-empty paragraphs, in order', () => {
    expect(extractParagraphs(fixture('draft-with-vendor-placeholder.docx'))).toEqual([
      'SUPPLY AGREEMENT',
      'This Agreement is made between Example Co Limited and Acme Ltd.',
      'Payment is due within 30 days.',
      'Fees & charges See Schedule 2',
      'Notices go to [VENDOR] at its office.',
      'Start date: XX/XX/XXXX. Price: TBC.',
    ]);
  });

  it('joins text spread across several runs in one paragraph', () => {
    const paragraphs = extractParagraphs(fixture('draft-with-vendor-placeholder.docx'));
    expect(paragraphs[4]).toContain('[VENDOR]');
  });

  it('leaves out tracked deletions', () => {
    const text = extractParagraphs(fixture('draft-with-vendor-placeholder.docx')).join('\n');
    expect(text).not.toContain('OLD TERMS');
  });

  it('decodes XML entities', () => {
    expect(extractParagraphs(fixture('clean-nda.docx'))[2]).toBe(
      'Each party shall keep the other\'s information "confidential".',
    );
  });

  it('reads the demo attachments the dev site uses', () => {
    const paragraphs = extractParagraphs(fixture('Draft_v3.docx'));
    expect(paragraphs).toHaveLength(18);
    expect(paragraphs[13]).toContain('[VENDOR]');
  });

  it('refuses a file that is not a zip', () => {
    expect(errorOf(() => extractParagraphs(fixture('corrupt.docx'))).reason).toBe('corrupt');
  });

  it('says when a file is password-protected (an OLE container, not a zip)', () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
    expect(errorOf(() => extractParagraphs(ole)).reason).toBe('encrypted');
  });

  it('refuses a zip with no word/document.xml', () => {
    const zip = zipSync({ 'other.xml': strToU8('<x/>') });
    expect(errorOf(() => extractParagraphs(zip)).reason).toBe('corrupt');
  });

  it('refuses a file whose text was damaged, by its CRC, instead of reading garbage', () => {
    // Stored (not compressed) so one changed byte still unzips, as damaged deflate data can.
    const good = xml('<w:p><w:r><w:t>Jordan Lee</w:t></w:r></w:p>');
    const zip = zipSync({ 'word/document.xml': [strToU8(good), { level: 0 }] });
    expect(extractParagraphs(zip)).toEqual(['Jordan Lee']);
    const at = Buffer.from(zip).indexOf('Jordan');
    expect(at).toBeGreaterThan(0);
    const damaged = zip.slice();
    damaged[at] = 'X'.charCodeAt(0);
    expect(errorOf(() => extractParagraphs(damaged)).reason).toBe('corrupt');
  });

  it('refuses a document.xml too large to read safely', () => {
    const big = xml(`<w:p><w:r><w:t>${'a'.repeat(MAX_DOCUMENT_XML_BYTES)}</w:t></w:r></w:p>`);
    const zip = zipSync({ 'word/document.xml': strToU8(big) });
    expect(errorOf(() => extractParagraphs(zip)).reason).toBe('too-large');
  });

  it('gives each reason a plain message', () => {
    expect(new DocxError('corrupt').message).toBe('The file could not be opened as a .docx.');
    expect(new DocxError('encrypted').message).toBe('The file is password-protected.');
  });
});

describe('paragraphsFromXml', () => {
  it('turns tabs and line breaks into spaces and collapses repeated spaces', () => {
    expect(
      paragraphsFromXml(
        xml('<w:p><w:r><w:t>a</w:t><w:tab/><w:t>b</w:t><w:br/><w:t xml:space="preserve">  c</w:t></w:r></w:p>'),
      ),
    ).toEqual(['a b c']);
  });

  it('decodes numeric character references', () => {
    expect(paragraphsFromXml(xml('<w:p><w:r><w:t>&#163;5 &#x2014; ok</w:t></w:r></w:p>'))).toEqual([
      '£5 — ok',
    ]);
  });

  it('ignores self-closing empty text runs and paragraphs', () => {
    expect(paragraphsFromXml(xml('<w:p/><w:p><w:r><w:t/></w:r></w:p><w:p><w:r><w:t>x</w:t></w:r></w:p>'))).toEqual(['x']);
  });
});
