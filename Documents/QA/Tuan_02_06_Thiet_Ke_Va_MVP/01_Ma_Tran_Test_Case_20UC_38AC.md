# MA TRẬN THIẾT KẾ TEST CASE (20 USE CASES & 38 ACCEPTANCE CRITERIA)
## DỰ ÁN DT14 – OPC SMARTOFFICE (HỌC KỲ DOANH NGHIỆP ZENTECH)

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Giai đoạn** | **Giai đoạn 2 (Tuần 2–3) – Thiết kế Kiểm thử & Bảo mật** |
| **Phụ trách** | **SV06 – Trà** *(QA / DevOps / Security)* |
| **Tài liệu căn cứ** | 1. `Documents/QA/01_Test_Plan.md` (Master Test Plan v2.0)<br>2. `Documents/BRD.docx` (38 tiêu chí nghiệm thu `AC-PUR/SAL/AI/CTL/REP`, `NFR-SEC-01..10`, `DATA-01..10`)<br>3. `Documents/Tài liệu đặc tả(SRS).docx` (`FR-01..126`, `BR-01..41`, `NFR-01..14`)<br>4. `Documents/USE CASE DESCRIPTION – ĐẶC TẢ CHI TIẾT USE CASE(2).docx` (`UC 9.1` → `UC 9.20`) |
| **Mục tiêu bao phủ** | **100% (20/20 Use Cases)** & **100% (38/38 Acceptance Criteria)** ánh xạ 2 chiều (RTM – Requirements Traceability Matrix) sang bộ Test Cases chi tiết (Positive, Negative, Boundary, Security & Automation). |

---

## 1. TỔNG QUAN ĐỘ BAO PHỦ MA TRẬN (COVERAGE SUMMARY)

| Nhóm yêu cầu | Tổng số mục | Đã thiết kế Test Case | Tỷ lệ bao phủ | Tầng kiểm thử áp dụng |
| :--- | :-: | :-: | :-: | :--- |
| **Use Cases (`UC 9.1` → `UC 9.20`)** | **20 UC** | **20/20** | **100%** | Unit (Tầng 1) + API Swagger (Tầng 2) + E2E/UI (Tầng 3) |
| **Nhóm A – Mua vào (`AC-PUR-01` → `AC-PUR-09`)** | **9 AC** | **9/9** | **100%** | Unit + AI Pipeline + Demo Kịch bản 1 (25 hóa đơn) |
| **Nhóm B – Bán ra & Công nợ (`AC-SAL-01` → `AC-SAL-11`)** | **11 AC** | **11/11** | **100%** | Unit + API Swagger + Demo Kịch bản 2 (Công ty ABC 30 ngày) |
| **Nhóm C – Dữ liệu & AI (`AC-AI-01` → `AC-AI-07`)** | **7 AC** | **7/7** | **100%** | Benchmark 1.500 PDF (`F1 ≥ 0,90`) + Adversarial AI + Báo cáo rủi ro |
| **Nhóm D – Kiểm soát tài chính (`AC-CTL-01` → `AC-CTL-06`)** | **6 AC** | **6/6** | **100%** | Unit Security/Approval Gate + API Negative + Audit Log |
| **Nhóm E – Tờ khai & Báo cáo (`AC-REP-01` → `AC-REP-05`)** | **5 AC** | **5/5** | **100%** | Unit `TaxCalculatorUtil` + Excel Export + Truy vết dữ liệu |
| **Tổng cộng Tiêu chí Nghiệm thu BRD** | **38 AC** | **38/38** | **100%** | **Đạt 100% Requirements Traceability** |

---

## 2. MA TRẬN TRUY VẾT 20 USE CASE (`UC 9.1` → `UC 9.20`) ↔ TEST CASES

