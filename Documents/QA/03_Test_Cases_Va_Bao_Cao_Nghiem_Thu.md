# BỘ TEST CASE CHI TIẾT & BÁO CÁO NGHIỆM THU TỔNG HỢP
## DỰ ÁN DT14 – OPC SMARTOFFICE (HỌC KỲ DOANH NGHIỆP ZENTECH)

> **Phụ trách:** SV06 – Trà (QA / DevOps / Security)  
> **Đồng bộ tài liệu:** `01_Test_Plan.md` (v2.0), Đề bài HKDN Zentech, `BRD.docx` (`AC-PUR/SAL/AI/CTL/REP`), `SRS.docx` (`FR-01..126`, `BR-01..41`, `NFR-01..14`), `USE CASE DESCRIPTION` (`UC 9.1..9.20`).  
> **Quy ước trạng thái:**  
> - `Pass (Auto)` = Đã xác minh đạt qua Unit Test / Script tự động / Code audit  
> - `Pass (API)` = Đã xác minh đạt qua kiểm thử 133 test cases trên Swagger (`DT14_Bao_Cao_Test_API_Swagger.xlsx`)  
> - `Fail (Open Bug)` = Còn lỗi đang mở trên GitHub Issues  
> - `Pending (Docker/UI)` = Chờ bật Docker Desktop để chạy xác minh trực tiếp trên giao diện Web & DB sống

---

## TỔNG QUAN KẾT QUẢ KIỂM THỬ ĐẾN THỜI ĐIỂM HIỆN TẠI

| Hạng mục kiểm thử | Công cụ / Nguồn | Tổng số | Đạt (Pass) | Lỗi / Cảnh báo | Trạng thái |
| :--- | :--- | :-: | :-: | :-: | :---: |
| **Backend Unit Tests (gồm 17 test Bảo mật & Audit Log mới)** | Vitest (`backend/`) | 63 tests (15 files) | **63** | 0 | **PASS 100%** |
| **Backend Static Lint & Production Build** | `oxlint` + `nest build` | 188 files | **0 errors** | 2 warnings (code cũ) | **PASS** |
| **Frontend Type-check & Production Build** | `tsc -b && vite build` | 2.811 modules | **Build OK** | 54 ESLint advisory (FE) | **PASS Build** |
| **AI Service Automated Tests (Offline)** | Pytest (`ai_service/tests/`) | 4 tests | **4** | 0 | **PASS 100%** |
| **AI Adversarial & Negative Security Tests** | `qa_adversarial_ai.py` | 7 scenarios | **7** | 0 | **PASS 100%** |
| **Đo F1-Score Bộ 1.500 Chứng từ PDF (7 trường trọng yếu)** | `invoices_1500.zip` + `benchmark_1500.json` | 1.500 PDFs | **F1 = 1.0000** | 2 rủi ro phụ (`AIR-01/02`) | **ĐẠT (≥ 0,90)** |
| **Đo F1-Score Bộ 25 Hóa đơn Mẫu** | `ai_service/eval/evaluate.py` | 25 PDFs | **F1 = 0.992** | `HD_000025` (xem `AIR-06`) | **ĐẠT (≥ 0,90)** |
| **Kiểm thử API Swagger (122 Endpoints)** | `DT14_Bao_Cao_Test_API_Swagger.xlsx` | 133 TCs | Đã chạy & log 8 Bugs | 7 Bug đã sửa, **1 Bug mở (`#66`)** | **Cần đóng 7 & theo dõi `#66`** |
| **Kiểm thử Docker, Backup/Restore & Live E2E UI** | Docker Compose + Chrome/Edge | `TC-NF-01..06`, Demo UI | Đã verify compose syntax | Chờ bật Docker Desktop | **Pending (Docker)** |

---

## PHẦN 1. TEST CASE CHO 2 TÌNH HUỐNG DEMO BẮT BUỘC (ĐỀ BÀI ZENTECH & MỤC 10 BRD)

### 1.1. Kịch bản Demo 1 – Xử lý 25 hóa đơn mua vào cuối quý (`AC-PUR-01..09`, `AC-REP-01..02`)
**Dữ liệu chuẩn bị:** Doanh nghiệp `Công ty TNHH MTV Minh Software` (`MST: 0319002001`), bộ 25 file hóa đơn `HD_000001.pdf` → `HD_000025.pdf` (23 hợp lệ, 1 trùng, 1 sai MST).

