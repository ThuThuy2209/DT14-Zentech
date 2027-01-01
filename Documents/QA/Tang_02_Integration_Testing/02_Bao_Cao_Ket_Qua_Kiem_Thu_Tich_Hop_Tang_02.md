# BÁO CÁO KẾT QUẢ KIỂM THỬ TÍCH HỢP TẦNG 2 (v2 – MULTI-TENANT LOCAL)
## DỰ ÁN DT14 – OPC SMARTOFFICE

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Giai đoạn / Tầng kiểm thử** | **Tầng 2 (v2) – Kiểm thử Tích hợp (API Contract, Multi-Tenant Security, RBAC, Cross-Service & Web Live)** |
| **Người thực hiện** | **SV06 – Trà** *(QA / DevOps / Security)* |
| **Thời điểm thực thi mới nhất** | 01/01/2027 (16:33 GMT+7 – trên mã nguồn mới nhất `origin/develop` commit **`0c2d14a`**) |
| **Hệ thống được kiểm thử** | Frontend: `http://localhost:3000`<br>Backend: `http://localhost:8080/api/v1` (Swagger `/api/docs-json`: **163 endpoints / 125 paths / 24 tags**)<br>AI Service: `http://localhost:5000` (`GET /health`) · PostgreSQL 16 (`127.0.0.1:5433`, 20 DN) |
| **Script & Bằng chứng gốc** | `scripts/qa_layer2_integration_test.py`, `raw_logs/local_api_integration_v2_output.txt`, `raw_logs/openapi_local_endpoints.txt` |

---

## 1. TỔNG QUAN KẾT QUẢ THỰC THI (EXECUTIVE SUMMARY)

| Hạng mục kiểm thử Tầng 2 (v2) | Tổng số | Đạt (PASS) | Lỗi (FAIL) | Tỷ lệ Đạt | Ghi chú chính |
| :--- | :-: | :-: | :-: | :-: | :--- |
| **Nhóm 1: Bảo mật, Xác thực & Brute-force (`INT-SEC`)** | 9 | **9** | **0** | **100%** | **Đóng dứt điểm `BUG-INT-01`** (đủ OWASP headers, ẩn `X-Powered-By`); Brute-force chặn chuẩn **`429`** ở lần thử thứ 11. |
| **Nhóm 2: Cô lập Multi-tenant & RBAC (`INT-MT`)** | 8 | **8** | **0** | **100%** | **100% chống IDOR** (`404` trên mọi tài nguyên chéo tenant), **100% RBAC (`403`)**, đủ **20 DN**, chống giả mạo `companyId` body. |
| **Nhóm 3: Hợp đồng Đọc 25 Phân hệ & Hiệu năng (`INT-MOD`)** | 39 | **39** | **0** | **100%** | **39/39 HTTP 200**, tốc độ `4,4 – 32,0ms` (trung bình **`13,2ms`**, vượt xa ngưỡng `≤ 3.000ms` của `NFR-PER-01`). |
| **Nhóm 4: Vòng đời CRUD, File, Thuế & Contract (`INT-CRUD`)** | 6 | **5** | **1** | 83,3% | CRUD, File JWT, Tax `01/GTGT` kèm `[22]=1.000.000` & Excel `.xlsx` (81,1 KB) đều **PASS**. Fail duy nhất `INT-CRUD-06`: xác nhận **`BUG-09` & `BUG-10`** vẫn đang mở. |
| **Nhóm 5: Negative / Boundary & Regression (`INT-NEG`)** | 10 | **10** | **0** | **100%** | Toàn bộ `#46`, `#47`, `#55`, `#57`, `#62`, `#63`, `#66`, `BR-31`, `BR-51` và bất biến `ACTIVITY_LOGS` đều **PASS**. |
| **Nhóm 6: Liên thông Đa dịch vụ & Audit (`INT-XSVC`)** | 4 | **4** | **0** | **100%** | Approval Gate chặn cứng `400` trên bản ghi `REJECTED`; AI Weekly Summary & AI Chat + `FR-107` chạy thật (`source=AI_SERVICE`); **Đóng dứt điểm `BUG-INT-02`** (0 lộ mật khẩu). |
| **Tổng hợp API Integration Suite v2** | **76** | **75** | **1** | **98,7%** | Tăng từ 62/64 (96,9%) đợt 1 lên **75/76 (98,7%)** dù đã mở rộng thêm toàn bộ lớp Multi-tenant & Brute-force. |
| **Nhóm 7: Giao diện Web Local (3 vai trò)** | **28 màn hình** *(22 T1 + 4 T2 + 2 Admin)* | **0 Console / 0 HTTP `4xx-5xx`** | **5 lỗi mở báo Issue (`BUG-09..13`) + 1 lỗi đã có nhánh fix** | — | Đóng `BUG-INT-05`, `BUG-INT-06`, `BUG-INT-07`; ghi nhận **4 lỗi Major** (`BUG-09`, `BUG-10`, `BUG-11`, `BUG-12`) và **1 lỗi Minor** (`BUG-13`) mở trên GitHub Issues. |

