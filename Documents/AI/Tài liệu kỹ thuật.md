# DT14 – OPC SMARTOFFICE: TÀI LIỆU KỸ THUẬT VÀ QUY CHUẨN PHÂN HỆ AI SERVICE

> **Phụ trách:** Vy (SV05 - AI Engineer)
>
> **Đối tượng chia sẻ:** Thủy (BA/Lead), Quỳnh (Backend Biz), Tiến (Backend Ledger), Đạt (Frontend/Mobile), Trà (QA/DevOps)

## 📌 1. TỔNG QUAN PHÂN HỆ AI SERVICE

Phân hệ **AI Service** đóng vai trò là "bộ não" xử lý tác vụ thông minh trong hệ thống quản trị **DT14 (One-Person Company OS)**. Phân hệ vận hành theo mô hình Microservice độc lập, tuân thủ nghiêm ngặt nguyên tắc **Human-in-the-Loop (/Zero Unauthorized Execution)**: AI chỉ đóng vai trò trợ lý bóc tách, cảnh báo bất thường và tạo bản nháp (Draft); mọi quyết định tài chính/pháp lý đều do người dùng duyệt trực tiếp.

## 🏗️ 2. THÔNG SỐ HẠ TẦNG & TECH STACK CHỐT HẠ

| Thành phần | Công nghệ / Thư viện chốt | Ghi chú & Mục đích | 
| ----- | ----- | ----- | 
| **Language & Engine** | Python 3.11 + FastAPI + Uvicorn | Chạy tại Port `5000` (`http://localhost:5000`) | 
| **PDF Extraction** | `pdfplumber` | Bóc tách 100% text layer từ PDF điện tử gốc (< 0.1s/trang) | 
| **Image OCR** | `paddleocr` | Đọc chữ từ ảnh chụp/scan hóa đơn giấy, chạy local 100% | 
| **LLM Engine** | Google Gemini API (`gemini-3.5-flash-lite` / `gemini-3.5-flash`) | Phân tích ngữ cảnh, trích xuất JSON Mode (Structured Output) | 
| **LLM Framework** | `google-genai` & `langchain` | Quản lý Pipeline Prompt và AI Agent Tools | 
| **Data Validation** | `pydantic` | Ép kiểu dữ liệu trả về theo đúng JSON Schema đã thống nhất | 
| **Metrics & Testing** | `scikit-learn` & `pandas` | Chạy script tự động đo đạc chỉ số F1-Score $\ge 0.90$ | 

## 🔌 3. QUY CHUẨN INTEGRATION & DỮ LIỆU CHUYỂN GIAO (API CONTRACT)

Tất cả API trả về từ AI Service cho Backend NestJS đều bọc trong cấu trúc JSON thống nhất theo **Mục 4 của README.md hệ thống**.

### 3.1. Output Endpoint: Bóc tách & Phân loại Hóa đơn Mua vào

* **Endpoint:** `POST /api/v1/ai/invoices/extract-ocr`