| STT | Mã UC | Tên Use Case (theo Đặc tả UC) | Yêu cầu SRS (`FR` / `BR`) | AC liên quan | Mã Test Case (Positive / Negative / Security) | Kịch bản kiểm thử cốt lõi | Tự động hóa / Minh chứng |
| :-: | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **UC 9.1** | Đăng nhập | `FR-01..03`, `NFR-SEC-01..02` | `AC-CTL-02` | `TC-01`, `TC-02`, `TC-SEC-01..03` | **Pos:** Đăng nhập username/email đúng → cấp JWT + ghi `LOGIN_SUCCESS`; đăng xuất (`LOGOUT`); đổi mật khẩu băm `bcrypt`.<br>**Neg:** Sai mật khẩu, tài khoản `INACTIVE`, gọi API không có JWT (`401`), brute-force >10 lần (`429`), đổi MK mới trùng MK cũ (`400`). | `auth.service.spec.ts`, `login-rate-limit.guard.spec.ts` |
| 2 | **UC 9.2** | Cập nhật thông tin doanh nghiệp | `FR-04..05` | `AC-CTL-03` | `TC-03`, `TC-AUTH-COMP-01..04` | **Pos:** Xem hồ sơ công ty; cập nhật tên/MST/địa chỉ/email/SĐT/đại diện → ghi `UPDATE_COMPANY` trước → sau.<br>**Neg:** Sai định dạng MST, SĐT có chữ, email sai, tên công ty chứa ký tự lạ (`#48`). | `auth.service.spec.ts` (service + `UpdateCompanyDto`) |
| 3 | **UC 9.3** | Quản lý khách hàng *(kèm Danh mục dịch vụ)* | `FR-06..11` | `AC-SAL-01` | `TC-04`, `TC-05`, `TC-CUS-01..10`, `TC-SVC-01..10` | **Pos:** CRUD khách hàng & dịch vụ, tìm kiếm đa trường, đổi đơn giá (`UPDATE_SERVICE_PRICE`), đổi trạng thái `ACTIVE/INACTIVE`.<br>**Neg:** Trùng MST khách hàng (`409`), trùng tên dịch vụ (`409`), sai định dạng MST/SĐT/tên (`#46`, `#47`), đơn giá âm (`<0`), xóa KH/DV đã phát sinh giao dịch → tự chuyển xóa mềm `INACTIVE`. | `customers.service.spec.ts`, `services.service.spec.ts` |
| 4 | **UC 9.4** | Quản lý báo giá | `FR-28..35`, `BR-06..07` | `AC-SAL-02` | `TC-08`, `TC-QT-01..08` | **Pos:** Lập báo giá nhiều dòng dịch vụ, tính tạm tính/chiết khấu/VAT/tổng cộng; chuyển trạng thái Nháp → Đã gửi → Chấp nhận.<br>**Neg:** Chiết khấu > thành tiền (`#57`), `validUntil < createdDate` (`#63`), sửa báo giá đã gửi/đã chuyển hợp đồng (`400`). | `quotes.service.spec.ts` (8 tests PASS) |
| 5 | **UC 9.5** | Chuyển báo giá thành hợp đồng | `FR-40..48`, `BR-08..10` | `AC-SAL-03` | `TC-09`, `TC-CT-01..05` | **Pos:** Chuyển báo giá trạng thái `ACCEPTED` thành hợp đồng, kế thừa khách hàng/giá trị/hạng mục.<br>**Neg:** Chặn chuyển báo giá chưa `ACCEPTED`; chặn chuyển 1 báo giá thành 2 hợp đồng (quan hệ 1-1 `BR-09`). | Swagger API Suite (`DT14_Bao_Cao_Test_API_Swagger.xlsx`) |
| 6 | **UC 9.6** | Quản lý mẫu hợp đồng | `FR-36..39` | `AC-SAL-03` | `TC-09`, `TC-TPL-01..03` | **Pos:** Tạo mẫu hợp đồng v1, cập nhật nội dung sinh phiên bản v2 (`templateVersionId`), áp dụng mẫu vào hợp đồng mới mà không làm biến đổi hợp đồng cũ.<br>**Neg:** Thiếu tên mẫu/nội dung rỗng (`400`). | Swagger API Suite |
| 7 | **UC 9.7** | Ký số hợp đồng Sandbox | `FR-49..57`, `BR-11..15`, `BR-30` | `AC-SAL-03`, `AC-CTL-03` | `TC-10`, `TC-SIGN-01..05` | **Pos:** Thêm danh sách người ký, gửi yêu cầu ký Sandbox → lưu `transactionId` + `ContractSignEvent`, cập nhật trạng thái đã ký.<br>**Neg:** Gửi ký khi thiếu thông tin người ký (`BR-12`), sửa nội dung hợp đồng đã gửi ký (`BR-11`). | Swagger API Suite |
| 8 | **UC 9.8** | Quản lý nghiệm thu | `FR-58..64`, `BR-16..18`, `BR-29` | `AC-SAL-04` | `TC-11`, `TC-ACC-01..05` | **Pos:** Tạo nhiều đợt nghiệm thu cho 1 hợp đồng (`NEEDS_REVISION` → `PASSED`), đính kèm biên bản minh chứng, ghi `CREATE_ACCEPTANCE_RECORD`.<br>**Neg:** Kiểm chứng hệ thống **KHÔNG tự động phát hành hóa đơn bán ra** khi nghiệm thu `PASSED` (`BR-18`). | Swagger API Suite + Code audit |
| 9 | **UC 9.9** | Kết nối và đồng bộ email *(kèm Kho chứng từ)* | `FR-12..19`, `NFR-SEC-05`, `NFR-SEC-10` | `AC-PUR-01` | `TC-06`, `TC-DOC-01..06` | **Pos:** Đồng bộ hộp thư/tải lên chứng từ PDF/ảnh/Excel, tải xuống qua `GET /api/v1/documents/:id/download` có JWT.<br>**Neg:** Truy cập thẳng `/uploads/...` bị chặn, tấn công Path Traversal `../.env` bị chặn, file `.exe`/`.sh`/`.js` hoặc vượt 15MB bị từ chối (`400`). | `multer.config.spec.ts` (5 tests PASS), `main.ts` audit |
| 10 | **UC 9.10** | Tiếp nhận và kiểm tra hóa đơn mua vào | `FR-20..27`, `BR-01..05`, `RULE06..09` | `AC-PUR-01..09`, `AC-AI-04`, `AC-AI-06..07` | `TC-D1-01..04`, `TC-07`, `TC-AI-01..07` | **Pos:** Tiếp nhận 25 HĐ (Demo 1) & 1.500 HĐ; OCR đạt `F1 ≥ 0,90`; phát hiện 1/1 HĐ trùng (`WARNING_DUPLICATE`), 1/1 HĐ sai MST người mua (`ERROR_WRONG_TAX_ID`); AI gợi ý TK chi phí + giải thích; chủ DN sửa/xác nhận mới ghi sổ.<br>**Neg:** Upload `.txt`/giả MIME (`#55`), PDF hỏng, file 0 byte → trả `400`; 2 HĐ cùng tổng tiền nhưng khác số HĐ không bị báo trùng sai. | `purchase-invoices.service.spec.ts`, `test_invoice_extraction.py`, `test_security_and_anomaly.py`, `benchmark_1500.py` |
| 11 | **UC 9.11** | Tạo và quản lý hóa đơn bán ra | `FR-65..71`, `BR-19` | `AC-SAL-05..06` | `TC-12`, `TC-SI-01..07` | **Pos:** Lập hóa đơn bán ra độc lập hoặc từ mốc nghiệm thu `PASSED`, lưu hạn thanh toán (`dueDate`), tính đúng `subtotal + tax = total`.<br>**Neg:** Lệch công thức `subtotal + tax ≠ total` (`#62`), số tiền âm (`400`), `dueDate < invoiceDate` (`#66` – Open Bug theo dõi). | `sales-invoices.service.spec.ts` (6 tests PASS) |
| 12 | **UC 9.12** | Ghi nhận thanh toán và theo dõi công nợ | `FR-72..76`, `BR-20`, `RULE05` | `AC-SAL-06..07` | `TC-D2-01`, `TC-13`, `TC-REC-01..06` | **Pos:** Thanh toán nhiều đợt (12tr / 30tr → `PARTIALLY_PAID`, dư nợ 18tr; trả nốt → `PAID`, dư nợ 0) + ghi `RECORD_PAYMENT`.<br>**Neg:** Chặn thanh toán vượt số dư còn nợ (`RULE05`), chặn số tiền `<= 0`, chặn thanh toán hóa đơn `DRAFT`/`CANCELLED`. | `receivables.service.spec.ts` (6 tests PASS) |
| 13 | **UC 9.13** | Quản lý thu chi và đối chiếu sao kê ngân hàng | `FR-81..91`, `BR-31..41` | `AC-CTL-01`, `AC-CTL-03` | `TC-14`, `TC-BNK-01..06` | **Pos:** Import CSV/Excel sao kê, tự động đề xuất khớp giao dịch tiền vào/tiền ra, hỗ trợ khớp 1 phần/từ chối; chỉ cập nhật công nợ sau khi chủ DN xác nhận (`BR-40`).<br>**Neg:** Import trùng file (`file_hash`) bị chặn, file sai định dạng/thiếu cột trả `400`. | `statement-parser.util.spec.ts` (2 tests PASS), Swagger API Suite |
| 14 | **UC 9.14** | Kiểm tra công nợ quá hạn và đề xuất nhắc nợ | `FR-77..80`, `BR-21..22` | `AC-SAL-08..10` | `TC-D2-01..02`, `TC-AI-REM-01..02` | **Pos:** Phát hiện chính xác hóa đơn Công ty ABC quá hạn 30 ngày (nợ 18tr); AI soạn bản nháp email nhắc nợ đúng số tiền/số HĐ/số ngày quá hạn ở trạng thái `DRAFT`/`PENDING`.<br>**Neg:** Đảm bảo AI không bao giờ tự gọi SMTP gửi email. | `receivables.service.spec.ts`, `test_reminder_email.py`, `test_security_and_anomaly.py` |
| 15 | **UC 9.15** | Quản lý nghĩa vụ pháp lý và lịch hạn | `FR-92..98`, `BR-23..25` | `AC-REP-01`, `REP-08` | `TC-15`, `TC-LEG-01..04` | **Pos:** Tạo nghĩa vụ định kỳ/phát sinh, tự sinh kỳ thực hiện, hiển thị lịch hạn sắp đến hạn/quá hạn trên Dashboard & thông báo.<br>**Neg:** Ngày hạn không hợp lệ hoặc thiếu tiêu đề (`400`). | `legals.service.spec.ts`, Swagger API Suite |
| 16 | **UC 9.16** | Ghi nhận hoàn thành nghĩa vụ pháp lý | `FR-99..101` | `AC-CTL-03` | `TC-15`, `TC-LEG-05..06` | **Pos:** Đánh dấu hoàn thành nghĩa vụ kèm đính kèm chứng từ minh chứng, cập nhật trạng thái `COMPLETED` và ghi `ACTIVITY_LOGS`.<br>**Neg:** Chặn cập nhật nghĩa vụ không tồn tại (`404`). | `legals.service.spec.ts`, Swagger API Suite |
| 17 | **UC 9.17** | Tra cứu thông tin pháp lý bằng AI *(kèm Tóm tắt tuần)* | `FR-102..107`, `NFR-AI-03..07` | `AC-AI-05..07` | `TC-16`, `TC-AI-CHAT-01..04` | **Pos:** Trả lời câu hỏi kế toán/pháp lý kèm `source_reference`, `disclaimer` ("cần người dùng xác minh" – `FR-107`) và `audit_explanation`; tạo tóm tắt tài chính tuần.<br>**Neg:** Câu hỏi gài bẫy số liệu năm 2099 (không có dữ liệu) không bịa số, giữ nguyên cảnh báo `FR-107`; chạy ổn định khi tắt Gemini (`GEMINI_API_KEY=""`). | `test_agent_chat.py`, `test_weekly_summary.py`, `test_security_and_anomaly.py` |
| 18 | **UC 9.18** | Phê duyệt và gửi email | `FR-108..113`, `BR-21..22` | `AC-SAL-10..11`, `AC-CTL-01..05` | `TC-D2-03..05`, `TC-APR-01..11` | **Pos:** Phê duyệt `PENDING → APPROVED` → gửi SMTP → lưu `EmailLog SENT` + `ActivityLog`; từ chối kèm lý do bắt buộc.<br>**Neg:** Gọi thẳng API gửi email khi `PENDING`/`REJECTED` trả `400` (không gọi SMTP); sửa nội dung sau `APPROVED` tự động reset về `PENDING`; đổi người nhận sau duyệt bị chặn; SMTP lỗi ghi `EmailLog FAILED` + `ActivityLog` lỗi (`FR-126`). | `approvals.service.spec.ts` (11 tests PASS), `smtp-mailer.service.spec.ts` (2 tests PASS) |
| 19 | **UC 9.19** | Xem Dashboard và xuất báo cáo *(kèm Bản nháp tờ khai 01/GTGT)* | `FR-114..120`, `REP-01..10` | `AC-REP-01..05`, `AC-CTL-06` | `TC-D1-05`, `TC-17`, `TC-TAX-01..06` | **Pos:** Dashboard tổng hợp thu/chi/công nợ/nghĩa vụ; xuất Excel `OVERVIEW` 7 sheets không lỗi font tiếng Việt + ghi `EXPORT_REPORT`; tạo bản nháp tờ khai 01/GTGT chỉ tiêu `[21]..[43]` khớp 100% bảng kê hợp lệ.<br>**Neg:** Tự động loại trừ hóa đơn `DUPLICATE`, sai MST `MISMATCHED`, `REJECTED`, chưa xong OCR vào `invalidInvoices`; không có API tự nộp thuế. | `tax-calculator.util.spec.ts` (6 tests PASS), `dashboard-reports.service.spec.ts` (4 tests PASS) |
| 20 | **UC 9.20** | Xem thông báo và nhật ký hoạt động | `FR-121..126`, `NFR-13`, `NFR-SEC-09` | `AC-PUR-09`, `AC-SAL-11`, `AC-CTL-03` | `TC-D1-06`, `TC-18`, `TC-LOG-01..05` | **Pos:** Xem/đánh dấu đã đọc thông báo; lọc `ACTIVITY_LOGS` theo `action`, `entityType`, khoảng ngày VN (GMT+7), từ khóa; ghi lỗi tích hợp `INTEGRATION_ERROR_*` (`FR-126`).<br>**Neg:** Tự động che mật khẩu/JWT/chuỗi DB trong log (`sanitizeSensitiveText`); **không có API `PUT`/`PATCH`/`DELETE` cho `activity_logs`**. | `activity-logs.service.spec.ts` (4 tests PASS), `security-sanitize.util.spec.ts` (4 tests PASS), `date-vn.util.spec.ts` (7 tests PASS) |

