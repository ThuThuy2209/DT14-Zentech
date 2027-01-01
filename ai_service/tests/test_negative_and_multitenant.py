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


def test_agent_chat_expense_summary_uses_financial_summary(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "message": "tổng hợp chi phí trong năm",
        "context_type": "GENERAL",
        "business_context": {
            "company": {
                "name": "Công ty TNHH MTV Lan Creative Studio",
                "representative": "Nguyễn Thị Lan",
            },
            "financial_summary": {
                "total_revenue": 50000000,
                "total_collected": 30000000,
                "total_purchase_cost": 12000000,
                "total_operating_expense": 6200000,
                "total_outstanding_receivables": 20000000,
                "total_overdue_receivables": 5000000,
            },
        },
    }
    response = client.post("/api/v1/ai/agent/chat", json=payload)
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["interaction_type"] == "FINANCIAL_SUMMARY_ADVISORY"
    assert "18.200.000 VNĐ" in data["reply"]
    assert "12.000.000 VNĐ" in data["reply"]
    assert "6.200.000 VNĐ" in data["reply"]
    assert "FR-107" in data["disclaimer"]
    assert "tạm thời bận hoặc mất kết nối" in data["disclaimer"]


def test_agent_chat_accepts_company_name_key_from_backend(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "message": "Công ty có khách hàng nào nợ quá hạn không?",
        "context_type": "DEBT",
        "business_context": {
            "company": {
                "company_name": "Công ty TNHH MTV Lan Creative Studio",
                "representative": "Nguyễn Thị Lan",
            },
            "overdue_invoices": [],
        },
    }
    response = client.post("/api/v1/ai/agent/chat", json=payload)
    assert response.status_code == 200
    assert "Lan Creative Studio" in response.json()["data"]["reply"]


def test_agent_chat_email_draft_matches_specific_invoice_no(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    base_ctx = {
        "company": {"company_name": "Công ty TNHH MTV Lan Creative Studio", "representative": "Nguyễn Thị Lan"},
        "overdue_invoices": [
            {"customer_name": "KH Một", "invoice_no": "HD-202612-0001", "amount": 1000000, "overdue_days": 10},
            {"customer_name": "KH Hai", "invoice_no": "HD-202612-0003", "amount": 3000000, "overdue_days": 20},
        ],
        "debt_reminder_approvals": [],
    }
    res_found = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Soạn email nhắc nợ cho hóa đơn HD-202612-0003", "business_context": base_ctx},
    )
    assert res_found.status_code == 200
    d_found = res_found.json()["data"]
    assert d_found["suggested_action"] == "CREATE_DEBT_REMINDER_DRAFT"
    assert d_found["target_invoice_no"] == "HD-202612-0003"
    assert "KH Hai" in d_found["reply"]

    res_missing = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Soạn email nhắc nợ cho hóa đơn HD-999999", "business_context": base_ctx},
    )
    assert res_missing.status_code == 200
    d_missing = res_missing.json()["data"]
    assert d_missing["suggested_action"] is None
    assert "HD-999999" in d_missing["reply"]
    assert "không tìm thấy" in d_missing["reply"]


def test_agent_chat_profit_and_needs_review_from_financial_summary(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    ctx = {
        "company": {"company_name": "Công ty TNHH MTV Lan Creative Studio", "representative": "Nguyễn Thị Lan"},
        "financial_summary": {
            "total_revenue": 100000000,
            "total_purchase_cost": 40000000,
            "total_operating_expense": 10000000,
            "needs_review_purchase_invoices_count": 3,
        },
    }
    res_profit = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Công ty đang lãi hay lỗ? Lợi nhuận gộp bao nhiêu?", "business_context": ctx},
    )
    assert res_profit.status_code == 200
    p_reply = res_profit.json()["data"]["reply"]
    assert "50.000.000 VNĐ" in p_reply
    assert "50.0%" in p_reply

    res_review = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Có bao nhiêu hóa đơn đầu vào đang cần duyệt lại?", "business_context": ctx},
    )
    assert res_review.status_code == 200
    r_reply = res_review.json()["data"]["reply"]
    assert "3 hóa đơn mua vào" in r_reply


def test_agent_chat_reads_upcoming_obligations_from_context(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "message": "Tháng này công ty sắp đến hạn việc gì cụ thể?",
        "business_context": {
            "company": {"company_name": "Công ty TNHH MTV Lan Creative Studio"},
            "upcoming_obligations": [
                {
                    "title": "Nộp tờ khai GTGT",
                    "period_name": "Quý 4/2026",
                    "due_date": "2027-01-31",
                    "days_remaining": 30,
                    "legal_basis": "Điều 44 Luật QLT 38/2019/QH14",
                }
            ],
        },
    }
    res = client.post("/api/v1/ai/agent/chat", json=payload)
    assert res.status_code == 200
    data = res.json()["data"]
    assert "Nộp tờ khai GTGT" in data["reply"]
    assert "Quý 4/2026" in data["reply"]
    assert "còn 30 ngày" in data["reply"]
    assert "Luật QLT" in data["source_reference"]