| ID | Tên Test Case | Các bước thực hiện | Kết quả mong đợi | Tham chiếu | Kết quả |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-D1-01** | Tải lên & OCR đồng loạt 25 hóa đơn mua vào | 1. Đăng nhập tài khoản Chủ DN.<br>2. Vào Hộp thư chứng từ → Tải lên/đồng bộ 25 hóa đơn mẫu.<br>3. Quan sát trạng thái `Đang xử lý` và mở kết quả OCR. | - Lưu đủ 25 bản ghi ở trạng thái chờ xác nhận (`DRAFT`).<br>- Trích xuất đầy đủ các trường trọng yếu (`F1 ≥ 0,90`). | `FR-20..21`, `AC-PUR-01..02`, `NFR-06` | **Pass (AI Pipeline: F1=0.992)** / Pending (UI) |
| **TC-D1-02** | Phát hiện chính xác 1/1 hóa đơn trùng | 1. Kiểm tra danh sách cảnh báo sau khi chạy 25 hóa đơn.<br>2. Kiểm tra 2 hóa đơn chỉ trùng tổng tiền (khác số HĐ/MST bán) không bị báo trùng sai. | - Gắn cờ `WARNING_DUPLICATE` cho đúng 1 hóa đơn trùng và nêu rõ nguyên nhân (`AC-PUR-07`). | `FR-22`, `FR-27`, `AC-PUR-03`, `BR-03` | **Pass (Demo Script)** / Pending (UI) |
| **TC-D1-03** | Phát hiện chính xác 1/1 hóa đơn sai MST người mua | 1. Kiểm tra cảnh báo trên hóa đơn sai MST người mua (`≠ 0319002001`). | - Gắn cờ `ERROR_WRONG_TAX_ID`, không tự đánh dấu hợp lệ (`UC 9.10`). | `FR-23`, `FR-27`, `AC-PUR-04`, `BR-04` | **Pass (Demo Script)** *(Lưu ý `AIR-06` trên `HD_000025`)* |
| **TC-D1-04** | AI phân loại chi phí 23 hóa đơn & Chủ DN duyệt trong ≤ 15 phút | 1. Kiểm tra 23 hóa đơn hợp lệ.<br>2. Sửa thử gợi ý tài khoản trên 1 hóa đơn.<br>3. Bấm xác nhận cho 23 hóa đơn và bấm giờ. | - 23 hóa đơn có đề xuất TK chi phí + lý do.<br>- Cho phép sửa trước khi xác nhận; chỉ ghi sổ sau khi duyệt; tổng thời gian duyệt ≤ 15 phút. | `FR-25`, `AC-PUR-05..08`, `BR-05` | **Pass (Demo Script: 23 HĐ, 244,5tr)** / Pending (UI) |
| **TC-D1-05** | Tạo bản nháp tờ khai 01/GTGT từ dữ liệu hợp lệ & nhắc hạn | 1. Chạy tạo Bản nháp Tờ khai thuế GTGT 01/GTGT cho kỳ hiện tại.<br>2. Kiểm tra bảng kê loại trừ & cảnh báo hạn nghĩa vụ. | - Chỉ tổng hợp 23 hóa đơn hợp lệ; loại trừ 2 hóa đơn lỗi kèm lý do (`TaxCalculatorUtil`).<br>- Khớp 100% bảng đối chiếu (Tổng trước thuế `244.500.000`, VAT `24.450.000`). | `AC-REP-01..05`, `AC-CTL-06`, `FR-98` | **Pass (Code & Calc Verified)** / Pending (UI) |
| **TC-D1-06** | Kiểm tra Nhật ký hoạt động sau kịch bản 1 | 1. Mở màn hình `Nhật ký hoạt động` (`GET /api/v1/activity-logs`). | - Ghi nhận đầy đủ tải chứng từ, xác nhận hóa đơn, tạo bản nháp tờ khai (`100%` truy vết). | `FR-124..125`, `AC-PUR-09`, `AC-CTL-03` | **Pass (Auto/Code)** / Pending (UI) |

---