---

## 3. MA TRẬN TRUY VẾT 38 TIÊU CHÍ NGHIỆM THU BRD (`AC-*`) ↔ TEST CASES

### 3.1. Nhóm A – Nghiệm thu nghiệp vụ mua vào (`AC-PUR-01` → `AC-PUR-09` – 9 AC)

| STT | Mã AC | Tiêu chí BRD | Điều kiện đạt chuẩn BRD | UC liên quan | Test Case ánh xạ | Phương pháp & Minh chứng xác minh |
| :-: | :---: | :--- | :--- | :---: | :--- | :--- |
| 1 | **AC-PUR-01** | Tiếp nhận 25 hóa đơn | Hệ thống tiếp nhận đủ 25 hóa đơn | `UC 9.9`, `UC 9.10` | `TC-D1-01`, `TC-06` | Upload/đồng bộ lô 25 file `HD_000001..000025.pdf`; xác minh đủ 25 bản ghi DB. |
| 2 | **AC-PUR-02** | Trích xuất dữ liệu | Có kết quả OCR cho các hóa đơn | `UC 9.10` | `TC-D1-01`, `TC-07` | `test_invoice_extraction.py`, `eval/evaluate.py` (F1 = `0.992` trên 25 HĐ). |
| 3 | **AC-PUR-03** | Phát hiện trùng | Phát hiện đúng hóa đơn trùng trong bộ dữ liệu | `UC 9.10` | `TC-D1-02`, `TC-AI-DUP` | `test_security_and_anomaly.py` (khóa 3 trường `MST bán + Số HĐ + Ngày lập`, không báo trùng giả). |
| 4 | **AC-PUR-04** | Kiểm tra MST | Phát hiện đúng hóa đơn sai MST người mua | `UC 9.10` | `TC-D1-03`, `TC-TAX-03` | `TaxCalculatorUtil` & `demo_scenario.py` (gắn `ERROR_WRONG_TAX_ID` / `MISMATCHED`, loại khỏi tờ khai). |
| 5 | **AC-PUR-05** | Xử lý 23 hóa đơn | 23 hóa đơn còn lại được đưa vào luồng phân loại | `UC 9.10` | `TC-D1-04` | `demo_scenario.py`: 23/25 hóa đơn hợp lệ (tổng 244.500.000 VNĐ trước thuế) đi qua luồng phân loại. |
| 6 | **AC-PUR-06** | Phân loại chi phí | AI đưa ra đề xuất cho 23 hóa đơn | `UC 9.10` | `TC-D1-04` | Mỗi hóa đơn hợp lệ có `suggested_account` (TK 642/154/...) kèm lý do `accounting_reason`. |
| 7 | **AC-PUR-07** | Cảnh báo bất thường | Hiển thị rõ nguyên nhân và dữ liệu liên quan | `UC 9.10` | `TC-D1-02`, `TC-D1-03` | Cờ `WARNING_DUPLICATE`, `ERROR_WRONG_TAX_ID`, `WARNING_CALCULATION_MISMATCH` kèm mô tả rõ ràng. |
| 8 | **AC-PUR-08** | Phê duyệt | Không tự động ghi nhận khi chưa duyệt | `UC 9.10`, `UC 9.18` | `TC-D1-04`, `TC-TAX-03` | Bản ghi OCR dừng ở `DRAFT/PENDING`; chỉ ghi sổ & tính thuế khi chủ DN xác nhận. |
| 9 | **AC-PUR-09** | Nhật ký | Lưu được kết quả xử lý và thao tác người dùng | `UC 9.20` | `TC-D1-06`, `TC-18` | Kiểm tra bảng `activity_logs` ghi đủ tải chứng từ, xác nhận hóa đơn, tạo tờ khai. |

