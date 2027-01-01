"""Dịch vụ nhận diện văn bản tiếng Việt từ ảnh chụp/scan hóa đơn bằng PaddleOCR."""

import inspect
import io

# Lưu trữ thể hiện PaddleOCR khởi tạo lười (lazy load) để tránh nạp lại model nhiều lần
ocr_engine = None


def get_ocr_engine():
    """Khởi tạo và trả về engine PaddleOCR hỗ trợ tiếng Việt (tương thích cả 2.x và 3.x)."""
    global ocr_engine
    if ocr_engine is None:
        try:
            from paddleocr import PaddleOCR

            init_params = inspect.signature(PaddleOCR.__init__).parameters
            if "use_textline_orientation" in init_params:
                # PaddleOCR 3.x: tắt các model phụ nặng và tắt MKLDNN/oneDNN để tránh lỗi PIR trên CPU Docker
                ocr_engine = PaddleOCR(
                    lang="vi",
                    use_doc_orientation_classify=False,
                    use_doc_unwarping=False,
                    use_textline_orientation=False,
                    enable_mkldnn=False,
                )
            else:
                # PaddleOCR 2.x
                ocr_engine = PaddleOCR(use_angle_cls=True, lang="vi")
        except ImportError:
            raise RuntimeError(
                "Thư viện 'paddleocr' chưa được cài đặt. Hãy chạy: pip install paddleocr paddlepaddle"
            )
    return ocr_engine


def _extract_lines_from_ocr_result(result) -> list[str]:
    """Chuẩn hóa kết quả trả về từ cả PaddleOCR 3.x (dict/OCRResult) và 2.x (list)."""
    extracted_text: list[str] = []
    if not result:
        return extracted_text

    for page_res in result:
        if page_res is None:
            continue
        # PaddleOCR 3.x: page_res là dict hoặc OCRResult có key/attr 'rec_texts'
        rec_texts = None
        if isinstance(page_res, dict):
            rec_texts = page_res.get("rec_texts")
        elif hasattr(page_res, "get"):
            rec_texts = page_res.get("rec_texts")
        elif hasattr(page_res, "rec_texts"):
            rec_texts = getattr(page_res, "rec_texts", None)

        if rec_texts is not None:
            for text in rec_texts:
                if text and str(text).strip():
                    extracted_text.append(str(text).strip())
            continue

        # PaddleOCR 2.x: page_res là list các [box, (text, score)]
        if isinstance(page_res, list):
            for line in page_res:
                if (
                    isinstance(line, (list, tuple))
                    and len(line) >= 2
                    and isinstance(line[1], (list, tuple))
                    and len(line[1]) >= 1
                ):
                    text = str(line[1][0]).strip()
                    if text:
                        extracted_text.append(text)

    return extracted_text


def parse_image_to_text(file_bytes: bytes) -> str:
    """Nhận diện toàn bộ văn bản tiếng Việt từ dữ liệu byte của ảnh chụp/scan."""
    engine = get_ocr_engine()

    try:
        from PIL import Image
        import numpy as np
    except ImportError:
        raise RuntimeError("Cần cài đặt 'pillow' và 'numpy' để xử lý ảnh.")

    # Chuẩn hóa ảnh về hệ màu RGB trước khi đưa vào PaddleOCR
    image = Image.open(io.BytesIO(file_bytes)).convert("RGB")
    if max(image.size) > 1024:
        resample = (
            Image.Resampling.LANCZOS
            if hasattr(Image, "Resampling")
            else Image.LANCZOS
        )
        image.thumbnail((1024, 1024), resample)
    image_np = np.array(image)

    ocr_params = inspect.signature(engine.ocr).parameters
    if "cls" in ocr_params:
        result = engine.ocr(image_np, cls=True)
    else:
        result = engine.ocr(image_np)

    return "\n".join(_extract_lines_from_ocr_result(result)).strip()