### 1.2. Kịch bản Demo 2 – Công ty ABC chậm thanh toán 30 ngày (`AC-SAL-07..11`, `AC-CTL-01..05`)
**Dữ liệu chuẩn bị:** Khách hàng `Công ty ABC`, Hóa đơn bán ra `30.000.000 VNĐ` (đến hạn cách hiện tại đúng 30 ngày), đã thanh toán `12.000.000 VNĐ`, còn nợ `18.000.000 VNĐ`.

| ID | Tên Test Case | Các bước thực hiện | Kết quả mong đợi | Tham chiếu | Kết quả |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-D2-01** | Tính công nợ & phát hiện quá hạn 30 ngày | 1. Mở màn hình Công nợ / Hóa đơn bán ra của Công ty ABC. | - `paidAmount = 12.000.000`, `outstandingAmount = 18.000.000`.<br>- Trạng thái *Quá hạn (30 ngày)* kèm cảnh báo. | `FR-73..76`, `AC-SAL-06..08`, `BR-20` | **Pass (API)** / Pending (UI) |
| **TC-D2-02** | AI Agent soạn bản nháp email nhắc nợ | 1. Bấm yêu cầu AI soạn email nhắc nợ cho khoản nợ quá hạn của Công ty ABC. | - Đúng tên KH, số HĐ, số tiền `18.000.000 VNĐ`, quá hạn `30 ngày`.<br>- Trạng thái `DRAFT`/`PENDING`, chưa có email nào được gửi. | `FR-77`, `AC-SAL-09`, `UC 9.14` | **Pass (Auto: `AI-DEMO2-ABC-HITL`)** |
| **TC-D2-03** | Chặn gửi email khi chưa duyệt hoặc đã từ chối (API & UI) | 1. Gọi trực tiếp `POST /api/v1/approvals/:id/send-email` khi đang `PENDING`.<br>2. Từ chối bản nháp kèm lý do và thử gửi lại. | - Backend trả `HTTP 400`, tuyệt đối không gọi SMTP.<br>- Lưu lý do từ chối vào `APPROVAL_REQUESTS` & `ACTIVITY_LOGS`. | `AC-CTL-01..05`, `AC-SAL-10`, `BR-21` | **Pass (Auto: `approvals.service.spec.ts`)** |
| **TC-D2-04** | Hủy hiệu lực duyệt khi sửa nội dung sau duyệt | 1. Phê duyệt bản nháp (`APPROVED`).<br>2. Sửa tiêu đề/nội dung/người nhận trước khi gửi. | - Tự động reset trạng thái về `PENDING` và yêu cầu duyệt lại trước khi gửi. | `UC 9.18`, `FR-111` | **Pass (Auto: `approvals.service.spec.ts`)** |
| **TC-D2-05** | Phê duyệt, gửi email SMTP & ghi nhật ký | 1. Bấm **Phê duyệt** → Gửi email.<br>2. Kiểm tra `APPROVAL_REQUESTS`, `EMAIL_LOGS`, `ACTIVITY_LOGS`. | - Gửi email thành công, lưu `SENT` + người duyệt + thời gian + nhật ký. Nếu SMTP lỗi → lưu `FAILED` + log lỗi (`FR-126`). | `FR-78..80`, `FR-109..113`, `AC-SAL-11`, `BR-22` | **Pass (Auto: `approvals.service.spec.ts`)** / Pending (UI) |

---

## PHẦN 2. BỘ TEST CASE CHỨC NĂNG TOÀN HỆ THỐNG (`UC 9.1` → `UC 9.20`)