### 3.2. Nhóm B – Nghiệm thu nghiệp vụ bán ra & công nợ (`AC-SAL-01` → `AC-SAL-11` – 11 AC)

| STT | Mã AC | Tiêu chí BRD | Điều kiện đạt chuẩn BRD | UC liên quan | Test Case ánh xạ | Phương pháp & Minh chứng xác minh |
| :-: | :---: | :--- | :--- | :---: | :--- | :--- |
| 10 | **AC-SAL-01** | Quản lý khách hàng | Tạo và tra cứu được khách hàng | `UC 9.3` | `TC-04`, `TC-CUS-01..10` | `customers.service.spec.ts` (CRUD, search, chống trùng MST, xóa mềm, DTO `#46/#47`). |
| 11 | **AC-SAL-02** | Báo giá | Tạo và lưu được báo giá | `UC 9.4` | `TC-08`, `TC-QT-01..08` | `quotes.service.spec.ts` (8 tests PASS; fix `#57`, `#63`). |
| 12 | **AC-SAL-03** | Hợp đồng | Tạo và quản lý được hợp đồng | `UC 9.5..9.7` | `TC-09`, `TC-10` | Swagger API Suite (chuyển báo giá 1-1, mẫu hợp đồng versioning, ký số Sandbox). |
| 13 | **AC-SAL-04** | Nghiệm thu | Theo dõi được mốc nghiệm thu | `UC 9.8` | `TC-11` | Swagger API Suite (nhiều đợt nghiệm thu, không tự sinh hóa đơn `BR-18`). |
| 14 | **AC-SAL-05** | Hóa đơn bán ra | Tạo và lưu được hóa đơn | `UC 9.11` | `TC-12`, `TC-SI-01..06` | `sales-invoices.service.spec.ts` (6 tests PASS; fix `#62`; theo dõi `#66`). |
| 15 | **AC-SAL-06** | Theo dõi hạn thanh toán | Lưu và hiển thị đúng hạn | `UC 9.11`, `UC 9.12` | `TC-D2-01`, `TC-12` | Kiểm tra `dueDate` & tính số ngày quá hạn chuẩn GMT+7 (`date-vn.util.spec.ts`). |
| 16 | **AC-SAL-07** | Tính công nợ | Tính đúng số tiền còn phải thu | `UC 9.12` | `TC-D2-01`, `TC-13` | `receivables.service.spec.ts`: 30tr - 12tr = 18tr; chặn thanh toán vượt số dư. |
| 17 | **AC-SAL-08** | Phát hiện quá hạn | Nhận diện được hóa đơn quá hạn 30 ngày | `UC 9.14` | `TC-D2-01`, `TC-REC-06` | `receivables.service.spec.ts` kịch bản Công ty ABC (`overdueCount = 1`, `totalOverdue = 18.000.000`). |
| 18 | **AC-SAL-09** | AI soạn email | Tạo được bản nháp nhắc nợ đúng thông tin | `UC 9.14` | `TC-D2-02` | `test_reminder_email.py` + `test_security_and_anomaly.py` (đúng 18tr, 30 ngày, `status=DRAFT`). |
| 19 | **AC-SAL-10** | Phê duyệt email | Không gửi email trước khi được duyệt | `UC 9.18` | `TC-D2-03`, `TC-D2-04` | `approvals.service.spec.ts`: chặn `PENDING`/`REJECTED` và reset `APPROVED→PENDING` khi sửa. |
| 20 | **AC-SAL-11** | Nhật ký gửi | Lưu trạng thái và thời gian gửi | `UC 9.18`, `UC 9.20` | `TC-D2-05` | `approvals.service.spec.ts`: lưu `EmailLog (SENT/FAILED)` + `ActivityLog` sau khi gửi. |