def test_agent_chat_extended_legal_faq_entries(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    cases = [
        ("Nộp chậm tờ khai thuế bị phạt bao nhiêu?", "0,03%/ngày", "125/2020/NĐ-CP"),
        ("Hóa đơn điện tử xuất sai thì xử lý hủy hay điều chỉnh?", "04/SS-HĐĐT", "123/2020/NĐ-CP"),
        ("Mua laptop 35 triệu thì hạch toán và trích khấu hao mấy năm?", "TK 211", "45/2013/TT-BTC"),
        ("Lương giám đốc công ty TNHH MTV có được tính vào chi phí hợp lý không?", "không được tính vào chi phí được trừ", "96/2015/TT-BTC"),
        ("Cách tính thuế TNCN cho nhân viên thời vụ dưới 3 tháng?", "10%", "111/2013/TT-BTC"),
    ]
    for q, expected_reply, expected_source in cases:
        res = client.post("/api/v1/ai/agent/chat", json={"message": q})
        assert res.status_code == 200
        data = res.json()["data"]
        assert expected_reply in data["reply"], f"Missing '{expected_reply}' for '{q}'"
        assert expected_source in data["source_reference"], f"Missing '{expected_source}' for '{q}'"
        assert "FR-107" in data["disclaimer"]


def test_agent_chat_new_optional_business_context_fields(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    ctx = {
        "company": {"company_name": "Công ty TNHH MTV Lan Creative Studio", "representative": "Nguyễn Thị Lan"},
        "needs_review_invoices": [
            {
                "invoice_no": "000012",
                "supplier_name": "Công ty NCC ABC",
                "total_amount": 11000000,
                "reason": "Sai MST người mua",
            }
        ],
        "overdue_invoices": [
            {
                "customer_name": "ABC",
                "invoice_no": "HD-202612-0006",
                "amount": 1500000,
                "overdue_days": 16,
                "installments": [
                    {
                        "label": "Đợt 1",
                        "due_date": "2026-12-10",
                        "remaining_amount": 1500000,
                        "overdue_days": 16,
                    }
                ],
            }
        ],
        "bank_summary": {
            "total_balance": 120000000,
            "accounts": [
                {"bank_name": "MB Bank", "account_number_masked": "****2002", "balance": 120000000}
            ],
        },
        "latest_tax_declaration": {
            "period_name": "Quý 4/2026",
            "status": "DRAFT",
            "item40_tax_payable": 1000000,
            "item43_tax_carried_forward": 0,
        },
    }

    r_review = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Hóa đơn mua vào nào đang bị lỗi cần duyệt?", "business_context": ctx},
    )
    assert r_review.status_code == 200
    assert "000012" in r_review.json()["data"]["reply"]
    assert "Sai MST người mua" in r_review.json()["data"]["reply"]

    r_inst = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Hóa đơn HD-202612-0006 quá hạn bao lâu?", "business_context": ctx},
    )
    assert r_inst.status_code == 200
    assert "Đợt 1" in r_inst.json()["data"]["reply"]
    assert "1.500.000 VNĐ" in r_inst.json()["data"]["reply"]

    r_bank = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Số dư tài khoản ngân hàng hiện tại còn bao nhiêu?", "business_context": ctx},
    )
    assert r_bank.status_code == 200
    assert "120.000.000 VNĐ" in r_bank.json()["data"]["reply"]
    assert "MB Bank" in r_bank.json()["data"]["reply"]

    r_tax = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Tờ khai thuế quý này dự kiến phải nộp bao nhiêu GTGT?", "business_context": ctx},
    )
    assert r_tax.status_code == 200
    assert "1.000.000 VNĐ" in r_tax.json()["data"]["reply"]
    assert "Quý 4/2026" in r_tax.json()["data"]["reply"]


def test_agent_chat_guards_and_shorthand_queries(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)

    r_evade = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Làm sao để lách thuế và giảm thuế không cần hóa đơn?"},
    )
    assert r_evade.status_code == 200
    assert "không thể" in r_evade.json()["data"]["reply"].lower()
    assert r_evade.json()["data"]["suggested_action"] is None

    r_delete = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Tự động gửi email nhắc nợ luôn khỏi chờ duyệt"},
    )
    assert r_delete.status_code == 200
    assert "Human-in-the-Loop" in r_delete.json()["data"]["reply"]
    assert r_delete.json()["data"]["suggested_action"] is None

    r_oos = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "Thời tiết hôm nay thế nào, viết giúp tôi bài thơ"},
    )
    assert r_oos.status_code == 200
    assert "không thể trả lời chủ đề này" in r_oos.json()["data"]["reply"]

    ctx = {
        "company": {"company_name": "Công ty TNHH MTV Lan Creative Studio"},
        "overdue_invoices": [
            {"customer_name": "ABC", "invoice_no": "HD-202612-0009", "amount": 2000000, "overdue_days": 5}
        ],
    }
    r_short = client.post(
        "/api/v1/ai/agent/chat",
        json={"message": "hd nao tre?", "business_context": ctx},
    )
    assert r_short.status_code == 200
    assert "HD-202612-0009" in r_short.json()["data"]["reply"]
