"""Router xử lý OCR và bóc tách dữ liệu hóa đơn mua vào (PDF / Hình ảnh)."""

import logging
import traceback
from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form

logger = logging.getLogger(__name__)
from app.core.config import settings
from app.core.response import success_response, error_response
from app.services.pdf_parser import parse_pdf_to_text, render_pdf_pages_to_png_bytes
from app.services.ocr_service import parse_image_to_text
from app.services.ai_agent import extract_invoice_structured_data
from app.services.anomaly_detector import detect_duplicate

router = APIRouter(prefix="/invoices", tags=["Invoice Processing"])

NOT_INVOICE_MESSAGE = "Tài liệu tải lên không phải hóa đơn GTGT"


def _empty_invoice_payload() -> dict:
    """Trả về cấu trúc hóa đơn rỗng ("" / 0.0), tuyệt đối không tự bịa số liệu."""
    return {
        "supplier_tax_id": "",
        "supplier_name": "",
        "buyer_tax_id": "",
        "buyer_name": "",
        "invoice_number": "",
        "invoice_date": "",
        "subtotal": 0.0,
        "vat_amount": 0.0,
        "total_amount": 0.0,
        "items": [],
        "suggested_account": "",
        "accounting_reason": "",
        "flags": ["ERROR_NOT_INVOICE"],
    }


@router.post("/extract-ocr")
async def extract_invoice(
    file: UploadFile = File(...),
    company_id: Optional[str] = Form(default=None, description="ID doanh nghiệp (multi-tenant)"),
    company_tax_id: Optional[str] = Form(default=None, description="Mã số thuế doanh nghiệp người mua để đối chiếu"),
    company_name: Optional[str] = Form(default=None, description="Tên doanh nghiệp người mua để đối chiếu"),
):
    """
    Nhận tệp hóa đơn mua vào (.pdf, .jpg, .jpeg, .png, .webp), đọc văn bản thô qua PDF/OCR,
    bóc tách JSON chuẩn hóa đơn bằng AI và gắn cờ cảnh báo bất thường tự động.
    """
    filename = (file.filename or "").lower()
    image_extensions = (".png", ".jpg", ".jpeg", ".webp")

    # 1. Kiểm tra định dạng file
    if not filename.endswith((".pdf", *image_extensions)):
        return error_response(
            "ERR_INVALID_FILE_TYPE",
            "Định dạng file không hỗ trợ (.pdf, .jpg, .jpeg, .png, .webp)",
            status_code=400,
        )

    file_bytes = await file.read()
    if not file_bytes:
        return error_response("ERR_EMPTY_FILE", "File tải lên không có dữ liệu", status_code=400)

    # 2. Bóc tách văn bản thô (PDF dạng text, PDF dạng scan qua OCR, hoặc Ảnh chụp)
    raw_text = ""
    try:
        if filename.endswith(".pdf"):
            raw_text = parse_pdf_to_text(file_bytes)
            # Nếu PDF không có lớp văn bản (PDF scan), tự động render từng trang sang ảnh để chạy OCR
            if not raw_text.strip():
                try:
                    page_images = render_pdf_pages_to_png_bytes(file_bytes)
                    ocr_pages = [parse_image_to_text(img_bytes) for img_bytes in page_images]
                    raw_text = "\n".join(p for p in ocr_pages if p).strip()
                except RuntimeError:
                    # Giữ nguyên raw_text rỗng để trả về thông báo rõ ràng bên dưới nếu chưa cài OCR
                    pass
                except Exception as scan_err:
                    logger.warning("Không thể render PDF scan sang ảnh: %s", scan_err)
        elif filename.endswith(image_extensions):
            raw_text = parse_image_to_text(file_bytes)
    except RuntimeError as ocr_err:
        return error_response("ERR_OCR_UNAVAILABLE", str(ocr_err), status_code=503)
    except Exception as parse_err:
        return error_response(
            "ERR_PARSING_FAILED", f"Lỗi đọc file: {str(parse_err)}", status_code=400
        )

    if not raw_text.strip():
        return error_response(
            "ERR_NOT_AN_INVOICE",
            NOT_INVOICE_MESSAGE,
            status_code=400,
            data=_empty_invoice_payload(),
        )

    # 3. Trích xuất dữ liệu có cấu trúc bằng Gemini AI & Gợi ý tài khoản TT 133
    try:
        structured_data = extract_invoice_structured_data(
            raw_text,
            company_name=company_name,
            company_tax_id=company_tax_id,
        )
        has_core_invoice_data = any(
            [
                bool((structured_data.invoice_number or "").strip()),
                bool((structured_data.supplier_tax_id or "").strip()),
                bool((structured_data.supplier_name or "").strip()),
                float(structured_data.total_amount or 0.0) > 0.0,
            ]
        )
        if not has_core_invoice_data:
            return error_response(
                "ERR_NOT_AN_INVOICE",
                NOT_INVOICE_MESSAGE,
                status_code=400,
                data=_empty_invoice_payload(),
            )

        invoice_data = structured_data.model_dump()

        # 4. Kiểm tra tự động các cờ cảnh báo bất thường (flags)
        duplicate_flags = detect_duplicate(
            supplier_tax_id=structured_data.supplier_tax_id,
            invoice_number=structured_data.invoice_number,
            invoice_date=structured_data.invoice_date,
            company_id=company_id,
        )
        flags = set(invoice_data.get("flags") or [])
        flags.update(duplicate_flags)


        # Cảnh báo 1: Sai lệch số học (Tiền hàng + Thuế != Tổng tiền)
        expected_total = structured_data.subtotal + structured_data.vat_amount
        if (
            structured_data.total_amount > 0
            and abs(expected_total - structured_data.total_amount) > 1.0
        ):
            flags.add("WARNING_CALCULATION_MISMATCH")

        # Cảnh báo 2: Sai MST bên mua (đối chiếu với MST doanh nghiệp đang thao tác)
        expected_tax_id = (company_tax_id or settings.COMPANY_TAX_ID).strip()
        if (
            structured_data.buyer_tax_id
            and expected_tax_id
            and structured_data.buyer_tax_id.strip() != expected_tax_id
        ):
            flags.add("ERROR_WRONG_TAX_ID")

        invoice_data["flags"] = list(flags)

        # Trả về đúng API Contract cho Backend NestJS
        return success_response(
            data=invoice_data,
            message="Trích xuất và kiểm tra hóa đơn thành công",
        )
    except ValueError as ve:
        traceback.print_exc()
        return error_response("ERR_CONFIG_OR_VALIDATION", str(ve), status_code=400)
    except Exception as e:
        traceback.print_exc()
        return error_response(
            "ERR_AI_EXTRACTION_FAILED", f"Lỗi bóc tách AI: {str(e)}", status_code=500
        )