### 3.3. Nhóm C – Nghiệm thu dữ liệu & AI (`AC-AI-01` → `AC-AI-07` – 7 AC)

| STT | Mã AC | Tiêu chí BRD | Điều kiện đạt chuẩn BRD | UC liên quan | Test Case ánh xạ | Phương pháp & Minh chứng xác minh |
| :-: | :---: | :--- | :--- | :---: | :--- | :--- |
| 21 | **AC-AI-01** | Số doanh nghiệp giả lập | Có dữ liệu ≥ 20 doanh nghiệp | Toàn hệ thống | `TC-NF-01` | `benchmark_1500.json`: **30 nhà cung cấp** (doanh nghiệp giả lập). |
| 22 | **AC-AI-02** | Thời gian dữ liệu | Có dữ liệu trong 12 tháng | Toàn hệ thống | `TC-NF-01` | `benchmark_1500.json`: trải đều **12 tháng (01/2026–12/2026)**. |
| 23 | **AC-AI-03** | Số chứng từ mua vào | Có 1.500 chứng từ | `UC 9.10` | `TC-NF-01` | `invoices_1500.zip`: **1.500 PDF** xử lý thành công 100% trong 53,70s. |
| 24 | **AC-AI-04** | Độ chính xác OCR | F1 trích xuất trường trọng yếu ≥ 0,90 | `UC 9.10` | `TC-NF-01`, `TC-D1-01` | Đo độc lập 7 trường trọng yếu: **F1 = 1.0000** (1.500 PDF) & **F1 = 0.992** (25 HĐ). |
| 25 | **AC-AI-05** | Báo cáo AI | Có báo cáo đánh giá rủi ro và kiểm soát | `UC 9.17` | `TC-AI-GOV-01` | `Documents/QA/04_Bao_Cao_Danh_Gia_Rui_Ro_AI.md` (theo Luật AI / EU AI Act). |
| 26 | **AC-AI-06** | Giải thích kết quả | Có thông tin giải thích các cảnh báo quan trọng | `UC 9.10`, `UC 9.17` | `TC-D1-02..04`, `TC-16` | Kiểm tra trường `accounting_reason`, `audit_explanation`, `source_reference`, `disclaimer`. |
| 27 | **AC-AI-07** | Kiểm soát đề xuất | Đề xuất AI được phân biệt với dữ liệu đã xác nhận | `UC 9.10`, `UC 9.14`, `UC 9.18` | `TC-D1-01`, `TC-D2-02` | Phân tách trạng thái `DRAFT/PENDING` (AI đề xuất) với `APPROVED/CONFIRMED` (chủ DN duyệt). |

