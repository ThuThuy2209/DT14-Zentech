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
        "company": {
            "name": "Công ty TNHH MTV Lan Creative Studio",
            "tax_code": "0319002002",
            "address": "142 Điện Biên Phủ, Quận 3, TP.HCM",
            "representative": "Nguyễn Thị Lan",
        },
        "period_name": "Quý 4/2026",
        "start_date": "2026-10-01",
        "end_date": "2026-12-31",
        "item22_previous_deduction": 1000000,
        "sales_invoices": [
            {
                "id": 1,
                "invoice_number": "HD-202612-0001",
                "customer_name": "Công ty ABC",
                "invoice_date": "2026-10-15",
                "invoice_status": "ISSUED",
                "subtotal": 50000000,
                "tax_amount": 5000000,
                "total_amount": 55000000,
            }
        ],
        "purchase_invoices": [
            {
                "id": 10,
                "invoice_number": "000001",
                "supplier_name": "NCC Hợp Lệ",
                "seller_tax_code": "9900000001",
                "buyer_tax_code": "0319002002",
                "invoice_date": "2026-10-20",
                "subtotal": 30000000,
                "tax_amount": 3000000,
                "total_amount": 33000000,
                "duplicate_status": "VALID",
                "buyer_tax_status": "MATCHED",
                "ocr_status": "COMPLETED",
                "payment_status": "UNPAID",
            },
            {
                "id": 11,
                "invoice_number": "000002",
                "supplier_name": "NCC Trùng Lặp",
                "seller_tax_code": "9900000002",
                "buyer_tax_code": "0319002002",
                "invoice_date": "2026-10-21",
                "subtotal": 10000000,
                "tax_amount": 1000000,
                "total_amount": 11000000,
                "duplicate_status": "DUPLICATE",
                "buyer_tax_status": "MATCHED",
                "ocr_status": "COMPLETED",
                "payment_status": "UNPAID",
            },
            {
                "id": 12,
                "invoice_number": "000003",
                "supplier_name": "NCC Sai MST",
                "seller_tax_code": "9900000003",
                "buyer_tax_code": "0319002099",
                "invoice_date": "2026-10-22",
                "subtotal": 5000000,
                "tax_amount": 500000,
                "total_amount": 5500000,
                "duplicate_status": "VALID",
                "buyer_tax_status": "MISMATCHED",
                "ocr_status": "COMPLETED",
                "payment_status": "UNPAID",
            },
        ],
    }
    response = client.post("/api/v1/ai/agent/tax-declaration-draft", json=payload)
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "DRAFT"
    assert data["action_type"] == "DRAFT_TAX_DECLARATION"
    assert data["periodName"] == "Quý 4/2026"
    assert data["indicators"]["item21_noTransactions"] is False
    assert data["indicators"]["item22_previousVatDeduction"] == 1000000
    assert data["indicators"]["item23_inputPreTaxAmount"] == 30000000
    assert data["indicators"]["item25_deductibleInputTax"] == 3000000
    assert data["indicators"]["item32_tenPercentRevenue"] == 50000000
    assert data["indicators"]["item33_tenPercentTax"] == 5000000
    assert data["indicators"]["item36_taxDifference"] == 2000000
    assert data["indicators"]["item40_taxPayable"] == 1000000
    assert data["indicators"]["item43_taxCarriedForward"] == 0
    assert data["input_invoices_summary"]["valid_invoices_count"] == 1
    assert data["input_invoices_summary"]["invalid_invoices_count"] == 2
    assert data["output_invoices_summary"]["total_invoices_count"] == 1
    assert "Lan Creative Studio" in data["executive_explanation"]
    assert "FR-107" in data["disclaimer"]
    assert len(data["warnings"]) >= 2


def test_heuristic_fallback_leaves_unmatched_fields_blank():
    from app.services.ai_agent import parse_invoice_heuristically

    res = parse_invoice_heuristically("Van ban hoa don khong theo mau chuan")
    assert res is not None
    assert res.invoice_number == ""
    assert res.invoice_date == ""
    assert res.supplier_name == ""
    assert res.supplier_tax_id == ""
    assert res.buyer_name == ""
    assert res.buyer_tax_id == ""
    assert res.subtotal == 0.0
    assert res.vat_amount == 0.0
    assert res.total_amount == 0.0


