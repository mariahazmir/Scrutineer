/**
 * .docx → paragraphs (research R8, T076). Pure: bytes in, strings out, no Forge imports.
 *
 * Unzips only `word/document.xml` with fflate, collects `<w:t>` text and starts a new paragraph
 * at every `</w:p>`. Empty paragraphs are dropped, so "paragraph 14" counts paragraphs with
 * text. Tracked deletions live in `<w:delText>`, which is not collected. The text is only ever
 * held in memory (Constitution IV).
 */
import { strFromU8, unzipSync } from 'fflate';

/** Uncompressed size cap for document.xml: guards against zip bombs. */
export const MAX_DOCUMENT_XML_BYTES = 8 * 1024 * 1024;

export type DocxProblem = 'corrupt' | 'encrypted' | 'too-large';

const MESSAGES: Record<DocxProblem, string> = {
  corrupt: 'The file could not be opened as a .docx.',
  encrypted: 'The file is password-protected.',
  'too-large': 'The document text is too large to read.',
};

export class DocxError extends Error {
  constructor(readonly reason: DocxProblem) {
    super(MESSAGES[reason]);
    this.name = 'DocxError';
  }
}

const DOCUMENT = 'word/document.xml';
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04];
/** Password-protected Office files are OLE compound files, not zips. */
const OLE_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

const startsWith = (bytes: Uint8Array, magic: number[]) => magic.every((b, i) => bytes[i] === b);

export function extractParagraphs(bytes: Uint8Array): string[] {
  if (startsWith(bytes, OLE_MAGIC)) throw new DocxError('encrypted');
  if (!startsWith(bytes, ZIP_MAGIC)) throw new DocxError('corrupt');

  let tooLarge = false;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (file) => {
        if (file.name !== DOCUMENT) return false;
        if (file.originalSize > MAX_DOCUMENT_XML_BYTES) {
          tooLarge = true;
          return false;
        }
        return true;
      },
    });
  } catch {
    throw new DocxError('corrupt');
  }
  if (tooLarge) throw new DocxError('too-large');
  const document = files[DOCUMENT];
  if (!document) throw new DocxError('corrupt');
  // fflate does not check CRCs, and damaged deflate data can still inflate to garbage. Without
  // this, a damaged draft would be read as wrong text and give a confident, wrong result.
  if (crc32(document) !== storedCrc(bytes, DOCUMENT)) throw new DocxError('corrupt');
  return paragraphsFromXml(strFromU8(document));
}

/** The CRC-32 the zip's central directory records for `name`, or null if not found. */
function storedCrc(zip: Uint8Array, name: string): number | null {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // End of central directory: at least 22 bytes from the end, plus up to 64 KB of comment.
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  for (let n = 0; n < count && offset + 46 <= zip.length; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) return null;
    const nameLength = view.getUint16(offset + 28, true);
    const extra = view.getUint16(offset + 30, true);
    const comment = view.getUint16(offset + 32, true);
    if (strFromU8(zip.subarray(offset + 46, offset + 46 + nameLength)) === name) {
      return view.getUint32(offset + 16, true);
    }
    offset += 46 + nameLength + extra + comment;
  }
  return null;
}

let crcTable: Uint32Array | undefined;

function crc32(data: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of data) crc = (crcTable[(crc ^ byte) & 0xff] as number) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// Text runs, tabs and breaks, and paragraph ends, in document order.
const TOKENS = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:(?:tab|br|cr)(?:\s[^>]*)?\/>|<\/w:p>/g;

export function paragraphsFromXml(xml: string): string[] {
  const paragraphs: string[] = [];
  let current = '';
  for (const match of xml.matchAll(TOKENS)) {
    const token = match[0];
    if (token === '</w:p>') {
      const text = current.replace(/\s+/g, ' ').trim();
      if (text !== '') paragraphs.push(text);
      current = '';
    } else if (match[1] !== undefined) {
      current += decodeEntities(match[1]);
    } else {
      current += ' ';
    }
  }
  return paragraphs;
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (whole, name: string) => {
    if (name.startsWith('#x')) return codePoint(parseInt(name.slice(2), 16), whole);
    if (name.startsWith('#')) return codePoint(parseInt(name.slice(1), 10), whole);
    return NAMED[name] ?? whole;
  });
}

function codePoint(n: number, fallback: string): string {
  return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : fallback;
}
