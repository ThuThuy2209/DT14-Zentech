# KẾ HOẠCH KIỂM THỬ TỔNG THỂ (MASTER TEST PLAN)
## DỰ ÁN HỌC KỲ DOANH NGHIỆP ZENTECH – ĐỀ TÀI DT14: OPC SMARTOFFICE
*(Nền tảng quản trị doanh nghiệp một người có trợ lý AI)*

---

### THÔNG TIN TÀI LIỆU

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Tên dự án** | DT14 – OPC SmartOffice (Nền tảng quản trị doanh nghiệp một người có trợ lý AI) |
| **Đơn vị thực hiện** | Nhóm DT14 – Học kỳ Doanh nghiệp Công ty Zentech (ĐH Giao thông Vận tải TP.HCM – UTH) |
| **Khách hàng giả định** | Công ty TNHH Một thành viên Minh Software (Chủ doanh nghiệp: Anh Minh) |
| **Người lập tài liệu** | **SV06 – Trà** *(Vai trò: QA / DevOps / Security – Kiểm thử, bảo vệ dữ liệu tài chính, nhật ký thao tác, CI/CD)* |
| **Phối hợp thực hiện** | SV01 – Thủy (BA/Lead), SV02 – Quỳnh (BE Business), SV03 – Tiến (BE Ledger), SV04 – Đạt (FE/Mobile), SV05 – Vy (AI Engineer) |
| **Phiên bản** | v2.0 (Chuẩn hóa theo Đề bài Zentech, BRD, SRS, Use Case, Tài liệu AI và mã nguồn thực tế) |
| **Tài liệu căn cứ** | 1. Đề bài Dự án HKDN Công ty Zentech – Mục DT14, IV, V, VII<br>2. `Documents/BRD.docx` (OBJ-01..10, BR-*, RULE-*, NFR-*, DATA-01..10, AC-*, RSK-01..14)<br>3. `Documents/Tài liệu đặc tả(SRS).docx` (FR-01..126, BR-01..41, NFR-01..14)<br>4. `Documents/USE CASE DESCRIPTION – ĐẶC TẢ CHI TIẾT USE CASE(2).docx` (UC 9.1 → 9.20)<br>5. `Documents/AI/Tài liệu kỹ thuật.md` & `CONTRIBUTING.md` |
| **Chuẩn kỹ thuật tham chiếu** | IEEE 829 (Test Plan), OWASP ASVS (Security), OpenAPI 3.0 (Swagger), Luật Trí tuệ nhân tạo / EU AI Act (AI Governance) |

---

## 1. MỤC TIÊU KIỂM THỬ

Kế hoạch kiểm thử này xác định phạm vi, chiến lược, môi trường, dữ liệu, quy trình và tiêu chí nghiệm thu nhằm đảm bảo hệ thống **OPC SmartOffice** đáp ứng toàn diện yêu cầu của Công ty Zentech, BRD và SRS:

1. **Đáp ứng đầy đủ nghiệp vụ & mục tiêu đo được (Đề bài DT14 & `OBJ-01..10`):**
   - Số hóa trọn vẹn quy trình vận hành của doanh nghiệp một người (mua vào, bán ra, thu chi, đối chiếu sao kê, nghĩa vụ pháp lý, báo cáo & bản nháp tờ khai).
   - Chứng minh mục tiêu giảm thời gian xử lý giấy tờ từ **3–4 ngày/tháng** xuống **dưới nửa ngày/tháng**, không trễ hạn nghĩa vụ; chủ doanh nghiệp rà soát & duyệt lô 25 hóa đơn trong **≤ 15 phút**.
2. **Đảm bảo nguyên tắc Human-in-the-Loop – Zero Unauthorized Execution (`AC-CTL-01..06`, `NFR-SEC-07`):**
   - **100%** hành động có hậu quả tài chính/pháp lý (ghi nhận hóa đơn, đối chiếu sao kê cập nhật công nợ, gửi email nhắc nợ, xác nhận bản nháp tờ khai) phải có phê duyệt hợp lệ của chủ doanh nghiệp và **bị chặn cứng tại Backend** nếu chưa duyệt hoặc bị từ chối.
