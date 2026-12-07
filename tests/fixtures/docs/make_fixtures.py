"""Builds the .docx test fixtures for tests/unit/docx/extract.test.ts (T073).

Run from the repo root: python tests/fixtures/docs/make_fixtures.py
The output is committed, so tests never need Python. The other .docx files in this folder are the
demo attachments for the dev site, not test fixtures.
"""
import zipfile
from pathlib import Path

HERE = Path(__file__).parent
W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'

CONTENT_TYPES = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    '<Default Extension="xml" ContentType="application/xml"/>'
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    "</Types>"
)
RELS = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
    "</Relationships>"
)


def run(text: str) -> str:
    return f'<w:r><w:t xml:space="preserve">{text}</w:t></w:r>'


def para(*parts: str) -> str:
    return f"<w:p>{''.join(parts)}</w:p>"


def write_docx(name: str, body: str) -> None:
    doc = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {W}><w:body>{body}</w:body></w:document>'
    with zipfile.ZipFile(HERE / name, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", CONTENT_TYPES)
        z.writestr("_rels/.rels", RELS)
        z.writestr("word/document.xml", doc)


# Word splits text into runs at every formatting or spell-check boundary, so the placeholder is
# spread across three runs. Paragraph 4 has tracked-deleted text, which is not part of the draft.
write_docx(
    "draft-with-vendor-placeholder.docx",
    para(
        '<w:pPr><w:pStyle w:val="Title"/></w:pPr>',
        run("SUPPLY AGREEMENT"),
    )
    + para(run("This Agreement is made between Example Co Limited and "), run("Acme Ltd"), run("."))
    + para()  # an empty paragraph, which is not counted
    + para(
        run("Payment is due within 30 days"),
        '<w:del w:id="1" w:author="A"><w:r><w:delText>[OLD TERMS]</w:delText></w:r></w:del>',
        run("."),
    )
    + "<w:tbl><w:tr><w:tc>"
    + para(run("Fees &amp; charges"), "<w:r><w:tab/></w:r>", run("See Schedule 2"))
    + "</w:tc></w:tr></w:tbl>"
    + para(run("Notices go to [VEN"), '<w:r><w:rPr><w:b/></w:rPr><w:t>DO</w:t></w:r>', run("R] at its office."))
    + para(run("Start date: XX/XX/XXXX. Price: TBC."))
    + "<w:sectPr/>",
)

write_docx(
    "clean-nda.docx",
    para(run("MUTUAL NON-DISCLOSURE AGREEMENT"))
    + para(run("This Agreement is made between Example Co Limited and Globex Corporation."))
    + para(run("Each party shall keep the other&apos;s information &quot;confidential&quot;."))
    + para(run("Signed for and on behalf of Globex Corporation")),
)

# Not a zip at all: the first bytes of a text file with a .docx name.
(HERE / "corrupt.docx").write_bytes(b"This is not a Word document.\n")
