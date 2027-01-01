"""Unit Tests bảo mật, ngoại lệ và kiểm soát bất thường AI Service (Tầng 1 & Tầng 4).

Các case cơ bản (health check, invalid extension, empty file, multi-tenant OCR endpoint)
đã được phủ tại `test_negative_and_multitenant.py`. File này tập trung bổ sung các kịch bản:
- PDF hỏng cấu trúc (ERR_PARSING_FAILED)
- Hàm đơn vị `detect_duplicate` (RULE06 + chuẩn hóa khoảng trắng + cô lập theo company_id)
- Kịch bản Demo 2 (Công ty ABC quá hạn 30 ngày -> luôn ở trạng thái DRAFT kèm giải trình)
- Chống bịa số liệu & bắt buộc cảnh báo FR-107 trên Chatbot
- Negative / boundary test cho endpoint lập bản nháp tờ khai thuế GTGT
"""

import pathlib
import sys
from fastapi.testclient import TestClient

AI_SERVICE_DIR = pathlib.Path(__file__).resolve().parent.parent
if str(AI_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_DIR))

from main import app
from app.core.config import settings
from app.services.anomaly_detector import _seen_invoices, detect_duplicate

client = TestClient(app)


def test_reject_corrupted_pdf():
    response = client.post(
        "/api/v1/ai/invoices/extract-ocr",
        files={"file": ("broken.pdf", b"%PDF-1.4 corrupted binary", "application/pdf")},
    )
    assert response.status_code == 400
    body = response.json()
    assert body["success"] is False
    assert body["errorCode"] == "ERR_PARSING_FAILED"


def test_anomaly_detector_duplicate_rule_and_tenant_isolation():
    _seen_invoices.clear()
    # Lần 1 của tenant-1: hợp lệ (không trùng)
    assert detect_duplicate("0101234567", "HD-001", "2026-10-15", company_id="tenant-1") == []
    # Khác số hóa đơn cùng MST & ngày -> KHÔNG báo trùng sai (RULE06)
    assert detect_duplicate("0101234567", "HD-002", "2026-10-15", company_id="tenant-1") == []
    # Trùng đủ bộ 3 trong cùng tenant-1 (kể cả dư khoảng trắng) -> báo WARNING_DUPLICATE
    assert detect_duplicate(" 0101234567 ", " HD-001 ", "2026-10-15", company_id="tenant-1") == [
        "WARNING_DUPLICATE"
    ]
    # Cùng bộ 3 nhưng thuộc tenant-2 -> KHÔNG bị báo trùng chéo từ tenant-1
    assert detect_duplicate("0101234567", "HD-001", "2026-10-15", company_id="tenant-2") == []


def test_demo2_abc_reminder_email_always_draft(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "customer_name": "Công ty ABC",
        "invoice_no": "HD-202611-0001",
        "overdue_days": 30,
        "amount": 18000000,
        "recipient_email": "ketoan@abc.vn",
        "due_date": "2026-11-15",
        "company_name": "Công ty TNHH Một thành viên Minh Software",
    }
    response = client.post("/api/v1/ai/agent/draft-reminder-email", json=payload)
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "DRAFT"
    assert "Công ty ABC" in data["email_body"]
    assert "30" in data["email_body"]
    assert len(data["audit_explanation"]) > 0


def test_agent_chat_hallucination_guard_and_disclaimer(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)
    payload = {
        "message": "Cho tôi biết chính xác doanh thu tháng 2 năm 2099 của Công ty Vũ Trụ XYZ?",
        "context_type": "LEGAL",
        "history": [],
    }
    response = client.post("/api/v1/ai/agent/chat", json=payload)
    assert response.status_code == 200
    data = response.json()["data"]
    assert "FR-107" in data["disclaimer"] or "tham khảo" in data["disclaimer"].lower()
    assert len(data["source_reference"]) > 0


def test_tax_declaration_draft_zero_transactions_preserves_item22_and_validates_schema(monkeypatch):
    monkeypatch.setattr(settings, "USE_MOCK_AI", True)

    # 1. Sai kiểu dữ liệu (item22 không phải số, sales_invoices không phải danh sách) -> 422
    bad_res = client.post(
        "/api/v1/ai/agent/tax-declaration-draft",
        json={"item22_previous_deduction": "khong-phai-so", "sales_invoices": "invalid"},
    )
    assert bad_res.status_code == 422

    # 2. Kỳ không phát sinh hóa đơn nhưng có chỉ tiêu [22] chuyển sang -> giữ DRAFT & [43] = [22]
    payload = {
        "company": {
            "name": "Công ty TNHH MTV Đạt Tech Solutions",
            "tax_code": "0319002005",
            "address": "19 Tân Thuận, Quận 7, TP.HCM",
            "representative": "Lê Tấn Đạt",
        },
        "period_name": "Quý 2/2026",
        "start_date": "2026-04-01",
        "end_date": "2026-06-30",
        "item22_previous_deduction": 2500000,
        "sales_invoices": [],
        "purchase_invoices": [],
    }
    ok_res = client.post("/api/v1/ai/agent/tax-declaration-draft", json=payload)
    assert ok_res.status_code == 200
    data = ok_res.json()["data"]
    assert data["status"] == "DRAFT"
    assert data["indicators"]["item21_noTransactions"] is True
    assert data["indicators"]["item22_previousVatDeduction"] == 2500000
    assert data["indicators"]["item40_taxPayable"] == 0
    assert data["indicators"]["item43_taxCarriedForward"] == 2500000