3. **Đảm bảo chất lượng AI & Quản trị rủi ro AI (`AC-AI-01..07`, `NFR-AI-01..07`):**
   - Đánh giá độc lập chỉ số **F1-Score ≥ 0,90** trên các trường trọng yếu của hóa đơn trên bộ dữ liệu có nhãn chuẩn (Ground Truth) quy mô **20+ doanh nghiệp giả lập – 12 tháng – 1.500 chứng từ mua vào**.
   - Hoàn thiện **Báo cáo phân loại rủi ro tính năng AI** theo Luật Trí tuệ nhân tạo / EU AI Act.
4. **Bảo vệ dữ liệu tài chính & Truy vết 100% (`NFR-SEC-01..10`, `FR-124..126`, `NFR-13`):**
   - Kiểm chứng xác thực JWT, băm mật khẩu (`bcrypt`), chống brute-force đăng nhập, bảo vệ chứng từ tài chính (không mở public `/uploads/`), lọc bỏ bí mật khỏi log, cơ chế Backup/Restore PostgreSQL và ghi nhận đầy đủ nhật ký thao tác (`ACTIVITY_LOGS`).
5. **Đáp ứng Tiêu chuẩn kỹ thuật chung & Rubric đánh giá HKDN Zentech (Mục IV–V):**
   - CI/CD tự động xanh trên GitHub Actions, Docker chạy ổn định, có minh chứng cá nhân rõ ràng qua PR, GitHub Issues, kết quả kiểm thử tự động và báo cáo nghiệm thu.

---

## 2. PHẠM VI KIỂM THỬ

### 2.1. Trong phạm vi kiểm thử (In-Scope)

| STT | Phân hệ / Nhóm nghiệp vụ | Yêu cầu SRS (`FR`) | Use Case (`UC`) | Tiêu chí BRD (`AC`) | Mức ưu tiên |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 1 | Tài khoản, Xác thực & Thông tin doanh nghiệp | `FR-01` → `FR-05` | `UC 9.1`, `UC 9.2` | `NFR-SEC-01..03`, `AC-CTL-02` | **Must Have** |
| 2 | Khách hàng & Danh mục dịch vụ | `FR-06` → `FR-11` | `UC 9.3` | `AC-SAL-01` | **Must Have** |
| 3 | Quản lý Email & Kho tài liệu / Chứng từ | `FR-12` → `FR-19` | `UC 9.9` | `AC-PUR-01`, `NFR-SEC-05`, `NFR-SEC-10` | **Must Have** |
| 4 | Hóa đơn đầu vào, AI-OCR, Bất thường & Phân loại chi phí | `FR-20` → `FR-27` | `UC 9.10` | `AC-PUR-01..09`, `AC-AI-01..07` | **Must Have** |
| 5 | Báo giá, Mẫu hợp đồng & Hợp đồng | `FR-28` → `FR-48` | `UC 9.4`, `UC 9.5`, `UC 9.6` | `AC-SAL-02`, `AC-SAL-03` | **Must Have** |
| 6 | Ký số hợp đồng (Cổng Sandbox) | `FR-49` → `FR-57` | `UC 9.7` | `BR-11` → `BR-15`, `BR-30` | Should Have |
| 7 | Quản lý nghiệm thu | `FR-58` → `FR-64` | `UC 9.8` | `AC-SAL-04`, `BR-16` → `BR-18`, `BR-29` | **Must Have** |
| 8 | Hóa đơn đầu ra, Thanh toán & Công nợ / Nhắc nợ AI | `FR-65` → `FR-80` | `UC 9.11`, `UC 9.12`, `UC 9.14` | `AC-SAL-05..11` | **Must Have** |
| 9 | Thu chi & Đối chiếu sao kê ngân hàng (CSV/Excel) | `FR-81` → `FR-91` | `UC 9.13` | `BR-31` → `BR-41` | **Must Have** |
| 10 | Nghĩa vụ pháp lý & Lịch nhắc hạn | `FR-92` → `FR-101` | `UC 9.15`, `UC 9.16` | `BR-23` → `BR-25`, `REP-08` | Should Have |
| 11 | Trợ lý AI Agent, Tra cứu pháp lý & Tóm tắt tuần | `FR-102` → `FR-107` | `UC 9.17` | `AC-AI-05..07`, `NFR-AI-03..07` | **Must Have** |
| 12 | Phê duyệt (Approval Gate) & Gửi Email SMTP | `FR-108` → `FR-113` | `UC 9.18` | `AC-CTL-01..06`, `AC-SAL-10..11` | **Must Have** |
| 13 | Dashboard, Báo cáo & Bản nháp tờ khai thuế GTGT (01/GTGT) | `FR-114` → `FR-120` | `UC 9.19` | `AC-REP-01..05`, `REP-01..10` | **Must Have** |
| 14 | Thông báo, Nhật ký thao tác & Lỗi tích hợp | `FR-121` → `FR-126` | `UC 9.20` | `AC-CTL-03`, `AC-PUR-09`, `NFR-13` | **Must Have** |
| 15 | Phi chức năng: Hiệu năng, Quy mô 1.500 chứng từ, Bảo mật, Backup & CI/CD | `NFR-01` → `NFR-14` | Toàn hệ thống | `NFR-PER-01..05`, `NFR-SEC-01..10`, `DATA-01..10` | **Must Have** |