---

## 2. CHI TIẾT KẾT QUẢ KIỂM THỬ API TÍCH HỢP (76 TEST CASES)

### 2.1. Nhóm 1 – Bảo mật, Xác thực & Chống Brute-force (`INT-SEC-01..09`)

| Mã TC | Kịch bản kiểm thử | Kết quả thực tế (Local `0c2d14a`) | Thời gian | Trạng thái |
| :---: | :--- | :--- | :-: | :---: |
| `INT-SEC-01` | Health check Backend `GET /api/v1` & AI `GET /health` | `BE=200 (Hello World!)`, `AI=200` | 2.060,7 ms | **PASS** |
| `INT-SEC-02` | Swagger OpenAPI `GET /api/docs-json` | `HTTP 200` (**163 endpoints / 125 paths / 24 tags**) | 2,8 ms | **PASS** |
| `INT-SEC-03` | Chặn truy cập 6 API tài chính & quản trị không có JWT | `/customers`, `/purchase-invoices`, `/sales-invoices`, `/approvals`, `/activity-logs`, `/admin/companies` → đều **`401`** | 7,7 ms | **PASS** |
| `INT-SEC-04` | Gửi JWT giả mạo / sai chữ ký | `HTTP 401` | 1,4 ms | **PASS** |
| `INT-SEC-05` | **OWASP Security Headers & ẩn `X-Powered-By` (Tái kiểm `BUG-INT-01`)** | `x-powered-by=None`, `nosniff=True`, `xfo=DENY`, `referrer=strict-origin-when-cross-origin`, `cache-control=no-store, no-cache, must-revalidate, private` | 0,9 ms | **PASS (`BUG-INT-01` CLOSED)** |
| `INT-SEC-06` | Truy cập thẳng `/uploads/mock_invoices/HD_000001.pdf` (`BR-51`) | `HTTP 404` (khóa truy cập tĩnh thành công) | 1,3 ms | **PASS** |
| `INT-SEC-07` | Đăng nhập sai mật khẩu (`0319002001` / sai MK) | `HTTP 401` | 100,9 ms | **PASS** |
| `INT-SEC-08` | Đăng nhập 3 vai trò (Tenant 1, Tenant 2, Super Admin) | `T1=200 (companyId=1)`, `T2=200 (companyId=2)`, `Admin=200` | 201,1 ms | **PASS** |
| `INT-SEC-09` | **Brute-force `LoginRateLimitGuard` (11 lần sai liên tiếp)** | `statuses=[401×10, 429]` — chặn cứng **`HTTP 429`** ở lần thứ 11 | 102,4 ms | **PASS** |

### 2.2. Nhóm 2 – Cô lập Multi-tenant & Phân quyền RBAC (`INT-MT-01..08`)

