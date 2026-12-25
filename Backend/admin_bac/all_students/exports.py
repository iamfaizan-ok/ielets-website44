"""Sanitized CSV, XLSX, and PDF export generators for Student Alumni reports."""

import csv
import io
from xml.sax.saxutils import escape as xml_escape
import zipfile

FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def sanitize_spreadsheet_cell(value: object) -> str:
    """Neutralize CSV/Excel formula injection (DDE / =cmd|...) on untrusted text."""
    text = "" if value is None else str(value)
    if text and text[0] in FORMULA_PREFIXES:
        return "'" + text
    return text


def build_alumni_csv(rows: list[list[object]], headers: list[str]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([sanitize_spreadsheet_cell(h) for h in headers])
    for row in rows:
        writer.writerow([sanitize_spreadsheet_cell(cell) for cell in row])
    return ("\ufeff" + buf.getvalue()).encode("utf-8")


def _col_letter(idx: int) -> str:
    result = ""
    n = idx + 1
    while n > 0:
        n, rem = divmod(n - 1, 26)
        result = chr(65 + rem) + result
    return result


def build_alumni_xlsx(rows: list[list[object]], headers: list[str]) -> bytes:
    """Builds a minimal standards-compliant OOXML .xlsx workbook with formula sanitization."""
    all_rows = [headers, *rows]
    sheet_rows_xml = []
    for r_idx, row in enumerate(all_rows, start=1):
        cells_xml = []
        for c_idx, raw_val in enumerate(row):
            ref = f"{_col_letter(c_idx)}{r_idx}"
            if isinstance(raw_val, (int, float)) and not isinstance(raw_val, bool):
                cells_xml.append(f'<c r="{ref}"><v>{raw_val}</v></c>')
            else:
                safe = xml_escape(sanitize_spreadsheet_cell(raw_val))
                cells_xml.append(f'<c r="{ref}" t="inlineStr"><is><t>{safe}</t></is></c>')
        sheet_rows_xml.append(f'<row r="{r_idx}">{"".join(cells_xml)}</row>')

    worksheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<sheetData>{"".join(sheet_rows_xml)}</sheetData>'
        "</worksheet>"
    )
    content_types_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        "</Types>"
    )
    rels_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
        'Target="xl/workbook.xml"/>'
        "</Relationships>"
    )
    workbook_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="Student Alumni" sheetId="1" r:id="rId1"/></sheets>'
        "</workbook>"
    )
    workbook_rels_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
        'Target="worksheets/sheet1.xml"/>'
        "</Relationships>"
    )

    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types_xml)
        zf.writestr("_rels/.rels", rels_xml)
        zf.writestr("xl/workbook.xml", workbook_xml)
        zf.writestr("xl/_rels/workbook.xml.rels", workbook_rels_xml)
        zf.writestr("xl/worksheets/sheet1.xml", worksheet_xml)
    return out.getvalue()


def _pdf_escape(text: str) -> str:
    ascii_safe = text.encode("latin-1", "replace").decode("latin-1")
    return ascii_safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_alumni_pdf(title: str, subtitle: str, lines: list[str]) -> bytes:
    """Builds a clean multi-page PDF 1.4 report using standard Helvetica/Courier fonts."""
    page_size = 42
    chunks = [lines[i : i + page_size] for i in range(0, max(len(lines), 1), page_size)]
    objects: list[bytes] = []

    # 1: Catalog, 2: Pages, 3: Font Helvetica, 4: Font Courier
    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    page_ids: list[int] = []
    next_id = 5
    page_objs: list[tuple[int, bytes, int, bytes]] = []

    for p_idx, chunk in enumerate(chunks, start=1):
        stream_lines = [
            "BT",
            "/F1 15 Tf",
            "40 755 Td",
            f"({_pdf_escape(title)}) Tj",
            "/F1 9 Tf",
            "0 -16 Td",
            f"({_pdf_escape(subtitle + f'  |  Page {p_idx}/{len(chunks)}')}) Tj",
            "/F2 8 Tf",
            "0 -22 Td",
        ]
        for line in chunk:
            stream_lines.append(f"({_pdf_escape(line[:105])}) Tj")
            stream_lines.append("0 -15 Td")
        stream_lines.append("ET")
        stream_bytes = "\n".join(stream_lines).encode("latin-1", "replace")
        page_id = next_id
        content_id = next_id + 1
        next_id += 2
        page_ids.append(page_id)
        page_objs.append(
            (
                page_id,
                f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> "
                f"/Contents {content_id} 0 R >>".encode("ascii"),
                content_id,
                b"<< /Length " + str(len(stream_bytes)).encode("ascii") + b" >>\nstream\n" + stream_bytes + b"\nendstream",
            )
        )

    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>".encode("ascii"))
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>")
    for _pid, p_body, _cid, c_body in page_objs:
        objects.append(p_body)
        objects.append(c_body)

    buf = io.BytesIO()
    buf.write(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for obj_num, obj_body in enumerate(objects, start=1):
        offsets.append(buf.tell())
        buf.write(f"{obj_num} 0 obj\n".encode("ascii"))
        buf.write(obj_body)
        buf.write(b"\nendobj\n")

    xref_pos = buf.tell()
    buf.write(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    buf.write(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.write(f"{off:010d} 00000 n \n".encode("ascii"))
    buf.write(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return buf.getvalue()