def test_extract_invoice_blank_image_returns_err_not_an_invoice(monkeypatch):
    from PIL import Image
    import io

    monkeypatch.setattr("app.api.v1.invoice.parse_image_to_text", lambda _b: "")
    buf = io.BytesIO()
    Image.new("RGB", (100, 100), color="white").save(buf, format="PNG")

    response = client.post(
        "/api/v1/ai/invoices/extract-ocr",
        files={"file": ("cat.png", buf.getvalue(), "image/png")},
    )
    assert response.status_code == 400
    body = response.json()
    assert body["success"] is False
    assert body["errorCode"] == "ERR_NOT_AN_INVOICE"
    assert body["message"] == "Tài liệu tải lên không phải hóa đơn GTGT"
    assert body["data"]["invoice_number"] == ""
    assert body["data"]["total_amount"] == 0.0
    assert "ERROR_NOT_INVOICE" in body["data"]["flags"]


def test_extract_invoice_non_invoice_text_returns_err_not_an_invoice(monkeypatch):
    from PIL import Image
    import io

    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    monkeypatch.setattr(
        "app.api.v1.invoice.parse_image_to_text",
        lambda _b: "Day la anh chup tin nhan chat thong thuong khong phai hoa don",
    )
    buf = io.BytesIO()
    Image.new("RGB", (100, 100), color="white").save(buf, format="PNG")

    response = client.post(
        "/api/v1/ai/invoices/extract-ocr",
        files={"file": ("chat.png", buf.getvalue(), "image/png")},
    )
    assert response.status_code == 400
    body = response.json()
    assert body["success"] is False
    assert body["errorCode"] == "ERR_NOT_AN_INVOICE"
    assert body["message"] == "Tài liệu tải lên không phải hóa đơn GTGT"
    assert body["data"]["supplier_tax_id"] == ""
    assert body["data"]["subtotal"] == 0.0


def test_draft_reminder_email_with_installments(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "customer_name": "ABC",
        "invoice_no": "HD-202612-0006",
        "overdue_days": 16,
        "amount": 1500000,
        "recipient_email": "abc@gmail.com",
        "company_name": "Công ty TNHH MTV Lan Creative Studio",
        "installments": [
            {
                "label": "Đợt 1",
                "description": "Tạm ứng ngay khi ký hợp đồng",
                "due_date": "2026-12-10",
                "amount": 1500000,
                "remaining_amount": 1500000,
                "overdue_days": 16,
            }
        ],
    }
    response = client.post("/api/v1/ai/agent/draft-reminder-email", json=payload)
    assert response.status_code == 200
    body = response.json()["data"]
    assert body["status"] == "DRAFT"
    assert "Đợt 1" in body["email_body"]
    assert "Tạm ứng ngay khi ký hợp đồng" in body["email_body"]
    assert "1.500.000 VND" in body["email_body"]


def test_agent_chat_fallback_no_overdue_does_not_leak_minh_or_dai_viet(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "message": "Công ty có khách hàng nào nợ quá hạn không?",
        "context_type": "DEBT",
        "business_context": {
            "company": {
                "name": "Công ty TNHH MTV Lan Creative Studio",
                "representative": "Nguyễn Thị Lan",
            },
            "overdue_invoices": [],
        },
    }
    response = client.post("/api/v1/ai/agent/chat", json=payload)
    assert response.status_code == 200
    reply = response.json()["data"]["reply"]
    assert "anh Minh" not in reply
    assert "Đại Việt" not in reply
    assert "16.500.000" not in reply
    assert "Lan Creative Studio" in reply


def test_draft_reminder_email_uses_consistent_standard_template(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", False)
    r1 = client.post(
        "/api/v1/ai/agent/draft-reminder-email",
        json={
            "customer_name": "ABC",
            "invoice_no": "HD-001",
            "overdue_days": 10,
            "amount": 1000000,
            "company_name": "Công ty A",
        },
    )
    r2 = client.post(
        "/api/v1/ai/agent/draft-reminder-email",
        json={
            "customer_name": "XYZ",
            "invoice_no": "HD-002",
            "overdue_days": 20,
            "amount": 2000000,
            "company_name": "Công ty B",
        },
    )
    assert r1.status_code == 200 and r2.status_code == 200
    b1 = r1.json()["data"]["email_body"]
    b2 = r2.json()["data"]["email_body"]
    assert "Hệ thống kế toán của chúng tôi ghi nhận thông tin công nợ cho Hóa đơn HD-001 như sau:" in b1
    assert "Hệ thống kế toán của chúng tôi ghi nhận thông tin công nợ cho Hóa đơn HD-002 như sau:" in b2
    assert b1.replace("ABC", "X").replace("HD-001", "H").replace("10 ngày", "D").replace("1.000.000", "M").replace("Công ty A", "C") == b2.replace("XYZ", "X").replace("HD-002", "H").replace("20 ngày", "D").replace("2.000.000", "M").replace("Công ty B", "C")
