"""Dịch vụ trích xuất văn bản thô từ tệp hóa đơn PDF bằng thư viện pdfplumber."""

import io
import pdfplumber


def parse_pdf_to_text(file_bytes: bytes) -> str:
    """Trích xuất toàn bộ văn bản thô từ dữ liệu byte của file PDF."""
    pages_text = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                pages_text.append(text)
    return "\n".join(pages_text).strip()