| Mã TC | Kịch bản kiểm thử (`BR-42..45`, `AC-58..59`) | Kết quả thực tế (Local `0c2d14a`) | Thời gian | Trạng thái |
| :---: | :--- | :--- | :-: | :---: |
| `INT-MT-01` | `COMPANY_ADMIN` (Tenant 1) gọi `/admin/companies` & `/admin/overview` | Cả hai trả **`403 Forbidden`** | 10,2 ms | **PASS** |
| `INT-MT-02` | `SUPER_ADMIN` xem danh sách DN và bị chặn khỏi API nghiệp vụ | `companies=20 (HTTP 200)`, `overview=200`; `/customers`, `/sales-invoices`, `/approvals` → đều **`403`** | 102,9 ms | **PASS** |
| `INT-MT-03` | **Chống IDOR Khách hàng & Dịch vụ:** Tenant 2 đọc/sửa/xóa ID của Tenant 1 | `cust_get/patch/del=404`, `svc_get/patch/del=404` *(tự dọn sau test)* | 82,4 ms | **PASS** |
| `INT-MT-04` | **Chống IDOR Tài liệu & Download:** Tenant 2 xem/tải/xóa file Tenant 1 | `get=404`, `download=404`, `delete=404` *(tự dọn sau test)* | 50,2 ms | **PASS** |
| `INT-MT-05` | **Chống IDOR chứng từ seed:** Tenant 2 gọi ID HĐ mua/bán, HĐ, Chi phí, Phê duyệt của Tenant 1 | `purchase_invoice#51=404`, `sales_invoice#16=404`, `contract#11=404`, `expense#5=404`, `approval#6=404` | 180,1 ms | **PASS** |
| `INT-MT-06` | Cô lập `GET /activity-logs` theo `companyId` | `T2_logs=7`, `leaked_from_other_tenant=0` | 22,3 ms | **PASS** |
| `INT-MT-07` | **Unique Scope (`BR-45`):** Trùng MST/tên DV cùng tenant vs khác tenant | `cust(T1=201, T1_dup=409, T2=201)`, `svc(T1=201, T2=201)` *(tự dọn)* | 105,7 ms | **PASS** |
| `INT-MT-08` | **Chống giả mạo `companyId` trong body (`BR-42`):** Tenant 2 gửi `companyId=1` | `HTTP 201`, Backend ghi đè đúng `assigned companyId=2` từ JWT | 10,0 ms | **PASS** |

### 2.3. Nhóm 3 – Hợp đồng Đọc 25 Phân hệ & Hiệu năng (`INT-MOD-01..39`)

Toàn bộ **39/39 endpoints** đọc (37 API của Tenant 1 + 2 API của Super Admin) đều trả **`HTTP 200`**, cấu trúc `{ success: true, message, data }` hợp lệ:

| Phân hệ | Số endpoints | Dữ liệu thực tế trả về (Tenant 1 / Admin) | Độ trễ (ms) | Trạng thái |
| :--- | :-: | :--- | :-: | :---: |
| **Auth** (`/me`, `/company`, `/system-config`) | 3 | `companyId=1`, `MST=0319002001`, system config đầy đủ | 4,4 – 8,2 ms | **PASS (3/3)** |
| **Customers & Services** | 2 | `12` khách hàng, `7` dịch vụ | 6,8 – 9,1 ms | **PASS (2/2)** |
| **Quotes, Contracts & Acceptance** | 5 | `8` báo giá, `8` hợp đồng, `4` mẫu HĐ, `5` nghiệm thu | 6,0 – 15,0 ms | **PASS (5/5)** |
| **Purchase & Sales Invoices** | 2 | `26` HĐ mua vào, `16` HĐ bán ra | 10,3 – 11,5 ms | **PASS (2/2)** |
| **Receivables & Expenses** | 4 | `6` khoản phải thu (`totalOverdue=60tr`), `5` khoản chi (`totalSpent=18,2tr`) | 13,2 – 20,8 ms | **PASS (4/4)** |
| **Bank (4 modules)** | 4 | `1` TK ngân hàng, `1` sao kê, `1` giao dịch, `0` đối chiếu | 11,0 – 20,0 ms | **PASS (4/4)** |
| **Legal Obligations** | 3 | `7` nghĩa vụ, `3` loại, `10` kỳ thực hiện | 9,0 – 25,0 ms | **PASS (3/3)** |
| **Approvals & Tax Declarations** | 3 | `6` hồ sơ phê duyệt, `7` email logs, `2` tờ khai thuế | 11,0 – 16,0 ms | **PASS (3/3)** |
| **Dashboard & Reports (5 endpoints)** | 5 | Overview, Invoices, Receivables, Contracts, Legal Obligations | 15,8 – 28,0 ms | **PASS (5/5)** |
| **Documents, Emails, AI, Notifications, Audit** | 6 | `15` tài liệu, `0` IMAP, `31` tương tác AI, `6` thông báo, `195` logs | 9,7 – 15,8 ms | **PASS (6/6)** |
| **Super Admin** (`/admin/companies`, `/admin/overview`) | 2 | `20` doanh nghiệp, thống kê tổng quan nền tảng | 11,9 – 32,0 ms | **PASS (2/2)** |

