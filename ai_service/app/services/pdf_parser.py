"""Dịch vụ trích xuất văn bản và chuyển trang PDF sang ảnh (hỗ trợ PDF scan) bằng pdfplumber."""

import io
from typing import List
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


def render_pdf_pages_to_png_bytes(file_bytes: bytes, resolution: int = 200) -> List[bytes]:
    """
    Chuyển từng trang PDF dạng scan (không có lớp văn bản) thành dữ liệu ảnh PNG
    để đưa vào PaddleOCR nhận diện chữ.
    """
    png_pages: List[bytes] = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            pil_image = page.to_image(resolution=resolution).original
            buf = io.BytesIO()
            pil_image.save(buf, format="PNG")
            png_pages.append(buf.getvalue())
    return png_pages