### 2.2. Ngoài phạm vi kiểm thử (Out-of-Scope – Phiên bản v1)
- Kết nối ngân hàng thật hoặc thực hiện lệnh chuyển tiền thật (chỉ kiểm thử nhập/đối chiếu file sao kê CSV/Excel giả lập).
- Phát hành hóa đơn điện tử có mã của cơ quan thuế hoặc nộp tờ khai trực tiếp lên Cổng Thuế điện tử (chỉ tạo bản nháp tờ khai 01/GTGT và xuất Excel đối chiếu).
- Giá trị pháp lý thực tế của chữ ký số (chỉ kiểm thử luồng tích hợp Sandbox theo `BR-15`).
- Quản lý nhân sự/tính lương phức tạp hoặc mô hình tập đoàn đa công ty/đa chi nhánh (theo định vị OPC – doanh nghiệp một người).

---

## 3. CHIẾN LƯỢC VÀ CÁC TẦNG KIỂM THỬ (6 TẦNG)

Tuân thủ **Tiêu chuẩn kỹ thuật chung (Mục IV – Đề bài Zentech)** gồm: *Unit, Integration, E2E, Negative Test Cases, Security (OWASP ASVS), Performance, AI Evaluation & DevOps Operations*:

### Tầng 1 – Kiểm thử Đơn vị (Unit Testing – Tự động hóa trong CI)
- **Backend (NestJS + Vitest):** Kiểm thử logic tính toán tài chính (báo giá, chiết khấu, hóa đơn bán ra, thuế GTGT 01/GTGT, đối chiếu sao kê), validate file upload OCR, workflow phê duyệt/hủy duyệt, SMTP mailer, và toàn bộ lớp bảo mật (`security-sanitize.util`, `LoginRateLimitGuard`, `securityHeadersMiddleware`, `AuthService`, `ActivityLogsService`).
- **AI Service (FastAPI + Pytest):** Kiểm thử API Contract JSON của 4 endpoint cốt lõi (`/invoices/extract-ocr`, `/agent/chat`, `/agent/draft-reminder-email`, `/agent/weekly-financial-summary`), chạy độc lập không phụ thuộc quota Gemini (`GEMINI_API_KEY=""`).

### Tầng 2 – Kiểm thử Tích hợp & Hợp đồng API (API / Integration Testing)
- Kiểm thử toàn bộ **122 API endpoints** qua Swagger UI (`/api/docs`) và OpenAPI spec, đối chiếu cấu trúc JSON chuẩn của `CONTRIBUTING.md` (mục 5) và `Tài liệu kỹ thuật.md` (mục 3).
- Bao phủ cả **Positive cases** và **Negative / Boundary cases** (trường bắt buộc rỗng, số tiền âm, `subtotal + vat ≠ total`, chiết khấu > thành tiền, ngày hết hạn < ngày tạo, file sai định dạng/giả mạo MIME, ID không tồn tại).
- Kiểm tra tính liên thông giữa 4 dịch vụ: `Frontend (3000)` ↔ `Backend NestJS (8080)` ↔ `AI Service FastAPI (5000)` ↔ `PostgreSQL (5433/5432)`.

