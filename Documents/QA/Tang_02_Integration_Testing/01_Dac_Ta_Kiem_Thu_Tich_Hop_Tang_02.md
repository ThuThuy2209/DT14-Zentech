# TÀI LIỆU ĐẶC TẢ KIỂM THỬ TÍCH HỢP & HỢP ĐỒNG API (TẦNG 2 – v2 MULTI-TENANT)
## DỰ ÁN DT14 – OPC SMARTOFFICE (HỌC KỲ DOANH NGHIỆP ZENTECH)

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Tầng kiểm thử** | **Tầng 2 (v2 – Multi-Tenant) – Kiểm thử Tích hợp, Hợp đồng API, Cô lập Dữ liệu & Web Live** |
| **Phụ trách** | **SV06 – Trà** *(QA / DevOps / Security)* |
| **Ngày thực hiện** | 01/01/2027 *(nâng cấp từ đợt 1 ngày 17/12/2026 sau khi hoàn thiện Multi-tenant, Thanh toán theo đợt, AI Tờ khai thuế, Mobile Sync & 2-tier Caddy Reverse Proxy)* |
| **Môi trường kiểm thử Local** | - **Frontend Web:** `http://localhost:3000` *(cổng `/login` cho doanh nghiệp & `/admin/login` cho Super Admin)*<br>- **Backend API (NestJS):** `http://localhost:8080/api/v1`<br>- **Swagger / OpenAPI Spec:** `http://localhost:8080/api/docs` & `/api/docs-json` (**163 endpoints / 125 paths / 24 Swagger tags**)<br>- **AI Service (FastAPI):** `http://localhost:5000` (`GET /health`)<br>- **PostgreSQL 16 (Docker):** `127.0.0.1:5433` (`opc_postgres`, 33 bảng Multi-tenant, 20 doanh nghiệp seed) |
| **Trạng thái mã nguồn GitHub** | `origin/develop` **`0c2d14a`** *(01/01/2027 — bao gồm PR `#154` 2-tier Caddy, PR `#155` Regex OCR PDF bảng biểu tiếng Việt, bảo mật `b10ae00`, CI/CD `852a068`)* |
| **Tài liệu căn cứ** | `Documents/Tài liệu đặc tả(SRS).docx` *(bản 28/12: `FR-01..153`, `BR-01..51`, `NFR-01..17`)*, `Documents/ERD – SƠ ĐỒ THỰC THỂ LIÊN KẾT(4).docx` *(33 bảng, Từ điển Enum 13.1, `AC-01..64`)*, `Documents/BRD.docx`, `Documents/USE CASE DESCRIPTION(2).docx`, `CONTRIBUTING.md`, `Documents/QA/01_Test_Plan.md` |

---

## 1. MỤC TIÊU & PHẠM VI KIỂM THỬ TẦNG 2 (v2)

Kiểm thử Tầng 2 phiên bản v2 xác minh tính liên thông thực tế giữa **4 thành phần kiến trúc** (`Frontend React SPA` ↔ `Backend NestJS API` ↔ `PostgreSQL 16` ↔ `AI Service FastAPI`) trên toàn bộ nâng cấp **Multi-tenant & Nghiệp vụ hoàn chỉnh**:

1. **Bảo mật, Xác thực & Chống Brute-force (`NFR-SEC-01..10`, `BR-51`):** Xác minh `JwtAuthGuard` chặn truy cập trái phép (`401`), **tái kiểm đóng `BUG-INT-01`** (OWASP HTTP Security Headers & ẩn `X-Powered-By`), khóa truy cập trực tiếp `/uploads/` và kiểm chứng `LoginRateLimitGuard` chặn brute-force bằng **`HTTP 429`**.
2. **Cô lập Multi-tenant & Phân quyền RBAC (`BR-42..45`, `AC-58..59`):**
   - Kiểm thử chống IDOR chéo doanh nghiệp giữa **Tenant 1 (Minh Software)** và **Tenant 2 (Lan Creative Studio)** trên Khách hàng, Dịch vụ, Tài liệu (`/documents/:id/download`), Hóa đơn mua/bán, Hợp đồng, Chi phí, Phê duyệt và Nhật ký hoạt động.
   - Kiểm thử phân quyền mặc định từ chối (`COMPANY_ADMIN` bị chặn `403` khỏi `/admin/*`; `SUPER_ADMIN` xem đủ **20 doanh nghiệp** và bị chặn `403` khỏi API nghiệp vụ doanh nghiệp).
   - Kiểm thử phạm vi duy nhất theo `company_id` (`BR-45`) và chống giả mạo `companyId` từ client body (`BR-42`).