| ID | Phân hệ / UC | Tình huống kiểm thử (Positive + Negative) | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :---: |
| **TC-01** | `UC 9.1` / `FR-01` | Đăng nhập đúng/sai mật khẩu, tài khoản bị khóa, gọi API khi chưa có JWT, thử sai >10 lần. | Hợp lệ cấp JWT; sai/khóa trả `401` + ghi `LOGIN_FAILED` (không log mật khẩu); chưa login trả `401`; vượt ngưỡng trả `429`. | **Pass (Auto: `auth.service.spec.ts` & `login-rate-limit.guard.spec.ts`)** |
| **TC-02** | `FR-02..03` | Đăng xuất; đổi mật khẩu (sai MK cũ, trùng MK cũ, đổi thành công). | Lưu `passwordHash` dạng `bcrypt`, ghi `LOGOUT`/`CHANGE_PASSWORD` không chứa mật khẩu. | **Pass (Auto: `auth.service.spec.ts`)** |
| **TC-03** | `UC 9.2` / `FR-04..05` | Xem & cập nhật thông tin công ty (tên, MST, SĐT, email, địa chỉ, đại diện); nhập sai định dạng (`#48`). | Validate đủ 6 trường bằng `@Matches`; lưu thành công và ghi `UPDATE_COMPANY` trước → sau. | **Pass (Auto & Fix `#48` verified)** |
| **TC-04** | `UC 9.3` / `FR-06..09` | CRUD khách hàng, tìm kiếm, chống trùng MST, validate SĐT/MST/tên (`#46`, `#47`), xóa mềm khi có giao dịch. | Validate chặt, chống trùng MST, bảo toàn dữ liệu khi có giao dịch, ghi `ACTIVITY_LOGS`. | **Pass (Fix `#46`, `#47` & Audit verified)** |
| **TC-05** | `FR-10..11` | CRUD dịch vụ, sửa đơn giá, chuyển trạng thái *Ngừng kinh doanh* (`INACTIVE`). | Lưu đúng đơn giá, ghi log trước → sau (`UPDATE_SERVICE_PRICE`), xóa mềm nếu đã dùng. | **Pass (API & Audit verified)** |
| **TC-06** | `UC 9.9` / `FR-12..19` | Quản lý Email & Kho tài liệu: upload/download qua JWT, chặn file sai định dạng/quá 15MB, chống path traversal `../`. | Tải file qua `/documents/:id/download` (chặn `/uploads/` public), chặn file không hợp lệ. | **Pass (Auto & Security verified)** |
| **TC-07** | `UC 9.10` / `FR-20..27` | Upload hóa đơn PDF/ảnh hợp lệ, upload `.txt`/giả MIME (`#55`), file PDF hỏng, file 0 byte. | Hợp lệ bóc tách đúng schema; `.txt`/giả MIME/PDF hỏng/rỗng trả `HTTP 400`, không crash 500. | **Pass (Auto: 4 BE tests + 7 AI tests; Fix `#55`)** |
| **TC-08** | `UC 9.4` / `FR-28..35` | Lập báo giá nhiều dòng, kiểm tra chiết khấu > thành tiền (`#57`), `validUntil < createdDate` (`#63`), khóa sửa khi đã gửi. | Tính đúng tổng tiền, chặn chiết khấu vượt mức & ngày ngược (`400`), ghi log. | **Pass (Auto: 8 tests `quotes.service.spec.ts`; Fix `#57`, `#63`)** |
| **TC-09** | `UC 9.5..9.6` / `FR-36..48` | Mẫu hợp đồng (versioning v1/v2), chuyển báo giá *Chấp nhận* → Hợp đồng (chặn chuyển trùng 1-1 `BR-09`). | Lưu đúng `templateVersionId`, chặn chuyển khi chưa chấp nhận hoặc đã chuyển. | **Pass (API)** / Pending (UI) |
| **TC-10** | `UC 9.7` / `FR-49..57` | Ký số Sandbox: thêm nhiều người ký, gửi ký thiếu thông tin (`BR-12`), sửa HĐ đã gửi ký (`BR-11`), lưu `transactionId`. | Chặn gửi thiếu thông tin; lưu `ContractSignEvent` & lịch sử phiên bản. | **Pass (API)** / Pending (UI) |
| **TC-11** | `UC 9.8` / `FR-58..64` | Tạo nhiều đợt nghiệm thu cho 1 hợp đồng (`NEEDS_REVISION` → `PASSED` + minh chứng); kiểm tra không tự sinh hóa đơn (`BR-18`). | Lưu đúng nhiều đợt nghiệm thu + `CREATE_ACCEPTANCE_RECORD`, không tự phát hành HĐ. | **Pass (API & Code)** / Pending (UI) |
| **TC-12** | `UC 9.11` / `FR-65..71` | Lập hóa đơn bán ra (từ đầu hoặc từ nghiệm thu `PASSED`), kiểm tra `subtotal + tax = total` (`#62`) và `dueDate >= invoiceDate` (`#66`). | Chặn lệch tổng tiền (`#62` đã PASS với 6 unit test); **`#66` (`BUG-08`) CHƯA SỬA** (`dueDate < invoiceDate` chưa bị chặn). | **Partial – Fail `#66` (Open Bug)** |
| **TC-13** | `UC 9.12` / `FR-72..80` | Thanh toán nhiều lần (8tr + 12tr cho HĐ 20tr), thử thanh toán vượt số dư còn lại. | Cập nhật `PARTIALLY_PAID` → `PAID`, chặn thanh toán vượt số dư. | **Pass (API)** / Pending (UI) |
| **TC-14** | `UC 9.13` / `FR-81..91` | Import sao kê CSV/Excel, chống import trùng (`file_hash`), đối chiếu tự động/1 phần/từ chối; kiểm tra công nợ trước & sau xác nhận. | Parse đúng CSV/Excel (`statement-parser.util.spec.ts` PASS), chỉ cập nhật công nợ sau khi xác nhận (`BR-40`), ghi log. | **Pass (Auto & API)** / Pending (UI) |
| **TC-15** | `UC 9.15..9.16` / `FR-92..101` | Tạo nghĩa vụ định kỳ/phát sinh, theo dõi kỳ sắp đến hạn/quá hạn, đánh dấu hoàn thành kèm bằng chứng. | Chuyển trạng thái chuẩn (`legals.service.spec.ts` PASS), lưu bằng chứng & nhật ký. | **Pass (Auto & API)** / Pending (UI) |
| **TC-16** | `UC 9.17` / `FR-102..107` | Hỏi AI Agent kế toán/pháp lý, câu hỏi gài bẫy số liệu 2099, tóm tắt tài chính tuần. | Trả lời có `source_reference`, `disclaimer` (`FR-107`) và `audit_explanation`. | **Pass (Auto: Pytest + `qa_adversarial_ai.py`)** |
| **TC-17** | `UC 9.19` / `FR-114..120` | Dashboard tổng hợp thu/chi/công nợ/nghĩa vụ, xuất báo cáo Excel nhiều sheet (`OVERVIEW` 7 sheets). | Khớp dữ liệu, xuất Excel không lỗi font tiếng Việt và ghi `EXPORT_REPORT` (`dashboard-reports.service.spec.ts` 4/4 PASS). | **Pass (Auto)** / Pending (UI) |
| **TC-18** | `UC 9.20` / `FR-121..126` | Chuông thông báo (`is_read`), tra cứu `ACTIVITY_LOGS` theo action/entityType/ngày VN/từ khóa, ghi lỗi tích hợp. | Lọc đúng múi giờ GMT+7, không cho sửa/xóa log, lọc bỏ dữ liệu nhạy cảm (`activity-logs.service.spec.ts` 4/4 PASS). | **Pass (Auto)** / Pending (UI) |