### Tầng 3 – Kiểm thử Chức năng, Quy tắc nghiệp vụ & End-to-End (E2E & Demo Scenarios)
- Ánh xạ **20 Use Case (`UC 9.1` → `UC 9.20`)**, **41 Business Rules (`BR-01` → `BR-41`)** và **29 BRD Rules (`RULE-*`)** thành kịch bản kiểm thử trên giao diện Web & Mobile Responsive.
- Thực thi bắt buộc **2 Kịch bản Giả lập của Đề bài DT14**:
  1. **Tình huống 1 – 25 hóa đơn mua vào cuối quý (`AC-PUR-01..09`, `AC-REP-01..02`):** 23 hóa đơn hợp lệ + 1 hóa đơn trùng (`WARNING_DUPLICATE`) + 1 hóa đơn sai MST người mua (`ERROR_WRONG_TAX_ID`) → AI phân loại chi phí → chủ DN rà soát & duyệt trong ≤ 15 phút → tạo bản nháp tờ khai 01/GTGT (loại trừ 2 hóa đơn lỗi) → nhắc hạn nghĩa vụ → kiểm tra nhật ký.
  2. **Tình huống 2 – Công ty ABC chậm thanh toán 30 ngày (`AC-SAL-07..11`, `AC-CTL-01..05`):** Hóa đơn 30 triệu, đã trả 12 triệu, dư nợ 18 triệu quá hạn 30 ngày → AI soạn email nhắc nợ ở trạng thái `PENDING/DRAFT` → **kiểm thử chặn gửi khi chưa duyệt/từ chối/sửa sau duyệt** → chủ DN phê duyệt & gửi → kiểm tra `APPROVAL_REQUESTS`, `EMAIL_LOGS`, `ACTIVITY_LOGS`.

### Tầng 4 – Kiểm thử AI/OCR, Quy mô dữ liệu & Quản trị Rủi ro AI (`AC-AI-01..07`)
- **Đánh giá định lượng F1-Score (`NFR-AI-01..02`, Mục 10.6 BRD):**
  - Chạy kiểm thử chéo `ai_service/eval/evaluate.py` (25 hóa đơn mẫu) và đánh giá độc lập theo từng trường trên bộ **1.500 file PDF** (`invoices_1500.zip` + `benchmark_1500.json`, 12 tháng, 30 nhà cung cấp) theo công thức:
    $$F1 = \frac{2 \times \text{Precision} \times \text{Recall}}{\text{Precision} + \text{Recall}} \ge 0{,}90$$
  - Trường trọng yếu bắt buộc: `supplier_tax_id`, `buyer_tax_id`, `invoice_number`, `invoice_date`, `subtotal`, `vat_amount`, `total_amount` (kèm đánh giá bổ sung `supplier_name`, `suggested_account`, `flags`).
- **Kiểm thử Đối kháng & Rủi ro AI (`AC-AI-05..07`, `NFR-AI-03..07`):**
  - Ảnh mờ/file hỏng/file giả mạo, hóa đơn lệch phép tính (`WARNING_CALCULATION_MISMATCH`), hóa đơn lỗi font CID tiếng Việt, chế độ fallback khi mất kết nối/hết quota Gemini, câu hỏi không có dữ liệu trong hệ thống (chống Hallucination) và xác minh cảnh báo `FR-107` ("cần người dùng xác minh").

### Tầng 5 – Kiểm thử Bảo mật, Bảo vệ Dữ liệu Tài chính & Nhật ký (OWASP ASVS – `NFR-SEC-01..10`)
- **Xác thực & Kiểm soát truy cập (`NFR-SEC-01..03`, `NFR-SEC-06`):** Chặn mọi API nghiệp vụ không có JWT (`401`), kiểm tra danh sách `@Public()` chỉ gồm healthcheck và login, kiểm tra mật khẩu băm `bcrypt` trong bảng `users`, kiểm thử `LoginRateLimitGuard` chặn brute-force (`429`).
- **Bảo vệ chứng từ & HTTP Hardening (`NFR-SEC-05`, `NFR-SEC-10`):** Xác minh đường dẫn `/uploads/` bị chặn trực tiếp (chỉ tải qua `GET /api/v1/documents/:id/download` có JWT + chống path traversal `../`), kiểm tra OWASP headers (`nosniff`, `DENY`, `Cache-Control: no-store` trên `/api/v1`, ẩn `X-Powered-By`), kiểm tra filter extension + MIME + giới hạn dung lượng 15MB.
- **Chống rò rỉ bí mật & Kiểm soát phê duyệt (`NFR-SEC-07`, `NFR-SEC-09`, `AC-CTL-01..06`):** Quét Git chặn file `.env`/secret, kiểm tra `sanitizeSensitiveText` không để mật khẩu/JWT/chuỗi DB lọt vào Docker logs hoặc `activity_logs`; gọi thẳng API gửi email / ghi sổ với bản ghi `DRAFT`/`PENDING`/`REJECTED` để xác minh Backend từ chối.
- **Truy vết Nhật ký thao tác (`FR-124..126`, `NFR-13`, Mục 8.6 BRD):** Xác minh 100% thao tác quan trọng (đăng nhập/đổi mật khẩu/sửa công ty, CRUD khách hàng/dịch vụ/báo giá/hợp đồng/nghiệm thu, hóa đơn vào/ra, thanh toán, đối chiếu sao kê, phê duyệt/từ chối/gửi email, tạo bản nháp tờ khai, xuất báo cáo và lỗi tích hợp) đều được ghi vào `activity_logs` và không có API cho phép sửa/xóa log.

