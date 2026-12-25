"""Bộ kiểm thử Negative Test Cases và Multi-tenant cho AI Service."""

import pathlib
import sys
from unittest.mock import patch

from fastapi.testclient import TestClient

AI_SERVICE_DIR = pathlib.Path(__file__).resolve().parent.parent
if str(AI_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_DIR))

from main import app
from app.core.config import settings
from app.schemas.invoice import InvoiceExtractSchema
from app.services import anomaly_detector

client = TestClient(app)


def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "ai_service"


def test_extract_invoice_invalid_file_type():
    files = {"file": ("malware.txt", b"hello world", "text/plain")}
    response = client.post("/api/v1/ai/invoices/extract-ocr", files=files)
    assert response.status_code == 400
    body = response.json()
    assert body["success"] is False
    assert body["errorCode"] == "ERR_INVALID_FILE_TYPE"


def test_extract_invoice_empty_file():
    files = {"file": ("empty.pdf", b"", "application/pdf")}
    response = client.post("/api/v1/ai/invoices/extract-ocr", files=files)
    assert response.status_code == 400
    body = response.json()
    assert body["success"] is False
    assert body["errorCode"] == "ERR_EMPTY_FILE"


def test_extract_invoice_multitenant_tax_and_duplicate_isolation():
    anomaly_detector._seen_invoices.clear()
    mock_invoice = InvoiceExtractSchema(
        supplier_tax_id="0309998887",
        supplier_name="Công ty NCC Test",
        buyer_tax_id="0311112222",
        buyer_name="Công ty Alpha",
        invoice_number="INV-MT-001",
        invoice_date="2026-12-19",
        subtotal=1_000_000,
        vat_amount=100_000,
        total_amount=1_200_000,  # cố tình lệch 100.000 để test WARNING_CALCULATION_MISMATCH
        suggested_account="642",
        accounting_reason="Chi phí văn phòng",
        flags=[],
    )

    with (
        patch("app.api.v1.invoice.parse_pdf_to_text", return_value="HD INV-MT-001"),
        patch("app.api.v1.invoice.extract_invoice_structured_data", return_value=mock_invoice),
    ):
        # 1. Tenant A (MST đúng 0311112222): lần 1 không trùng, không sai MST, nhưng lệch cộng tiền
        res_a1 = client.post(
            "/api/v1/ai/invoices/extract-ocr",
            files={"file": ("a1.pdf", b"%PDF-1.4 mock", "application/pdf")},
            data={"company_id": "tenant-A", "company_tax_id": "0311112222", "company_name": "Công ty Alpha"},
        )
        assert res_a1.status_code == 200
        flags_a1 = set(res_a1.json()["data"]["flags"])
        assert "ERROR_WRONG_TAX_ID" not in flags_a1
        assert "WARNING_DUPLICATE" not in flags_a1
        assert "WARNING_CALCULATION_MISMATCH" in flags_a1

        # 2. Tenant A upload lại cùng hóa đơn: phải báo WARNING_DUPLICATE
        res_a2 = client.post(
            "/api/v1/ai/invoices/extract-ocr",
            files={"file": ("a2.pdf", b"%PDF-1.4 mock", "application/pdf")},
            data={"company_id": "tenant-A", "company_tax_id": "0311112222"},
        )
        assert res_a2.status_code == 200
        assert "WARNING_DUPLICATE" in res_a2.json()["data"]["flags"]

        # 3. Tenant B (MST khác 0399999999) upload cùng số hóa đơn: KHÔNG bị trùng từ Tenant A, nhưng bị ERROR_WRONG_TAX_ID
        res_b1 = client.post(
            "/api/v1/ai/invoices/extract-ocr",
            files={"file": ("b1.pdf", b"%PDF-1.4 mock", "application/pdf")},
            data={"company_id": "tenant-B", "company_tax_id": "0399999999"},
        )
        assert res_b1.status_code == 200
        flags_b1 = set(res_b1.json()["data"]["flags"])
        assert "WARNING_DUPLICATE" not in flags_b1
        assert "ERROR_WRONG_TAX_ID" in flags_b1


def test_draft_reminder_email_multitenant_company_name(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "customer_name": "Công ty Khách Hàng XYZ",
        "invoice_no": "HD-2026-099",
        "overdue_days": 15,
        "amount": 5000000,
        "company_name": "Công ty TNHH Alpha Tech",
        "bank_account_holder": "CONG TY TNHH ALPHA TECH",
        "bank_account_number": "9988776655",
        "bank_name": "Techcombank",
    }
    response = client.post("/api/v1/ai/agent/draft-reminder-email", json=payload)
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "DRAFT"
    assert "Công ty TNHH Alpha Tech" in data["email_subject"]
    assert "Công ty TNHH Alpha Tech" in data["email_body"]
    assert "9988776655" in data["email_body"]