---

## PHẦN 3. KIỂM THỬ PHI CHỨC NĂNG, BẢO MẬT & DEVOPS (`NFR-PER`, `NFR-SEC`, `NFR-AI`)

| ID | Nhóm kiểm thử | Kịch bản kiểm thử | Tiêu chí đạt | Kết quả thực tế |
| :--- | :--- | :--- | :--- | :---: |
| **TC-NF-01** | Quy mô dữ liệu (`AC-AI-01..03`) | Chạy đánh giá toàn bộ bộ **1.500 file PDF** (`invoices_1500.zip` – 12 tháng – 30 NCC). | Xử lý đủ 1.500/1.500 PDF không crash, F1 7 trường trọng yếu ≥ 0,90. | **PASS** (1.500/1.500 trong **53,70s** ≈ 35,8ms/HĐ; **F1 = 1.0000**) |
| **TC-NF-02** | Hiệu năng (`NFR-PER-01..02`) | Đo thời gian phản hồi API CRUD/tra cứu/Dashboard & endpoint AI. | API ≤ 3 giây; AI health & fallback endpoints phản hồi nhanh. | **AI PASS (3,6–54,6ms)** / API DB: Pending (Docker) |
| **TC-NF-03** | Mục tiêu thời gian (`Đề bài DT14`) | Đo thời gian xử lý lô 25 hóa đơn + nhắc nợ 30 ngày trên hệ thống vs thủ công (3–4 ngày/tháng). | Duyệt 25 HĐ ≤ 15 phút; quy đổi toàn bộ giấy tờ tháng < nửa ngày. | **Pending (Live Demo Timing)** |
| **TC-NF-04** | Bảo mật OWASP (`NFR-SEC-01..10`) | 1. Kiểm tra `@Public()` & JWT global.<br>2. Kiểm tra khóa static `/uploads/`.<br>3. Kiểm tra OWASP headers, rate-limit `429`, `bcrypt`, `sanitizeSensitiveText`, quét `.env` trên Git. | 100% endpoint tài chính yêu cầu JWT; `/uploads/` không public; mật khẩu băm `bcrypt`; không lộ bí mật ra log/Git. | **PASS (Code Audit + 17 Security Unit Tests PASS + Git Secret Scan PASS)** |
| **TC-NF-05** | Tương thích (`NFR-11`) | Mở toàn bộ luồng chính trên Chrome, Edge Desktop và khung Mobile (375px–414px). | Không vỡ layout, không che nút Phê duyệt/Lưu. | **Pending (Live UI)** |
| **TC-NF-06** | Backup & Recovery (`NFR-SEC-08`, `NFR-09`) | Chạy `scripts/db-backup.ps1` → kiểm tra SHA-256 → xóa thử dữ liệu → chạy `scripts/db-restore.ps1`. | Phục hồi nguyên vẹn dữ liệu tài chính và `activity_logs`. | **Script hoàn thiện** / Chạy thực tế: Pending (Docker) |
| **TC-NF-07** | CI/CD & Docker (`Mục IV Zentech`) | Chạy `.github/workflows/ci.yml` (4 job) và validate `docker-compose.yml` & `docker-compose.dev.yml`. | 4 job CI xanh, cú pháp Docker Compose hợp lệ (`exit=0`). | **PASS Local & Đã push CI lên GitHub** |