> **Đánh giá hiệu năng (`NFR-PER-01`):** Trên 39 API đọc, `min = 4,4ms | avg = 13,2ms | max = 32,0ms` — nhanh gấp ~100 lần ngưỡng yêu cầu `≤ 3.000ms`.

### 2.4. Nhóm 4 – Vòng đời CRUD, File, Thuế & Contract (`INT-CRUD-01..06`)

| Mã TC | Kịch bản kiểm thử | Kết quả thực tế | Thời gian | Trạng thái |
| :---: | :--- | :--- | :-: | :---: |
| `INT-CRUD-01` | Customers Lifecycle (`POST` → `409` → `PATCH` → `DELETE` → `404`) | `create=201`, `dup=409`, `patch=200`, `del=200`, `afterDel=404` | 65,4 ms | **PASS** |
| `INT-CRUD-02` | Services Lifecycle (`POST` → `409` → `PATCH /price` → `/status` → `DELETE`) | `create=201`, `dup=409`, `price=200`, `status=200`, `del=200` | 57,2 ms | **PASS** |
| `INT-CRUD-03` | Documents Security Lifecycle (Upload → JWT `%PDF` → No-JWT `401` → Delete) | `up=201`, `dl_jwt=200 (pdf=True)`, `dl_nojwt=401`, `del=200` | 55,0 ms | **PASS** |
| `INT-CRUD-04` | **Tax `01/GTGT` Preview Q4/2026 kèm `[22] = 1.000.000` (`FR-137`, `BR-48`)** | `HTTP 200`, `[22]=1.000.000`, `[23]=82.563.636`, `[25]=8.256.364`, `[40]=0`, `[43]=4.256.364` | 17,8 ms | **PASS** |
| `INT-CRUD-05` | Dashboard Excel Export `OVERVIEW` | `HTTP 200`, **81.166 bytes**, `magic_PK=True` (`.xlsx` hợp lệ) | 98,5 ms | **PASS** |
| `INT-CRUD-06` | **Tái kiểm Contract FE↔BE (`BUG-09` & `BUG-10`)** | `approvals.createdAt=False`; `expenses_keys=['year', 'totalSpent', 'totalTransactions', 'categories']` | 22,8 ms | **FAIL (`BUG-09`, `BUG-10` OPEN)** |

### 2.5. Nhóm 5 & 6 – Negative / Boundary (`INT-NEG-01..10`) & Đa dịch vụ (`INT-XSVC-01..04`)

