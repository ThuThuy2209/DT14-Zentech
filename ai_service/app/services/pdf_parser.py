import io
import pdfplumber

def parse_pdf_to_text(file_bytes: bytes) -> str:
    """Trích xuất toàn bộ văn bản thô từ file PDF bằng thư viện pdfplumber."""
    extracted_text = ""
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                extracted_text += text + "\n"
    return extracted_text.strip()