* **Content-Type:** `multipart/form-data`
  * `file` *(bắt buộc)*: Tệp hóa đơn (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`).
  * `company_id` *(tùy chọn, multi-tenant)*: ID doanh nghiệp đang thao tác để tách bộ kiểm tra trùng lặp.
  * `company_tax_id` *(tùy chọn, multi-tenant)*: Mã số thuế doanh nghiệp người mua để đối chiếu.
  * `company_name` *(tùy chọn, multi-tenant)*: Tên doanh nghiệp người mua để đối chiếu ngữ cảnh.

```
{
  "success": true,
  "message": "Trích xuất và kiểm tra hóa đơn thành công",
  "data": {
    "supplier_tax_id": "0101234567",
    "supplier_name": "Công ty TNHH Thiết bị Văn phòng MISA",
    "buyer_tax_id": "0318888888",
    "buyer_name": "Công ty TNHH Một thành viên Minh Software",
    "invoice_number": "0001234",
    "invoice_date": "2026-11-06",
    "subtotal": 10000000.0,
    "vat_amount": 1000000.0,
    "total_amount": 11000000.0,
    "items": [
      {
        "name": "Mực in HP LaserJet P1102",
        "quantity": 2.0,
        "unit_price": 500000.0,
        "total_price": 1000000.0
      }
    ],
    "suggested_account": "642",
    "accounting_reason": "Mực in văn phòng được gợi ý phân loại vào Chi phí quản lý doanh nghiệp (TK 642) theo Thông tư 133/2016/TT-BTC.",
    "flags": [
      "WARNING_DUPLICATE",
      "ERROR_WRONG_TAX_ID",
      "WARNING_CALCULATION_MISMATCH"
    ]
  }
}

```

#### Giải thích danh sách Cảnh báo (`flags`):

* `WARNING_DUPLICATE`: Trùng kết hợp `(company_id, supplier_tax_id, invoice_number, invoice_date)` — tách biệt theo từng doanh nghiệp (multi-tenant).

* `ERROR_WRONG_TAX_ID`: `buyer_tax_id` trên hóa đơn không khớp với `company_tax_id` của doanh nghiệp đang thao tác (mặc định fallback về cấu hình hệ thống nếu không truyền).

* `WARNING_CALCULATION_MISMATCH`: Tiền hàng + Tiền thuế $\neq$ Tổng tiền thanh toán.

### 3.2. Output Endpoint: AI Agent Soạn bản nháp Email Nhắc nợ Quá hạn

* **Endpoint:** `POST /api/v1/ai/agent/draft-reminder-email`

* **Input Body (JSON từ Backend truyền sang):** gồm `customer_name`, `invoice_no`, `overdue_days`, `amount`, `recipient_email` và các trường mở rộng theo từng doanh nghiệp (multi-tenant): `company_name`, `due_date`, `issue_date`, `status_text`, `bank_account_holder`, `bank_account_number`, `bank_name`, `company_phone`, `company_email`, `representative`.

```json
{
  "success": true,
  "message": "Tạo bản nháp email nhắc nợ thành công",
  "data": {
    "action_type": "DRAFT_EMAIL_REMINDER",
    "status": "DRAFT",
    "recipient_email": "accounting@customer.com",
    "email_subject": "[Nhắc thanh toán] Hóa đơn HD-00123 - Công ty TNHH MTV Lan Creative Studio",
    "email_body": "Kính gửi: Quý khách hàng...",
    "audit_explanation": "AI Agent tự động đề xuất tạo bản nháp email nhắc nợ cho khách hàng..."
  }
}
```

### 3.3. Output Endpoint: Trợ lý Hỏi đáp AI & Tra cứu Pháp lý (`FR-102` → `FR-107`)

* **Endpoint:** `POST /api/v1/ai/agent/chat`

* **Input Body (JSON):** `message`, `history` *(tùy chọn)*, `context_type` (`GENERAL`, `LEGAL_TAX`, `ACCOUNTING`, `DEBT`, `INVOICE`), và `business_context` *(số liệu nội bộ riêng của từng doanh nghiệp do Backend lọc theo `companyId` truyền sang, gồm `company`, `financial_summary`, `overdue_invoices`, `upcoming_obligations`, `debt_reminder_approvals`)*.

* **Output (`data`):** `reply`, `source_reference` (căn cứ pháp lý theo FR-106), `disclaimer` (cảnh báo tham khảo theo FR-107), `interaction_type`, `suggested_action` (`"CREATE_DEBT_REMINDER_DRAFT"` hoặc `null`), `target_invoice_no`.

### 3.4. Output Endpoint: Tóm tắt Tình hình Tài chính Tuần (`BR-AI-07`)

* **Endpoint:** `POST /api/v1/ai/agent/weekly-financial-summary`

* **Input Body (JSON):** `company_name` *(tùy chọn, multi-tenant)*, `period`, `total_revenue`, `total_expense`, `net_cashflow`, `overdue_receivables`, `upcoming_obligations`.

* **Output (`data`):** `period`, `executive_summary`, `key_metrics` (`WeeklyKeyMetrics`: `total_revenue`, `total_expense`, `net_cashflow`, `profit_margin`, `overdue_count`, `overdue_total_amount`), `risks_and_alerts`, `action_recommendations`, `disclaimer` (`FR-107`), `audit_explanation` (`BR-AI-07` / `BR-AI-10`).

### 3.5. Output Endpoint: AI Agent Lập bản nháp & Giải trình Tờ khai Thuế GTGT 01/GTGT (`BR-AI-08`, `FR-137` → `FR-141`)

* **Endpoint:** `POST /api/v1/ai/agent/tax-declaration-draft`

* **Input Body (JSON từ Backend truyền sang):** `company` (`{ name, taxCode, address, representative }`), `period_name`, `start_date`, `end_date`, `item22_previous_deduction`, `sales_invoices[]`, `purchase_invoices[]`.

* **Xử lý:** Python Tool (`_compute_tax_declaration_01gtgt`) phân loại hóa đơn mua vào hợp lệ / bị loại trừ (`DUPLICATE`, `MISMATCHED`, `REJECTED`, `ocrStatus != COMPLETED`), tính chính xác toàn bộ 28 chỉ tiêu `[21]` → `[43]` Mẫu `01/GTGT` (Thông tư 80/2021/TT-BTC) gồm cả phân bổ tỷ lệ khấu trừ `[25]`; sau đó Gemini (hoặc fallback) viết giải trình bản nháp & cảnh báo từng hóa đơn lỗi, giữ trạng thái `DRAFT`.

```json
{
  "success": true,
  "message": "Tạo bản nháp giải trình tờ khai thuế GTGT thành công",
  "data": {
    "action_type": "DRAFT_TAX_DECLARATION",
    "status": "DRAFT",
    "periodName": "Quý 4/2026",
    "startDate": "2026-10-01",
    "endDate": "2026-12-31",
    "company": {
      "name": "Công ty TNHH MTV Lan Creative Studio",
      "tax_code": "0319002002",
      "address": "142 Điện Biên Phủ, Quận 3, TP.HCM",
      "representative": "Nguyễn Thị Lan"
    },
    "indicators": {
      "item21_noTransactions": false,
      "item22_previousVatDeduction": 1000000,
      "item23_inputPreTaxAmount": 30000000,
      "item25_deductibleInputTax": 3000000,
      "item32_tenPercentRevenue": 50000000,
      "item33_tenPercentTax": 5000000,
      "item36_taxDifference": 2000000,
      "item40_taxPayable": 1000000,
      "item43_taxCarriedForward": 0
    },
    "input_invoices_summary": { "total_invoices_count": 3, "valid_invoices_count": 1, "invalid_invoices_count": 2, "valid_invoices": [], "invalid_invoices": [] },
    "output_invoices_summary": { "total_invoices_count": 1, "total_amount": 55000000, "sales_invoices": [] },
    "executive_explanation": "Bản nháp Tờ khai 01/GTGT Quý 4/2026...",
    "warnings": ["Hóa đơn 000002 (...) bị loại trừ: Hóa đơn trùng lặp..."],
    "disclaimer": "Lưu ý (FR-107): Bản nháp tờ khai 01/GTGT và lời giải trình do AI hỗ trợ tổng hợp ở trạng thái DRAFT, cần chủ doanh nghiệp kiểm tra và phê duyệt trước khi nộp.",
    "audit_explanation": "AI Agent Tool tính Mẫu 01/GTGT (BR-48)..."
  }
}
```

## 🔄 4. LUỒNG PHỐI HỢP NHAU VẬN HÀNH (END-TO-END FLOW)

```
[1. User Upload File trên Mobile/Web] (Đạt - SV04)
                │
                ▼
[2. NestJS Backend tiếp nhận & gửi sang Port 5000] (Quỳnh/Tiến - SV02/03)
                │
                ▼
[3. AI Service OCR + LLM + Anomaly Engine Processing] (Vy - SV05)
                │ (Trả về JSON dữ liệu + Flags cảnh báo)
                ▼
[4. NestJS lưu Database ở trạng thái DRAFT + Ghi Audit Log] (Trà - SV06)
                │
                ▼
[5. Display UI Màn hình Duyệt đề xuất AI] (Đạt - SV04)
                │ (Chủ doanh nghiệp kiểm tra & click "Phê duyệt")
                ▼
[6. NestJS chính thức chuyển trạng thái APPROVED & Ghi sổ Kế toán] (Tiến - SV03)

```

## 📂 5. CẤU TRÚC REPOSITORY & GIT BRANCHING MODEL

Mã nguồn AI Service nằm hoàn toàn tại thư mục `ai_service/` của repository tổng:

```
ai_service/
├── .env.example                  # File cấu hình biến môi trường mẫu
├── .gitignore                    # Chặn push .env, __pycache__, file hóa đơn test
├── Dockerfile                    # File đóng gói container (Port 5000)
├── requirements.txt              # Khai báo thư viện (fastapi, pydantic, pdfplumber, paddleocr...)
├── main.py                       # FastAPI entrypoint (logging chuẩn + /health + API v1)
├── docs/                         # Báo cáo phân loại rủi ro AI theo EU AI Act
├── eval/                         # evaluate.py, demo_scenario.py, benchmark_1500.py, ground_truth.json
├── tests/                        # Unit tests, negative tests và multi-tenant tests (pytest)
└── app/
    ├── api/v1/                   # invoice.py (/invoices/extract-ocr), agent.py (/agent/*)
    ├── core/                     # config.py & response.py (API Contract)
    ├── schemas/                  # invoice.py, agent.py (Pydantic Models)
    └── services/                 # ocr_service.py, pdf_parser.py, anomaly_detector.py, ai_agent.py
```

* **Quy ước Nhánh Git:** Phát triển trên nhánh `feature/ai-ocr-service` (hoặc `feat/ai-ocr`, `feat/ai-agent`).

* **Quy ước Commit:** Theo chuẩn Conventional Commit (`feat: ...`, `fix: ...`, `docs: ...`).

## 📊 6. YÊU CẦU NGHIỆM THU & PHÂN CÔNG CHUẨN BỊ DỮ LIỆU

1. **Bộ Dữ liệu Thử nghiệm:** 20 doanh nghiệp giả lập, dữ liệu 12 tháng với **1.500 chứng từ mua vào** (PDF và Ảnh scan). *(Vy chịu trách nhiệm tập file + file `ground_truth.json`)*.

2. **KPI Độ chính xác AI:** Đạt chỉ số **F1-Score** $\ge 0.90$ trên các trường trọng yếu (MST, Ngày, Số hóa đơn, Tiền). *(Vy đo và xuất báo cáo qua script `evaluate.py`)*.

3. **Kịch bản Demo Bắt buộc (Tình huống 1 & 2):**

   * **25 Hóa đơn Mua vào:** AI tự động gắn cờ phát hiện đúng **1 hóa đơn trùng** (`WARNING_DUPLICATE`), **1 hóa đơn sai MST người mua** (`ERROR_WRONG_TAX_ID`), và phân loại chi phí cho **23 hóa đơn hợp lệ**.

   * **Công nợ Quá hạn 30 ngày:** AI Agent soạn bản nháp email nhắc nợ, giữ trạng thái `DRAFT` chờ bấm duyệt.

4. **Báo cáo AI Governance:** Viết **Báo cáo Phân loại Rủi ro AI** theo Khung chuẩn Luật Trí tuệ Nhân tạo (EU AI Act Framework). *(Vy phối hợp cùng Trà - QA/DevOps/Security)*.