3. **Hợp đồng Đọc 25 Controllers & Hiệu năng (`NFR-PER-01`):** Đối chiếu **163 endpoints / 24 Swagger tags**, xác minh 39 API đọc trọng tâm trả `HTTP 200`, đúng chuẩn `{ success: true, message, data }` và phản hồi **`≤ 3.000ms`**.
4. **Vòng đời CRUD, File, Tờ khai Thuế `01/GTGT` & Xuất Excel (`FR-137..141`, `BR-48`):** Thực thi vòng đời tạo → trùng (`409`) → cập nhật → xóa → xác nhận `404` trên DB thật (tự dọn sạch dữ liệu test), kiểm thử Preview `01/GTGT` kèm **chỉ tiêu `[22]`**, xuất file Excel `.xlsx` và **tái kiểm contract FE↔BE (`BUG-INT-03`, `BUG-INT-04`)**.
5. **Negative / Boundary & Regression Bugs:** Tái kiểm toàn bộ quy tắc đầu vào và các bug cũ (`#46`, `#47`, `#55`, `#57`, `#62`, `#63`, `#66`, `BR-31`, `BR-51`, bất biến `ACTIVITY_LOGS`).
6. **Liên thông Đa dịch vụ & Audit Trail (`BR-21`, `FR-107`, `FR-124..126`, `AC-37`, `AC-64`):** Kiểm chứng Approval Gate chặn gửi email khi chưa duyệt, luồng `Backend ↔ AI Service` thật (`Weekly Summary`, `AI Chat + FR-107`) và **tái kiểm đóng `BUG-INT-02`** (nhật ký `LOGIN_SUCCESS`/`LOGIN_FAILED`, không lộ mật khẩu theo `NFR-SEC-09`).
7. **Kiểm thử Giao diện Web Live Local trên 3 vai trò (`WEB-01..24`):** Duyệt toàn bộ 22 màn hình Tenant 1, 4 màn hình cô lập Tenant 2 và cổng Super Admin `/admin/companies`; theo dõi 0 JS Console Errors, 0 HTTP `4xx/5xx` và đối chiếu khớp số liệu FE↔BE.

---

## 2. KIẾN TRÚC PHỦ KIỂM THỬ TẦNG 2 v2 (76 API INTEGRATION TESTS + 3 PHIÊN WEB LIVE)