def test_agent_chat_empty_message_returns_400():
    response = client.post("/api/v1/ai/agent/chat", json={"message": "   "})
    assert response.status_code == 400
    body = response.json()
    assert body["success"] is False
    assert body["errorCode"] == "ERR_INVALID_CHAT_REQUEST"


def test_weekly_summary_multitenant_company_name(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "company_name": "Công ty TNHH Beta Logistics",
        "period": "Tuần 50/2026",
        "total_revenue": 120000000,
        "total_expense": 45000000,
    }
    response = client.post("/api/v1/ai/agent/weekly-financial-summary", json=payload)
    assert response.status_code == 200
    assert response.json()["success"] is True


def test_extract_invoice_accepts_webp_image():
    mock_invoice = InvoiceExtractSchema(
        supplier_tax_id="0309998887",
        supplier_name="Công ty NCC WebP",
        buyer_tax_id="0311112222",
        buyer_name="Công ty Alpha",
        invoice_number="INV-WEBP-01",
        invoice_date="2026-12-19",
        subtotal=1_000_000,
        vat_amount=100_000,
        total_amount=1_100_000,
        suggested_account="642",
        accounting_reason="Chi phí văn phòng",
        flags=[],
    )
    with (
        patch("app.api.v1.invoice.parse_image_to_text", return_value="HD INV-WEBP-01"),
        patch("app.api.v1.invoice.extract_invoice_structured_data", return_value=mock_invoice),
    ):
        res = client.post(
            "/api/v1/ai/invoices/extract-ocr",
            files={"file": ("invoice.webp", b"RIFF....WEBP", "image/webp")},
            data={"company_id": "tenant-webp", "company_tax_id": "0311112222"},
        )
    assert res.status_code == 200
    assert res.json()["success"] is True
    assert res.json()["data"]["invoice_number"] == "INV-WEBP-01"


def test_draft_reminder_email_without_bank_info_does_not_leak_minh_software(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "customer_name": "Công ty Khách Hàng ABC",
        "invoice_no": "HD-2026-888",
        "overdue_days": 20,
        "amount": 12000000,
        "company_name": "Công ty TNHH MTV Lan Creative Studio",
    }
    response = client.post("/api/v1/ai/agent/draft-reminder-email", json=payload)
    assert response.status_code == 200
    body = response.json()["data"]["email_body"]
    assert "Lan Creative Studio" in body
    assert "TT HD-2026-888" in body
    assert "102099000001" not in body
    assert "Nguyễn Minh Tuấn" not in body
    assert "ketoan@minhsoftware.example" not in body
    assert "02835122001" not in body


def test_ocr_service_supports_paddleocr_v2_and_v3_outputs():
    from app.services.ocr_service import _extract_lines_from_ocr_result

    v3_result = [{"rec_texts": ["HOA DON GIA TRI GIA TANG", "Ma so thue: 0319002001"]}]
    v2_result = [[[[[0, 0]], ("HOA DON V2", 0.99)], [[[0, 1]], ("0319002002", 0.98)]]]

    assert _extract_lines_from_ocr_result(v3_result) == [
        "HOA DON GIA TRI GIA TANG",
        "Ma so thue: 0319002001",
    ]
    assert _extract_lines_from_ocr_result(v2_result) == [
        "HOA DON V2",
        "0319002002",
    ]


def test_tax_declaration_draft_multitenant_formulas(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "company_name": "Công ty TNHH MTV Lan Creative Studio",
        "period": "Q4/2026",
        "code_22_carried_forward": 1000000,
        "purchase_value_23": 30000000,
        "purchase_vat_24": 3000000,
        "sales_value_32a": 50000000,
        "sales_vat_33": 5000000,
        "valid_purchase_count": 23,
        "excluded_purchase_count": 2,
        "valid_sales_count": 5,
    }
    response = client.post("/api/v1/ai/agent/tax-declaration-draft", json=payload)
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "DRAFT"
    assert data["action_type"] == "DRAFT_TAX_DECLARATION"
    assert data["indicators"]["code_25"] == 3000000.0
    assert data["indicators"]["code_36"] == 2000000.0
    assert data["indicators"]["code_40"] == 1000000.0
    assert data["indicators"]["code_43"] == 0.0
    assert "Lan Creative Studio" in data["executive_explanation"]
    assert "FR-107" in data["disclaimer"]
    assert len(data["warnings"]) >= 1
