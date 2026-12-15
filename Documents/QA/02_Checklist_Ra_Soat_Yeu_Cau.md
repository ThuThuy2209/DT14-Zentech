# CHECKLIST RÀ SOÁT YÊU CẦU & ĐỐI CHIẾU THỰC TẾ MÃ NGUỒN (BRD / SRS / CODE)

> **Phụ trách:** SV06 – Trà (QA / DevOps / Security)  
> **Cập nhật lần cuối:** Đối chiếu trực tiếp với `BRD.docx`, `SRS.docx`, `backend/prisma/schema.prisma` và mã nguồn nhánh `develop` (`41726a1`).  
> **Quy ước trạng thái:** `[x]` Đã chốt / Đã triển khai trong code | `[!]` Cần lưu ý / Còn tồn đọng | `[ ]` Chưa xử lý

---

## 1. Các điểm bất nhất trong tài liệu hiện tại (Đã đối chiếu thực tế)

| STT | Vị trí tài liệu | Điểm bất nhất / Lỗi tài liệu | Kết quả rà soát & thống nhất thực tế | Bên liên quan | Trạng thái |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 1 | **SRS mục 3** (Đánh số mục) | Đánh trùng số mục **`3.11`** cho cả *Quản lý thu chi & đối chiếu sao kê* (`FR-81..91`) và *Quản lý nghĩa vụ pháp lý* (`FR-92..101`). | QA đã trích dẫn theo mã `FR` gốc trong `01_Test_Plan.md` (v2.0) để không bị lệch ánh xạ; đề nghị BA đánh lại số mục `3.11` → `3.16` khi xuất bản SRS bản cuối. | Thủy (SV01) | `[!]` |
| 2 | **Đề bài Zentech vs BRD** | Đề bài Zentech dùng khung mẫu **12 tuần (6 giai đoạn)**; BRD mục 11.3 ghi *khoảng 3 tháng*. | Đã đồng bộ khung lịch trình **12 tuần (6 giai đoạn)** thống nhất trong `01_Test_Plan.md` v2.0. | Thủy, Trà | `[x]` |
| 3 | **`CONTRIBUTING.md` (4.1) vs `prisma/schema.prisma`** | `CONTRIBUTING.md` quy định PK là `id`; `schema.prisma` dùng thuộc tính code là `id` và `@map("<table_singular>_id")` ở tầng DB PostgreSQL. | Đã chốt theo `backend/prisma/schema.prisma` làm chuẩn duy nhất cho Backend, Seed và script Backup/Restore. | Thủy, Quỳnh, Tiến | `[x]` |
| 4 | **MST Công ty Minh Software** | Tài liệu kỹ thuật AI ghi `0318888888`; code thực tế (`ai_service/app/core/config.py`, `seed.ts`, `benchmark_1500.json`, `InvoiceDocument.tsx`) dùng **`0319002001`**. | Thống nhất dùng **`0319002001`** trên toàn bộ bộ dữ liệu kiểm thử & Demo để đồng nhất giữa FE, BE và AI Service. | Vy, Quỳnh, Đạt, Trà | `[x]` |
| 5 | **Công cụ kiểm thử Backend** | Một số tài liệu cũ nhắc `Jest`; thực tế `backend/package.json` cài và chạy **Vitest + oxlint**. | Đã cập nhật chuẩn **Vitest + oxlint** vào `01_Test_Plan.md` và `.github/workflows/ci.yml`. | Tiến, Trà | `[x]` |

---

## 2. Kết quả đối chiếu câu hỏi nghiệp vụ & kỹ thuật theo mã nguồn thực tế

### A. Quy mô 20 Doanh nghiệp & Phân tách dữ liệu (`AC-AI-01..03`, `NFR-SEC-04`)
- `[x]` **Q1 (Mô hình OPC đơn doanh nghiệp & dữ liệu 20+ doanh nghiệp giả lập):**
  - **Thực tế trong code:** Phiên bản v1 theo định vị OPC (1 chủ doanh nghiệp – Anh Minh, bảng `companies` lưu hồ sơ DN, `JwtAuthGuard` bảo vệ toàn bộ API tài chính).
  - **Quy mô kiểm thử:** Bộ dữ liệu `ai_service/eval/invoices_1500.zip` + `benchmark_1500.json` gồm **1.500 hóa đơn PDF**, **12 tháng (01–12/2026)** và **30 nhà cung cấp (doanh nghiệp giả lập)** khác nhau, đáp ứng yêu cầu quy mô `DATA-01..03` / `AC-AI-01..03`.
  - **Định hướng giải trình bảo vệ (`NFR-SEC-04`):** Trong v1, dữ liệu được bảo vệ nghiêm ngặt ở tầng xác thực (`JwtAuthGuard`, khóa `/uploads/`, chặn `401`); mở rộng `company_id` multi-tenant cho nhiều chủ doanh nghiệp cùng dùng chung server là lộ trình nâng cấp v2.