### Tầng 6 – Kiểm thử Phi chức năng, Khả dụng & Vận hành DevOps (`NFR-PER-*`, `NFR-05..11`, `NFR-SEC-08`)
- **Hiệu năng & Xử lý lô (`NFR-PER-01..05`):** Thời gian phản hồi CRUD/tra cứu/Dashboard ≤ 3 giây; xử lý lô 1.500 chứng từ ổn định không crash; tác vụ OCR/AI hiển thị trạng thái đang xử lý (`NFR-06`).
- **Khả dụng & Chịu lỗi (`NFR-07`, `FR-126`):** Ngắt thử `ai_service` hoặc cấu hình sai SMTP → hệ thống thông báo lỗi tiếng Việt rõ ràng, không crash và ghi nhận lỗi tích hợp.
- **Tương thích trình duyệt & Di động (`NFR-11`):** Kiểm tra trên Chrome, Edge Desktop và khung Mobile Responsive (`375px` – `414px`), không vỡ bố cục, không che nút Phê duyệt.
- **Sao lưu & Phục hồi dữ liệu (`NFR-SEC-08`, `NFR-09`):** Kiểm thử thực tế quy trình `scripts/db-backup.ps1` (kiểm tra mã băm SHA-256) → xóa thử dữ liệu → `scripts/db-restore.ps1` → đối chiếu nguyên vẹn số bản ghi các bảng tài chính và `activity_logs`.
- **CI/CD & Docker Operations:** Kiểm chứng `.github/workflows/ci.yml` chạy xanh cả 4 job trên PR vào `develop`/`main` và vận hành `docker compose up --build -d` đạt trạng thái `healthy`.

---

## 4. MÔI TRƯỜNG, CÔNG CỤ VÀ DỮ LIỆU KIỂM THỬ

### 4.1. Môi trường & Công cụ kiểm thử

| Thành phần | Công nghệ & Cổng vận hành | Công cụ QA / DevOps / Security |
| :--- | :--- | :--- |
| **Frontend Web / Mobile** | React 19 + TypeScript + Vite (`http://localhost:3000`) | Chrome / Edge DevTools (Desktop & Responsive 375–414px), ESLint, `tsc -b` |
| **Backend API** | NestJS + Prisma 7 (`http://localhost:8080/api/v1`) | **Swagger UI (`/api/docs`)**, **Vitest**, Supertest, `oxlint`, `npm audit` |
| **AI Service** | Python 3.11 + FastAPI (`http://localhost:5000`) | **Pytest**, `eval/evaluate.py`, `eval/benchmark_1500.py`, `eval/demo_scenario.py` |
| **Database** | PostgreSQL 16 (`opc_postgres`, host `127.0.0.1:5433` → container `5432`) | `psql`, Prisma Studio, `scripts/db-backup.*`, `scripts/db-restore.*` |
| **CI/CD & Quản lý Bug** | GitHub Actions (`.github/workflows/ci.yml`), Docker Compose | GitHub Issues (gắn mức độ `Blocker`/`Critical`/`Major`/`Minor`), GitHub PRs |

### 4.2. Bộ Dữ liệu Kiểm thử (`DATA-01` → `DATA-10`)
- **Doanh nghiệp trọng tâm:** Công ty TNHH MTV Minh Software (`MST: 0319002001` theo seed thực tế & `ai_service/app/core/config.py`).
- **Quy mô tổng thể (`DATA-01..03`):** 1.500 chứng từ PDF mua vào (`ai_service/eval/invoices_1500.zip` + `benchmark_1500.json`), trải đều **12 tháng (01/2026–12/2026)**, **30 nhà cung cấp** (đáp ứng yêu cầu ≥ 20 doanh nghiệp giả lập).
- **Bộ tình huống Demo 1 (`DATA-04..07`):** 25 hóa đơn mua vào (`backend/uploads/mock_invoices/HD_000001.pdf` → `HD_000025.pdf` + `ai_service/eval/ground_truth.json`), gồm 23 hợp lệ, 1 trùng, 1 sai MST.
- **Bộ tình huống Demo 2 (`DATA-08..09`):** Khách hàng có hóa đơn bán ra 30.000.000 VNĐ, đã thanh toán 12.000.000 VNĐ, dư nợ 18.000.000 VNĐ quá hạn 30 ngày.
- **Sao kê ngân hàng (`DATA-10`):** File CSV/Excel hợp lệ (giao dịch tiền vào, tiền ra, giao dịch lạ), file trùng lặp (`file_hash`) và file sai định dạng (`.txt`/thiếu cột).