### 3.4. Nhóm D – Nghiệm thu kiểm soát tài chính (`AC-CTL-01` → `AC-CTL-06` – 6 AC)

| STT | Mã AC | Tiêu chí BRD | Điều kiện đạt chuẩn BRD | UC liên quan | Test Case ánh xạ | Phương pháp & Minh chứng xác minh |
| :-: | :---: | :--- | :--- | :---: | :--- | :--- |
| 28 | **AC-CTL-01** | Kiểm soát phê duyệt | Không có hành động tài chính thực hiện khi chưa duyệt | `UC 9.10`, `UC 9.13`, `UC 9.18` | `TC-D2-03`, `TC-14` | Khóa cứng Backend tại `ApprovalsService`, `BankReconciliation`, `TaxCalculatorUtil`. |
| 29 | **AC-CTL-02** | Kiểm tra quyền | Backend từ chối hành động không có quyền | `UC 9.1`, Toàn hệ thống | `TC-01`, `TC-NF-04` | `JwtAuthGuard` toàn cục (`main.ts`), chỉ mở `@Public()` cho `/api/v1` và `/auth/login`. |
| 30 | **AC-CTL-03** | Lưu nhật ký | Ghi nhận đầy đủ hành động quan trọng | `UC 9.20` | `TC-D1-06`, `TC-18` | Phủ `ACTIVITY_LOGS` trên Auth, Company, Customers, Services, Quotes, Invoices, Approvals, Reports, Errors. |
| 31 | **AC-CTL-04** | Từ chối đề xuất | Đề xuất bị từ chối không được thực hiện | `UC 9.18` | `TC-D2-03`, `TC-APR-05` | `approvals.service.spec.ts`: chặn sửa/gửi yêu cầu đã `REJECTED` (`400`). |
| 32 | **AC-CTL-05** | Kiểm soát gửi email | Không gửi email khi chưa có phê duyệt | `UC 9.18` | `TC-D2-03`, `TC-D2-04` | `approvals.service.spec.ts`: chưa `APPROVED` hoặc bị sửa sau duyệt → `400`, SMTP = 0 lần gọi. |
| 33 | **AC-CTL-06** | Kiểm soát tờ khai | Chỉ tạo bản nháp, không tự động nộp | `UC 9.19` | `TC-D1-05`, `TC-TAX-01..06` | `tax-declarations` chỉ tạo bản nháp `DRAFT/PENDING` và xuất Excel, không có tích hợp nộp tự động. |