| Mã TC | Kịch bản kiểm thử | Kết quả thực tế | Thời gian | Trạng thái |
| :---: | :--- | :--- | :-: | :---: |
| `INT-NEG-01..02` | Customer sai định dạng (`#46/#47`) & Service giá âm (`-100.000`) | Đều trả `HTTP 400` | 8,4 – 11,8 ms | **PASS** |
| `INT-NEG-03..04` | Quote chiết khấu > thành tiền (`#57`) & `validUntil < createdDate` (`#63`) | Đều trả `HTTP 400` | 7,8 – 8,3 ms | **PASS** |
| `INT-NEG-05..06` | Sales Invoice `subtotal + tax ≠ total` (`#62`) & `dueDate < invoiceDate` (`#66`) | Đều trả `HTTP 400` | 13,4 – 27,0 ms | **PASS** |
| `INT-NEG-07..08` | Purchase Invoice `.txt`/giả MIME `.pdf` (`#55`/`BR-51`) & Bank Statement `.txt` (`BR-31`) | `txt=400`, `spoof_pdf=400`, `bank_txt=400` | 10,7 – 19,0 ms | **PASS** |
| `INT-NEG-09..10` | Non-existent ID (`999999`) & Bất biến `ACTIVITY_LOGS` (`DELETE`/`PATCH`) | Tất cả trả `HTTP 404` | 4,6 – 43,5 ms | **PASS** |
| `INT-XSVC-01` | **Approval Gate (`BR-21`, `AC-37`):** Gửi email bản ghi chưa duyệt (`id=5`, `REJECTED`) | Bị Backend chặn cứng **`HTTP 400`** | 22,6 ms | **PASS** |
| `INT-XSVC-02` | **`BE ↔ AI`:** Weekly Financial Summary (`AC-64`) | `HTTP 200`, `source=AI_SERVICE`, đủ 6 khóa JSON | 39,5 ms | **PASS** |
| `INT-XSVC-03` | **`BE ↔ AI`:** Chat pháp lý kèm cảnh báo `FR-107` | `HTTP 200`, `source=AI_SERVICE`, `has_FR107=True` | 29,7 ms | **PASS** |
| `INT-XSVC-04` | **Audit Trail (`BUG-INT-02`, `NFR-SEC-09`):** Phủ `LOGIN_SUCCESS`/`LOGIN_FAILED` & 0 lộ MK | Đủ `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `EXPORT_REPORT`...; **`leaked_secret=False`** | 11,7 ms | **PASS (`BUG-INT-02` CLOSED)** |

---

## 3. KẾT QUẢ KIỂM THỬ GIAO DIỆN WEB LIVE LOCAL (3 VAI TRÒ)

Đã kiểm tra trực tiếp cả bằng trình duyệt tự động và đối chiếu thực tế trên màn hình desktop của QA:

- **Độ ổn định kỹ thuật:** **0 JS Console Errors**, **0 Failed Network Requests (`4xx`/`5xx`)** trên toàn bộ 28 màn hình thuộc 3 phiên đăng nhập.
- **Phiên 1 – Tenant 1 Minh Software (`0319002001`):**
  - Lời chào hiển thị chuẩn `Nguyễn Minh Tuấn`, khớp 100% số liệu API trên `/invoices` (26 mua vào gồm 3 cờ bất thường, 16 bán ra), `/tax-declarations` (2 tờ khai 2026 + Mẫu `01/GTGT`), `/documents` (**9 tài liệu** Hóa đơn/Thuế/Pháp lý trên 15 tệp — **đóng `BUG-INT-05`**), `/contracts` (8 HĐ, 5 tab lọc vừa khít — **đóng `BUG-INT-06`**), `/expenses` & `/cashflow-ledger` (**`+25.000.000 đ` thu / `-18.200.000 đ` chi**), `/bank-reconcile` (`+11.000.000 đ`), `/debt-reminders` (6 quá hạn `60.000.000 đ`), `/customers` (12), `/services` (7), `/quotes` (8), `/acceptances` (5), `/emails` (7 logs), `/audit-logs` (181+ dòng), `/profile` (hiển thị gọn gàng 1 dòng).
  - Các lỗi hiển thị/lệch contract còn mở được lập hồ sơ chi tiết tại `03_Bao_Cao_Loi_Tich_Hop_Va_Kien_Nghi_Tang_02.md`.
- **Phiên 2 – Tenant 2 Lan Creative Studio (`0319002002`) & Tenant 3 Hùng Digital Marketing (`0319002003`):**
  - Cô lập giao diện **100% (`AC-58`)**: Sidebar, lời chào (`Nguyễn Thị Lan`, `Trần Quốc Hùng`), khách hàng, hóa đơn và nhật ký hoàn toàn tách biệt, không rò dữ liệu Minh Software.
- **Phiên 3 – Super Admin (`/admin/login`, `admin`):**
  - Phân quyền giao diện **100% (`AC-59`)**: `/admin/companies` hiển thị đủ **20 doanh nghiệp**, tìm kiếm `"0319002002"` và `"Lan"` lọc chuẩn `1 doanh nghiệp`, không hiển thị sidebar nghiệp vụ doanh nghiệp.

---

## 4. HƯỚNG DẪN TÁI LẬP KIỂM THỬ TẦNG 2 v2 (REPRODUCIBILITY)

```powershell
# Chạy toàn bộ 76 API Integration & Multi-Tenant Security Tests (tự lưu raw_logs)
cd D:\DT_14\DT14-Zentech
.\ai_service\.venv\Scripts\python.exe .\scripts\qa_layer2_integration_test.py
```
