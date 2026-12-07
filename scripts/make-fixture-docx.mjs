// Build the demo .docx files from the golden fixture paragraphs, so the documents attached to
// the dev-site tickets match tests/fixtures/legal-*.json exactly.
// Usage: node scripts/make-fixture-docx.mjs   → writes tests/fixtures/docs/*.docx
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strToU8, zipSync } from 'fflate';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'tests', 'fixtures', 'docs');
mkdirSync(outDir, { recursive: true });

const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;

const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

function documentXml(paragraphs) {
  const body = paragraphs
    .map((p) => `<w:p><w:r><w:t xml:space="preserve">${escape(p)}</w:t></w:r></w:p>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`;
}

// Fixed timestamp so the bytes are identical on every run.
const mtime = new Date(Date.UTC(2026, 11, 8, 0, 0, 0));

for (const name of ['legal-12', 'legal-13', 'legal-14']) {
  const fixture = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', `${name}.json`), 'utf8'));
  for (const doc of fixture.documents ?? []) {
    const zip = zipSync(
      {
        '[Content_Types].xml': [strToU8(contentTypes), { mtime }],
        '_rels/.rels': [strToU8(rels), { mtime }],
        'word/document.xml': [strToU8(documentXml(doc.paragraphs)), { mtime }],
      },
      { level: 6 },
    );
    writeFileSync(join(outDir, doc.filename), zip);
    console.log(`${doc.filename}: ${zip.length} bytes`);
  }
}