---

## 5. QUY TRÌNH QUẢN LÝ LỖI (BUG LIFECYCLE) & PHÂN LOẠI MỨC ĐỘ

### 5.1. Phân loại mức độ nghiêm trọng (Severity)

| Mức độ | Định nghĩa | Ví dụ trong DT14 | SLA xử lý |
| :--- | :--- | :--- | :---: |
| **Blocker** | Chặn hoàn toàn luồng chính, crash server, không dựng được Docker/DB | Upload OCR trả HTTP 500 (`#55`), không đăng nhập được | Sửa ngay (trong 24h) |
| **Critical** | Sai số tiền/thuế/công nợ, bypass bước phê duyệt, rò rỉ dữ liệu tài chính/chứng từ | Lộ `/uploads/` public, gửi email khi chưa duyệt, sai tổng tiền hóa đơn (`#62`), chiết khấu > thành tiền (`#57`) | Bắt buộc sửa trước Code Freeze |
| **Major** | Sai quy tắc nghiệp vụ phụ hoặc thiếu validation dữ liệu | `validUntil < createdDate` (`#63`), `dueDate < invoiceDate` (`#66`), thiếu validate MST/SĐT (`#46–#48`) | Sửa trong Sprint |
| **Minor** | Lỗi hiển thị UI, chính tả, cảnh báo lint không ảnh hưởng nghiệp vụ | Căn lề, badge bị xuống dòng khi zoom | Sửa khi còn thời gian |

### 5.2. Vòng đời Bug trên GitHub Issues
`QA phát hiện & mở Issue (kèm bước tái hiện, ảnh/response, mức độ)` → `Dev tạo nhánh fix/<issue>-...` → `PR vào develop (CI xanh + ≥ 1 review)` → `Merge vào develop` → `QA Retest trên develop` → `Pass: Đóng Issue kèm bằng chứng` / `Fail: Reopen`.

---

## 6. TIÊU CHÍ BẮT ĐẦU – TẠM DỪNG – NGHIỆM THU (ENTRY / SUSPENSION / EXIT CRITERIA)

### 6.1. Entry Criteria (Điều kiện bắt đầu kiểm thử)
- Mã nguồn đã merge vào `develop`, GitHub Actions CI (`.github/workflows/ci.yml`) ở trạng thái **Xanh**.
- Môi trường Docker (`postgres`, `backend`, `frontend`, `ai_service`) khởi động thành công, đã chạy migration và seed dữ liệu mẫu.
- Có đầy đủ tài liệu đặc tả (BRD/SRS/OpenAPI Swagger) và bộ dữ liệu kiểm thử.

### 6.2. Suspension & Resumption Criteria (Điều kiện tạm dừng & tiếp tục)
- **Tạm dừng:** Xuất hiện lỗi **Blocker** làm sập môi trường/DB hoặc chặn luồng đăng nhập; hoặc mã nguồn sai lệch lớn so với BRD/SRS mà chưa có xác nhận của BA/Lead (SV01).
- **Tiếp tục:** Dev đã đẩy bản vá lên `develop`, CI xanh và Smoke Test luồng chính đạt yêu cầu.