| Nhóm kiểm thử | Mã nhóm | Số lượng | Mục tiêu xác minh chính |
| :--- | :---: | :-: | :--- |
| **Nhóm 1: Bảo mật, Xác thực & Chống Brute-force** | `INT-SEC-01..09` | **9** | Health BE+AI, Swagger 163 endpoints, Global JWT Guard (`401`), Invalid JWT, OWASP Headers (`BUG-INT-01`), chặn `/uploads/`, login sai/đúng 3 vai trò, Brute-force Guard (`429`). |
| **Nhóm 2: Cô lập Multi-tenant & RBAC** | `INT-MT-01..08` | **8** | RBAC `COMPANY_ADMIN` vs `SUPER_ADMIN` (`403`), đủ 20 DN, chống IDOR KH/DV/File+Download/Chứng từ seed/Activity Logs, Unique scope `BR-45`, chống giả mạo `companyId` body `BR-42`. |
| **Nhóm 3: Hợp đồng Đọc 25 Controllers & Hiệu năng** | `INT-MOD-01..39` | **39** | 37 API đọc của `COMPANY_ADMIN` + 2 API đọc của `SUPER_ADMIN` (`/admin/companies`, `/admin/overview`), kiểm tra chuẩn JSON & ngưỡng `≤ 3.000ms`. |
| **Nhóm 4: Vòng đời CRUD, File, Thuế & Contract** | `INT-CRUD-01..06` | **6** | Customers CRUD, Services CRUD, Documents Upload/Download/401, Tax `01/GTGT` Preview kèm chỉ tiêu `[22]`, Excel Export `.xlsx`, kiểm tra contract `BUG-INT-03` & `BUG-INT-04`. |
| **Nhóm 5: Negative / Boundary & Regression Bugs** | `INT-NEG-01..10` | **10** | Validate `#46/#47`, giá âm, Quote `#57/#63`, Sales Invoice `#62/#66`, Upload `.txt`/giả MIME `#55`, Bank Statement `.txt`, `404` non-existent IDs, bất biến `ACTIVITY_LOGS`. |
| **Nhóm 6: Liên thông Đa dịch vụ & Audit Trail** | `INT-XSVC-01..04` | **4** | Approval Gate (`400` trên bản ghi `REJECTED`), `BE ↔ AI` Weekly Summary (`AC-64`), `BE ↔ AI` Chat + `FR-107`, Audit Trail `LOGIN_SUCCESS`/`LOGIN_FAILED` + không lộ MK (`BUG-INT-02`). |
| **Nhóm 7: Giao diện Web Live Local (3 vai trò)** | `WEB-T1`, `WEB-T2`, `WEB-ADM` | **22 + 4 + 2 màn hình** | Kiểm tra trực quan, JS Console, Network `4xx/5xx`, cô lập UI giữa các tenant, phân quyền cổng `/admin` và tái kiểm toàn bộ lỗi hiển thị đợt 1. |

---

## 3. TÀI KHOẢN & ĐỒNG BỘ MÃ NGUỒN TRƯỚC KHI CHẠY TẦNG 2 v2

### 3.1. Tài khoản kiểm thử (từ `backend/prisma/seeds/01-users-company.seed.ts`)
- **Tenant 1 (Chính – Minh Software):** MST `0319002001` / `Minh@2026` (`companyId = 1`, `COMPANY_ADMIN`)
- **Tenant 2 (Đối chứng cô lập – Lan Creative Studio):** MST `0319002002` / `Lan@2026` (`companyId = 2`, `COMPANY_ADMIN`)
- **Tenant 3 (Đối chứng bổ sung Web – Hùng Digital Marketing):** MST `0319002003` / `Hung@2026` (`companyId = 3`, `COMPANY_ADMIN`)
- **Super Admin (Cổng `/admin/login`):** `admin` / `Admin@123` (`role = SUPER_ADMIN`, `companyId = null`)

### 3.2. Trạng thái đồng bộ GitHub (ngày 01/01/2027)

| Nhánh GitHub | Commit mới nhất | Nội dung chính | Trạng thái |
| :--- | :---: | :--- | :---: |
| `origin/develop` | `0c2d14a` | Hoàn thiện Multi-tenant 20 DN, Thanh toán theo đợt, Tax AI Agent + chỉ tiêu `[22]`, Mobile Sync (`#152`, `#153`), 2-tier Caddy Reverse Proxy (`#154`), OCR PDF bảng biểu tiếng Việt (`#155`), Bảo mật (`b10ae00`), CI/CD (`852a068`) | **Đã đồng bộ & dùng làm chuẩn test Tầng 2 v2** |
| `origin/main` | `fccfa5f` | Bản phát hành trước đó (22/12) — đang sau `develop` 120 commits | Chờ chốt bug Major rồi merge release |
| `origin/fix/remove-minh-software-hardcode` | `2734956` | Sửa `<title>` trong `frontend/index.html` (`BUG-INT-10`) và bổ sung script `db:seed:core` | Đã có nhánh fix trên GitHub, **chưa merge vào `develop`** |
| `test/qa-regression-multitenant` (local QA) | `0c2d14a` + working tree | Port đủ 5 file Unit Test Multi-tenant (243 BE tests + 26 AI tests PASS), script tự động `scripts/qa_layer2_integration_test.py` & bộ báo cáo Tầng 2 v2 | Đang hoàn thiện để mở PR |