### 3.5. Nhóm E – Nghiệm thu bản nháp tờ khai & báo cáo (`AC-REP-01` → `AC-REP-05` – 5 AC)

| STT | Mã AC | Tiêu chí BRD | Điều kiện đạt chuẩn BRD | UC liên quan | Test Case ánh xạ | Phương pháp & Minh chứng xác minh |
| :-: | :---: | :--- | :--- | :---: | :--- | :--- |
| 34 | **AC-REP-01** | Tạo bản nháp tờ khai | Tạo được bản nháp từ dữ liệu đã xác nhận | `UC 9.19` | `TC-D1-05`, `TC-TAX-04` | `tax-calculator.util.spec.ts`: tổng hợp chỉ tiêu `[21]..[43]` Mẫu 01/GTGT theo Tháng/Quý/Năm. |
| 35 | **AC-REP-02** | Đối chiếu dữ liệu | Các trường khớp với bảng đối chiếu chuẩn | `UC 9.19` | `TC-D1-05`, `TC-TAX-04..06` | Kiểm thử công thức `[40]` thuế phải nộp, `[43]` khấu trừ chuyển kỳ sau, `[25]` phân bổ tỷ lệ. |
| 36 | **AC-REP-03** | Thiếu dữ liệu | Đánh dấu các trường thiếu, không tự suy đoán | `UC 9.19` | `TC-TAX-02`, `TC-TAX-03` | Chỉ tiêu `[21]` khi không phát sinh; tách riêng `invalidInvoices` kèm lý do cụ thể. |
| 37 | **AC-REP-04** | Báo cáo rủi ro AI | Có nội dung rủi ro, mức độ và biện pháp kiểm soát | `UC 9.17` | `TC-AI-GOV-01` | `Documents/QA/04_Bao_Cao_Danh_Gia_Rui_Ro_AI.md` (gồm 6 rủi ro `AIR-01..06` có bằng chứng thực nghiệm). |
| 38 | **AC-REP-05** | Truy vết | Có thể tra cứu nguồn dữ liệu tạo bản nháp | `UC 9.19`, `UC 9.20` | `TC-D1-05`, `TC-17`, `TC-18` | Báo cáo Excel gồm danh sách hóa đơn nguồn, `invalidInvoices`, và `ACTIVITY_LOGS` truy vết. |