### 6.3. Exit Criteria (Điều kiện đạt nghiệm thu sản phẩm – Đề bài DT14 & Mục 10 BRD)
Sản phẩm chỉ được xác nhận **ĐẠT NGHIỆM THU** khi thỏa mãn đồng thời **8 điều kiện bắt buộc**:
1. **100%** Test Case mức **Must Have** và **38 tiêu chí nghiệm thu BRD (`AC-PUR-01..09`, `AC-SAL-01..11`, `AC-AI-01..07`, `AC-CTL-01..06`, `AC-REP-01..05`)** đạt trạng thái **Pass**.
2. **0 lỗi Blocker** và **0 lỗi Critical** còn tồn đọng liên quan đến tính toán tài chính, công nợ, phê duyệt và bảo mật dữ liệu.
3. **Nghiệm thu Dữ liệu & Quy mô (`AC-AI-01..03`):** Hệ thống/pipeline xử lý ổn định bộ dữ liệu **≥ 20 doanh nghiệp giả lập – 12 tháng – 1.500 chứng từ mua vào**.
4. **Nghiệm thu Độ chính xác AI (`AC-AI-04`):** Báo cáo đánh giá định lượng trên Ground Truth xác nhận **F1-Score ≥ 0,90** trên các trường trọng yếu.
5. **Nghiệm thu Kiểm soát tài chính (`AC-CTL-01..06`):** **100%** hành động tài chính/gửi email/tờ khai bị chặn tại Backend nếu thiếu phê duyệt hợp lệ và được ghi đầy đủ vào `ACTIVITY_LOGS`.
6. **Nghiệm thu Bản nháp tờ khai (`AC-REP-01..05`):** Bản nháp tờ khai 01/GTGT chỉ tổng hợp hóa đơn hợp lệ, khớp **100%** bảng đối chiếu chuẩn.
7. **Nghiệm thu Quản trị rủi ro AI (`AC-AI-05`, `AC-REP-04`):** Hoàn thiện **Báo cáo đánh giá và phân loại rủi ro AI** theo Luật Trí tuệ nhân tạo / EU AI Act.
8. **Nghiệm thu Vận hành & Demo:** 2 kịch bản Demo bắt buộc chạy thông suốt trên môi trường Docker; CI/CD GitHub Actions xanh; kiểm thử Backup/Restore PostgreSQL thành công có bằng chứng.

---

## 7. LỊCH TRÌNH KIỂM THỬ & DEVOPS (THEO KHUNG 12 TUẦN – MỤC IV ĐỀ BÀI ZENTECH)

| Giai đoạn | Tuần | Trọng tâm dự án | Công việc của SV06 (QA / DevOps / Security) | Đầu ra / Minh chứng bàn giao |
| :-: | :-: | :--- | :--- | :--- |
| **1** | Tuần 1 | Khảo sát & Phân tích | Rà soát BRD, SRS, Use Case; lập Checklist các điểm bất nhất và câu hỏi chốt nghiệp vụ | `02_Checklist_Ra_Soat_Yeu_Cau.md` |
| **2** | Tuần 2–3 | Thiết kế | Viết Master Test Plan, thiết kế ma trận Test Case (20 UC, 38 AC), Threat Model & yêu cầu bảo mật OWASP ASVS | `01_Test_Plan.md`, bộ Test Cases |
| **3** | Tuần 4–6 | MVP nghiệp vụ lõi | Dựng Docker Compose (PostgreSQL, Backend, Frontend, AI), `.env.example`, thiết lập **GitHub Actions CI/CD**, kiểm thử Auth/Khách hàng/Dịch vụ | `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`, PR `#11`, `#14` |
| **4** | Tuần 7–9 | Phân hệ nâng cao | Kiểm thử **122 API endpoints trên Swagger**, mở Bug Issues trên GitHub (`#46–#66`), gia cố bảo mật (khóa `/uploads/`, OWASP headers, rate-limit, sanitize log), phủ kín `ACTIVITY_LOGS` + Unit Tests, xây dựng script Backup/Restore DB | `DT14_Bao_Cao_Test_API_Swagger.xlsx`, GitHub Issues, PR `feat/ci-cd-pipeline`, PR `feat/security-and-audit-logs` |
| **5** | Tuần 10–11 | Tích hợp & Chất lượng | Retest toàn bộ Bug, chạy kiểm thử E2E 2 kịch bản Demo, kiểm thử chéo **F1-Score trên 1.500 chứng từ**, kiểm thử hiệu năng (≤ 3s), chịu lỗi, Mobile Responsive và Backup/Restore thực tế | Kết quả đo F1 1.500 PDF, Regression Report, bằng chứng Test sống (`TC-NF-01..06`) |
| **6** | Tuần 12 | Nghiệm thu & Bảo vệ | Hoàn thiện **Báo cáo Đánh giá Rủi ro AI**, chốt Biên bản Nghiệm thu (`AC-*`), tài liệu vận hành & bảo vệ cá nhân | `03_Test_Cases_Va_Bao_Cao_Nghiem_Thu.md`, `04_Bao_Cao_Danh_Gia_Rui_Ro_AI.md`, file Excel nghiệm thu |