### B. Bản nháp tờ khai thuế GTGT (`AC-REP-01..05`, `AC-CTL-06`)
- `[x]` **Q2 (Mẫu tờ khai & công thức đối chiếu):** Đã triển khai chuẩn **Tờ khai thuế GTGT Mẫu 01/GTGT (Thông tư 80/2021/TT-BTC)** trong `backend/src/modules/tax-declarations/` (tính đủ chỉ tiêu `[21]` → `[43]`, hỗ trợ theo Tháng/Quý/Năm, lưu vào `ApprovalRequest` và xuất Excel đối chiếu).
- `[x]` **Q3 (Loại trừ dữ liệu lỗi khỏi bản nháp tờ khai):** `TaxCalculatorUtil` đã lọc loại trừ các hóa đơn mua vào có `DUPLICATE`, `MISMATCHED`/`INVALID` MST người mua, `REJECTED` hoặc chưa hoàn tất OCR (`ocrStatus !== COMPLETED`), đồng thời tách riêng vào `invalidInvoices` kèm lý do rõ ràng.

### C. AI, OCR & Cách tính F1-Score (`AC-AI-04..07`)
- `[x]` **Q4 (Chuẩn so khớp F1-Score):** Sử dụng chuẩn hóa bỏ khoảng trắng thừa, định dạng số 2 chữ số thập phân, bỏ dấu tiếng Việt cho chuỗi văn bản (`eval/evaluate.py` & script kiểm thử độc lập của QA). Trên 7 trường trọng yếu (MST bán/mua, Số HĐ, Ngày HĐ, Tiền trước thuế, VAT, Tổng tiền) đạt **F1 = 1.0000 trên 1.500 PDF** và **0.992 trên 25 HĐ mẫu**.
- `[!]` **Q5 (Phát hiện trùng & sai MST trên file mẫu `HD_000025.pdf`):**
  - *Phát hiện QA:* `HD_000025.pdf` hiện ghi `9999999999` ở cột `supplier_tax_id` trong khi `buyer_tax_id` vẫn là `0319002001`; script `demo_scenario.py` đang gắn cờ cứng theo chỉ mục (`idx == 24`). Đề nghị Vy (SV05) cập nhật lại PDF `HD_000025.pdf` đặt sai ở trường `buyer_tax_id` để pipeline phát hiện tự nhiên 100%.
- `[x]` **Q6 (Xử lý lỗi file/dịch vụ AI – `FR-126`):** Đã kiểm thử thực tế với file `.txt`, PDF hỏng, file 0 byte → AI Service trả về `HTTP 400` với mã chuẩn `ERR_INVALID_FILE_TYPE`, `ERR_PARSING_FAILED`, `ERR_EMPTY_FILE` (không crash 500). Backend đã bổ sung `recordIntegrationError` trong `ActivityLogsService`.

### D. Ký số Sandbox & Gửi Email (`FR-12..19`, `FR-49..57`, `FR-108..113`)
- `[x]` **Q7 (Ký số Sandbox):** Đã cài đặt mô phỏng Sandbox nội bộ trong module `contracts`, lưu `transactionId`, `ContractSignEvent` và lịch sử phiên bản.
- `[x]` **Q8 (Gửi Email SMTP):** Đã triển khai `SmtpMailerService` (Nodemailer, ưu tiên IPv4, template HTML) trong module `approvals`; cấu hình qua biến môi trường `SMTP_*` (không hardcode mật khẩu trong code/Git).

### E. Đối chiếu sao kê ngân hàng (`FR-81..91`, `BR-31..41`)
- `[x]` **Q9 & Q10 (Import CSV/Excel & Đối chiếu):** Module `bank` đã hỗ trợ import CSV/Excel, chống trùng qua `file_hash`, tự động đề xuất khớp giao dịch tiền vào/tiền ra, hỗ trợ khớp 1 phần, từ chối/điều chỉnh và chỉ cập nhật công nợ sau khi chủ DN bấm xác nhận (`BR-36..41`), kèm ghi `ACTIVITY_LOGS`.

### F. Phê duyệt, Nhật ký & Bảo mật (`AC-CTL-01..06`, `NFR-SEC-01..10`)
- `[x]` **Q11 (Hủy duyệt khi sửa nội dung – `UC 9.18`):** Đã xác minh trong `approvals.service.ts` + unit test (`approvals.service.spec.ts`): sửa tiêu đề/nội dung/người nhận sau khi `APPROVED` sẽ tự động chuyển về `PENDING` và yêu cầu duyệt lại.
- `[x]` **Q12 (Phủ kín `ACTIVITY_LOGS` – `FR-124..126`):** Nhánh `feat/security-and-audit-logs` đã bổ sung đầy đủ nhật ký cho `auth` (`LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `CHANGE_PASSWORD`, `CREATE_COMPANY`, `UPDATE_COMPANY`), `customers`, `services` và chuẩn hóa `recordIntegrationError` (lọc bỏ mật khẩu/token theo `NFR-SEC-09`).
- `[!]` **Q13 (Giao diện lọc Nhật ký ở FE & Bug `#66`):**
  - Đề nghị Đạt (SV04) bổ sung thêm option lọc `USER`, `COMPANY`, `CUSTOMER`, `SERVICE`, `CONTRACT`, `QUOTATION`, `DOCUMENT` vào dropdown `entityType` trong `frontend/src/components/web/settings/ActivityLogsTab.tsx`.
  - Đề nghị Quỳnh (SV02) sửa nốt Issue **`#66` (`BUG-08`)**: validate `dueDate >= invoiceDate` trong `sales-invoices.service.ts`.