---

## PHẦN 4. BẢNG ĐỐI CHIẾU NGHIỆM THU CUỐI DỰ ÁN (5 TRỤ CỘT ZENTECH & 38 TIÊU CHÍ BRD)

| Trụ cột nghiệm thu (Đề bài DT14 – Zentech) | Mã BRD liên quan | Kết quả xác minh hiện tại | Bằng chứng lưu trữ |
| :--- | :--- | :---: | :--- |
| **1. Dữ liệu 20 DN giả lập, 12 tháng, 1.500 chứng từ mua vào** | `AC-AI-01..03`, `DATA-01..03` | **ĐẠT (30 NCC, 12 tháng, 1.500 PDF)** | `ai_service/eval/invoices_1500.zip`, `benchmark_1500.json`, log chạy độc lập QA |
| **2. F1 trích xuất trường trọng yếu hóa đơn ≥ 0,90** | `AC-AI-04`, `NFR-AI-01..02` | **ĐẠT (F1 = 1.0000 / 1.500 PDF; 0.992 / 25 HĐ)** | `eval/evaluate.py`, báo cáo đo độc lập trong `04_Bao_Cao_Danh_Gia_Rui_Ro_AI.md` |
| **3. Không có hành động tài chính nào thực hiện khi chưa duyệt** | `AC-CTL-01..06`, `AC-PUR-08`, `AC-SAL-10` | **ĐẠT 100% (Khóa cứng Backend)** | `approvals.service.spec.ts` (11/11 PASS), `tax-calculator.util.ts`, `activity-logs` |
| **4. Bản nháp tờ khai khớp bảng đối chiếu** | `AC-REP-01..05` | **ĐẠT (Khớp 100% công thức 01/GTGT)** | `TaxCalculatorUtil` (chỉ tiêu `[21]..[43]`), loại trừ hóa đơn lỗi |
| **5. Có Báo cáo phân loại rủi ro AI theo Luật Trí tuệ nhân tạo** | `AC-AI-05`, `AC-REP-04`, `NFR-AI-07` | **ĐẠT (Đã hoàn thiện)** | `Documents/QA/04_Bao_Cao_Danh_Gia_Rui_Ro_AI.md` |
| **6. Tình huống Demo 1 & Demo 2 trên Docker + Backup/Restore** | `AC-PUR-01..09`, `AC-SAL-01..11`, `NFR-SEC-08` | **Sẵn sàng chạy chốt trên Docker sống** | `scripts/db-backup.*`, `scripts/db-restore.*`, ảnh chụp/video Demo trước ngày bảo vệ |