---

## 8. PHÂN TÍCH RỦI RO KIỂM THỬ & BIỆN PHÁP ỨNG PHÓ (THEO CHƯƠNG 12 BRD)

| Mã rủi ro | Rủi ro liên quan QA / DevOps / Security | Mức độ | Biện pháp kiểm soát & kiểm thử |
| :--- | :--- | :---: | :--- |
| **RSK-01 / RSK-10** | OCR đọc sai hóa đơn hoặc không đạt `F1 ≥ 0,90` (lỗi ảnh mờ, lỗi encoding font PDF CID tiếng Việt) | Cao | Chạy đánh giá độc lập `evaluate.py` và bộ 1.500 PDF sớm; ghi nhận rõ trường nào lỗi font CID ở chế độ offline để tinh chỉnh LLM và buộc chủ DN xác nhận trước khi ghi sổ. |
| **RSK-02 / RSK-03** | Phát hiện sai hóa đơn trùng hoặc phân loại sai TK chi phí (đặc biệt ở chế độ fallback offline) | Cao | Kiểm thử bộ 25 hóa đơn và 1.500 hóa đơn; đảm bảo hiển thị cờ cảnh báo kèm lý do (`accounting_reason`) và cho phép chủ DN chỉnh sửa (`RULE09`). |
| **RSK-08** | AI tự thực hiện hành động tài chính / gửi email khi chưa được duyệt | **Rất cao** | Kiểm thử bảo mật gọi trực tiếp API gửi email/ghi sổ ở trạng thái `DRAFT`/`PENDING`/`REJECTED` và sau khi sửa nội dung (`UC 9.18`); viết unit test khóa cứng tại Backend. |
| **RSK-09** | Rò rỉ dữ liệu tài chính, chứng từ hoặc bí mật hệ thống (`.env`, `/uploads/`, logs) | Cao | Đóng public `/uploads/`, áp dụng `JwtAuthGuard` toàn cục, OWASP security headers, `LoginRateLimitGuard`, `sanitizeSensitiveText`, và job CI tự động quét file `.env`. |
| **RSK-12 / RSK-13** | Dịch vụ ngoài (AI/SMTP/Sandbox) lỗi hoặc bản nháp tờ khai sai lệch | Cao | Kiểm thử ngắt dịch vụ ngoài để xác minh không crash và ghi `ACTIVITY_LOGS` (`FR-126`); đối chiếu số liệu tờ khai 01/GTGT khớp 100% bảng kê hóa đơn hợp lệ (`AC-REP-02`). |
| **RSK-11 / RSK-14** | Thiếu dữ liệu kiểm thử hoặc trễ tích hợp cuối kỳ | Cao | Tận dụng bộ dữ liệu giả lập chuẩn 1.500 PDF + 25 hóa đơn ngay từ sớm; test API trực tiếp qua Swagger song song khi FE đang ghép màn hình. |

---

## 9. DANH MỤC SẢN PHẨM BÀN GIAO CỦA SV06 (QA / DEVOPS / SECURITY)

1. **Kế hoạch & Tài liệu kiểm thử:** `Documents/QA/01_Test_Plan.md`, `02_Checklist_Ra_Soat_Yeu_Cau.md`, `03_Test_Cases_Va_Bao_Cao_Nghiem_Thu.md`, `DT14_Test_Cases_Va_Nghiem_Thu.xlsx`, `DT14_Bao_Cao_Test_API_Swagger.xlsx`.
2. **Báo cáo Quản trị Rủi ro AI:** `Documents/QA/04_Bao_Cao_Danh_Gia_Rui_Ro_AI.md` (theo Luật Trí tuệ nhân tạo / EU AI Act).
3. **Hạ tầng DevOps & Vận hành:** `docker-compose.yml`, `docker-compose.dev.yml`, `Dockerfile` (3 dịch vụ), `.github/workflows/ci.yml`, bộ script `scripts/db-backup.*`, `scripts/db-restore.*` & `scripts/README.md`.
4. **Mã nguồn Bảo mật, Nhật ký thao tác & Kiểm thử tự động:** Các lớp bảo vệ dữ liệu tài chính (`security-headers.middleware.ts`, `login-rate-limit.guard.ts`, `security-sanitize.util.ts`), phủ kín `ACTIVITY_LOGS` (`auth`, `customers`, `services`, lỗi tích hợp `FR-126`) và bộ unit test tự động đạt 100% Pass.