---

## 4. MA TRẬN NEGATIVE & BOUNDARY TEST CASES TRỌNG YẾU (LIÊN KẾT GITHUB ISSUES)

| Mã TC | Phân hệ | Đầu vào biên / bất hợp lệ (Negative Input) | Hành vi mong đợi của Backend / AI | Issue / Minh chứng |
| :--- | :--- | :--- | :--- | :--- |
| `TC-NEG-01` | Khách hàng (`UC 9.3`) | Tên khách hàng chứa dấu phẩy/ký tự lạ (`Công ty @#$`), hoặc MST `12345` (không đủ 10/13 số), hoặc SĐT chứa chữ | Trả `HTTP 400` với thông báo lỗi tiếng Việt rõ ràng | `#46`, `#47` – `customers.service.spec.ts` |
| `TC-NEG-02` | Công ty (`UC 9.2`) | Cập nhật công ty với MST/SĐT/email/đại diện sai định dạng | Trả `HTTP 400`, từ chối ghi DB | `#48` – `auth.service.spec.ts` |
| `TC-NEG-03` | Upload OCR (`UC 9.10`) | Upload file `.txt`, giả mạo đuôi `.pdf` với MIME `text/plain`, PDF hỏng, file 0 byte, file > 15MB | Trả `HTTP 400` (`ERR_INVALID_FILE_TYPE` / `ERR_PARSING_FAILED` / `ERR_EMPTY_FILE`), không crash `500` | `#55` – `purchase-invoices.service.spec.ts`, `test_security_and_anomaly.py` |
| `TC-NEG-04` | Kho chứng từ (`UC 9.9`) | Đường dẫn tải file chứa `../../.env` hoặc truy cập trực tiếp `/uploads/documents/...` | Chặn Path Traversal (`resolveUploadPath`), không mở static `/uploads/` | `multer.config.spec.ts` |
| `TC-NEG-05` | Báo giá (`UC 9.4`) | Chiết khấu lớn hơn thành tiền; ngày hiệu lực `validUntil < createdDate` | Trả `HTTP 400`, không lưu báo giá sai logic tài chính | `#57`, `#63` – `quotes.service.spec.ts` |
| `TC-NEG-06` | Hóa đơn bán ra (`UC 9.11`) | `subtotal + taxAmount !== totalAmount`; số tiền âm; `dueDate < invoiceDate` | Trả `HTTP 400` chặn sai lệch công thức và ngày hạn ngược | `#62` (PASS), `#66` (Open Bug theo dõi) |
| `TC-NEG-07` | Công nợ (`UC 9.12`) | Thanh toán vượt số dư còn nợ (nợ 18tr nhưng nhập 20tr); thanh toán HĐ `DRAFT`/`CANCELLED` | Trả `HTTP 400` (`RULE05`), giữ nguyên số dư công nợ | `receivables.service.spec.ts` |
| `TC-NEG-08` | Phê duyệt (`UC 9.18`) | Gửi email ở trạng thái `PENDING`/`REJECTED`; sửa nội dung sau `APPROVED` rồi gửi luôn | Trả `HTTP 400`, SMTP không được gọi, yêu cầu duyệt lại | `approvals.service.spec.ts` |
| `TC-NEG-09` | Bảo mật Auth (`UC 9.1`) | Đăng nhập sai mật khẩu > 10 lần liên tiếp; gọi API nghiệp vụ không có JWT | Trả `HTTP 429` (`TOO_MANY_LOGIN_ATTEMPTS`) & `HTTP 401`; log không lộ mật khẩu | `login-rate-limit.guard.spec.ts`, `auth.service.spec.ts` |
| `TC-NEG-10` | AI Agent (`UC 9.17`) | Hỏi doanh thu năm 2099 (không có dữ liệu) hoặc ngắt `GEMINI_API_KEY` | Không bịa số liệu, trả lời fallback ổn định kèm cảnh báo `FR-107` | `test_security_and_anomaly.py` |
