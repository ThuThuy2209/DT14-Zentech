# BÁO CÁO NGHIỆM THU HẠ TẦNG DEVOPS & KIỂM THỬ MVP NGHIỆP VỤ LÕI (TUẦN 4–6)
## DỰ ÁN DT14 – OPC SMARTOFFICE (HỌC KỲ DOANH NGHIỆP ZENTECH)

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Giai đoạn** | **Giai đoạn 3 (Tuần 4–6) – MVP Nghiệp vụ lõi & Hạ tầng DevOps / CI-CD** |
| **Phụ trách** | **SV06 – Trà** *(QA / DevOps / Security)* |
| **Phạm vi bàn giao** | 1. Hạ tầng **Docker Compose** (4 dịch vụ: PostgreSQL, Backend, Frontend, AI Service) & 3 `Dockerfile`<br>2. Chuẩn hóa 4 file **`.env.example`** (tách biệt hoàn toàn bí mật khỏi Git)<br>3. Thiết lập **GitHub Actions CI/CD** (`.github/workflows/ci.yml` – 4 job tự động)<br>4. Kiểm thử tự động toàn diện **MVP Nghiệp vụ lõi: Auth / Công ty, Khách hàng, Dịch vụ** (`UC 9.1` → `UC 9.3`) |
| **Minh chứng Git / PR** | PR `#6`, `#8`, `#11`, `#14`, `#15` (Docker & Backend Setup); nhánh `feat/ci-cd-pipeline` (`06d582d`); nhánh `feat/security-and-audit-logs` (`3cf41ba`); nhánh `docs/qa-test-plan-and-reports` (`e2aef04`); nhánh `test/tang-1-unit-testing` |

---

## 1. NGHIỆM THU HẠ TẦNG DOCKER COMPOSE, DOCKERFILE & `.env.example`

### 1.1. Kiến trúc 4 dịch vụ Docker (`docker-compose.yml` & `docker-compose.dev.yml`)

| Dịch vụ | Container | Dockerfile / Image | Cổng Host → Container | Health Check & An toàn mạng | Trạng thái kiểm tra |
| :--- | :--- | :--- | :---: | :--- | :---: |
| **PostgreSQL 16** | `opc_postgres` | `postgres:16.10-alpine` | `127.0.0.1:5433 → 5432` | `pg_isready` (5s/10 retries), volume `opc_postgres_data`, TZ=UTC | **Hợp lệ (YAML OK)** |
| **Backend (NestJS)** | `opc_backend` | `backend/Dockerfile` *(2-stage Node 22 Alpine)* | `127.0.0.1:8080 → 8080` | `fetch('http://127.0.0.1:8080/api/v1')` (10s), volume `opc_backend_uploads`, chờ `postgres: service_healthy` | **Hợp lệ (Build OK)** |
| **Frontend (React)** | `opc_frontend` | `frontend/Dockerfile` *(Node 20 build → Nginx Alpine)* | `127.0.0.1:3000 → 3000` | Nginx SPA fallback (`try_files $uri $uri/ /index.html`), chờ `backend: service_healthy` | **Hợp lệ (YAML OK)** |
| **AI Service (FastAPI)** | `opc_ai_service` | `ai_service/Dockerfile` *(Python 3.10-slim + OpenCV/OCR deps)* | `127.0.0.1:5000 → 5000` | `urllib.request.urlopen('http://127.0.0.1:5000/health')` (15s), không nối trực tiếp DB/SMTP | **Hợp lệ (YAML OK)** |

- **Bảo vệ hạ tầng:** Tất cả cổng dịch vụ trong `docker-compose.yml` đều bind giới hạn `127.0.0.1` (tránh mở thẳng ra LAN/Internet ngoài ý muốn), dùng mạng nội bộ `opc_smartoffice_network` và `restart: unless-stopped`.

### 1.2. Chuẩn hóa biến môi trường `.env.example` & Quét bí mật Git

| File mẫu | Biến môi trường cốt lõi | Trạng thái |
| :--- | :--- | :---: |
| `.env.example` (Root) | `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD` | **Đạt** |
| `backend/.env.example` | `NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET`, `AI_SERVICE_URL`, `CORS_ORIGINS`, `SMTP_*` | **Đạt** |
| `frontend/.env.example` | `VITE_PORT`, `VITE_API_URL` | **Đạt** |
| `ai_service/.env.example` | `PORT`, `GEMINI_API_KEY`, `DEFAULT_LLM_MODEL`, `USE_MOCK_AI`, `COMPANY_TAX_ID`, `COMPANY_NAME`, `OVERDUE_DAYS_THRESHOLD` | **Đạt** |

- **Kết quả quét bí mật Git (`git ls-files` regex `.env`):** **0 file `.env` nhạy cảm** bị commit lên kho lưu trữ Git (`.gitignore` đã khóa `.env`, `backups/`, `*.dump`).

---

## 2. NGHIỆM THU PIPELINE GITHUB ACTIONS CI/CD (`.github/workflows/ci.yml`)

Pipeline được định nghĩa trên nhánh `feat/ci-cd-pipeline` (`06d582d`), tự động kích hoạt khi `push` hoặc `pull_request` vào `develop` / `main` và hỗ trợ `workflow_dispatch`:

| Job CI | Môi trường | Các bước kiểm soát chất lượng tự động | Mục tiêu chặn lỗi |
| :--- | :--- | :--- | :--- |
| **`backend`** | Ubuntu + Node 22 | `npm ci` → `npx prisma generate` → `npm run lint` (`oxlint`) → `npm test` (Vitest) → `npm run build` | Chặn lỗi lint, lỗi logic tài chính/bảo mật, lỗi build TypeScript |
| **`frontend`** | Ubuntu + Node 20 | `npm ci` → `npm run build` (`tsc -b && vite build`) → `npm run lint` (ESLint advisory) | Chặn lỗi biên dịch TypeScript & bundle Vite |
| **`ai-service`** | Ubuntu + Python 3.11 | Cài lightweight CI requirements (lọc `paddleocr`/`paddlepaddle`) → `pytest -v` (`GEMINI_API_KEY=""`) | Kiểm chứng API Contract JSON & negative file security không phụ thuộc quota LLM |
| **`security-and-devops`** | Ubuntu | Quét Git chặn file `.env` (hard fail) → `docker compose config --quiet` cho cả 2 file compose → `npm audit --omit=dev --audit-level=high` | Chặn rò rỉ bí mật `.env` & lỗi cú pháp Docker Compose |

---

## 3. KẾT QUẢ KIỂM THỬ MVP NGHIỆP VỤ LÕI: AUTH / KHÁCH HÀNG / DỊCH VỤ

### 3.1. Tổng hợp kết quả thực thi tự động (Chạy thực tế ngày 15/12/2026)

| Hạng mục kiểm thử | Lệnh thực thi | Kết quả | Độ phủ (Coverage – MVP lõi) | Trạng thái |
| :--- | :--- | :---: | :---: | :---: |
| **Auth & Công ty (`UC 9.1`, `UC 9.2`)** | `vitest run src/modules/auth/auth.service.spec.ts` | **11/11 PASS** | `auth.service.ts`: **84,48% Stmts / 87,50% Funcs / 85,96% Lines**<br>`update-company.dto.ts`: **100% Lines** | **PASS 100%** |
| **Khách hàng (`UC 9.3`, `AC-SAL-01`)** | `vitest run src/modules/customers/customers.service.spec.ts` | **10/10 PASS** | `customers.service.ts`: **100% Stmts / 100% Funcs / 100% Lines**<br>`create-customer.dto.ts`: **100% Lines** | **PASS 100%** |
| **Danh mục Dịch vụ (`UC 9.3`, `FR-10..11`)** | `vitest run src/modules/services/services.service.spec.ts` | **10/10 PASS** | `services.service.ts`: **94,11% Stmts / 100% Funcs / 94,11% Lines**<br>`create-service.dto.ts` & `update-service-price.dto.ts`: **100% Lines** | **PASS 100%** |
| **Toàn bộ Backend Unit Test Suite** | `npm test` (20 files) | **106/106 PASS** (5,38s) | Toàn bộ Tầng 1 + MVP lõi | **PASS 100%** |
| **Backend Static Lint & Build** | `npm run lint` + `npm run build` | **0 errors** (193 files) & Build thành công | — | **PASS** |
| **AI Service Offline Pytest Suite** | `GEMINI_API_KEY="" pytest -v` | **11/11 PASS** (1,70s) | — | **PASS 100%** |

### 3.2. Chi tiết 31 Test Cases đã kiểm chứng cho MVP lõi (Auth / Khách hàng / Dịch vụ)

#### A. Phân hệ Auth & Thông tin Doanh nghiệp (`auth.service.spec.ts` – 11 tests)
1. Đăng nhập sai mật khẩu → trả `401 Unauthorized`, ghi `LOGIN_FAILED`, **tuyệt đối không lưu mật khẩu vào log** (`NFR-SEC-09`).
2. Đăng nhập thành công → cấp JWT token hợp lệ và ghi `LOGIN_SUCCESS`.
3. Đăng nhập tài khoản không tồn tại → trả `401 Unauthorized`, ghi `LOGIN_FAILED` (`userId=null`), không lộ mật khẩu.
4. Đăng nhập tài khoản bị khóa (`INACTIVE`) → trả `401 Unauthorized`, ghi `LOGIN_FAILED` kèm lý do trạng thái.
5. Đăng xuất (`logout`) → ghi nhật ký `LOGOUT`.
6. Xem hồ sơ tài khoản không tồn tại (`getProfile`) → trả `401`; xem hồ sơ công ty khi chưa khởi tạo (`getCompany`) → trả `404`.
7. Đổi mật khẩu thành công → lưu `passwordHash` dạng **`bcrypt`** (xác minh `bcrypt.compare === true`), ghi `CHANGE_PASSWORD` không chứa mật khẩu cũ/mới.
8. Đổi mật khẩu sai mật khẩu hiện tại → trả `400 BadRequestException`, không cập nhật DB.
9. Đổi mật khẩu mới trùng mật khẩu hiện tại → trả `400 BadRequestException`.
10. Cập nhật thông tin doanh nghiệp (`updateCompany`) → ghi `UPDATE_COMPANY` kèm giá trị trước → sau (`TC-03`).
11. Kiểm thử **`UpdateCompanyDto` (`#48`)** → chặn đồng loạt 6 trường sai định dạng (`companyName`, `taxCode`, `address`, `email`, `phone`, `representative`) và chấp nhận hồ sơ Minh Software (`0319002001`).

#### B. Phân hệ Khách hàng (`customers.service.spec.ts` – 10 tests)
1. `TC-CUS-01`: Tạo mới khách hàng hợp lệ → trim chuỗi, mặc định `status = 'ACTIVE'`, ghi `CREATE_CUSTOMER`.
2. `TC-CUS-02`: Tạo mới khách hàng trùng MST → trả `409 ConflictException`, không ghi DB.
3. `TC-CUS-03`: Tìm kiếm đa trường (`customerName`, `taxCode`, `phone`, `email`, `contactPerson`), lọc `status` và phân trang (`totalPages`).
4. `TC-CUS-04`: Xem chi tiết khách hàng không tồn tại → trả `404 NotFoundException`.
5. `TC-CUS-05`: Cập nhật khách hàng hợp lệ → lưu DB và ghi `UPDATE_CUSTOMER`.
6. `TC-CUS-06`: Cập nhật MST trùng khách hàng khác → trả `409 ConflictException`.
7. `TC-CUS-07`: Xóa khách hàng **đã có giao dịch** (báo giá/hợp đồng/hóa đơn) → **tự động xóa mềm `INACTIVE`**, không gọi `delete()`, ghi `DEACTIVATE_CUSTOMER`.
8. `TC-CUS-08`: Xóa khách hàng **chưa có giao dịch** → xóa cứng và ghi `DELETE_CUSTOMER`.
9. `TC-CUS-09` (**Negative `#46`, `#47`**): `CreateCustomerDto` chặn tên chứa ký tự đặc biệt/dấu phẩy, MST sai (`12345`), địa chỉ quá ngắn, email sai, SĐT chứa chữ, người liên hệ chứa số và `status` ngoài `ACTIVE|INACTIVE`.
10. `TC-CUS-10` (**Positive**): `CreateCustomerDto` chấp nhận khách hàng tiếng Việt hợp lệ với MST 13 số (`0319002001-001`) và SĐT `+84`.

#### C. Phân hệ Danh mục Dịch vụ (`services.service.spec.ts` – 10 tests)
1. `TC-SVC-01`: Tạo dịch vụ mới hợp lệ → mặc định `unit = 'Gói'`, `status = 'ACTIVE'`, ghi `CREATE_SERVICE`.
2. `TC-SVC-02`: Tạo dịch vụ trùng tên không phân biệt hoa/thường → trả `409 ConflictException`.
3. `TC-SVC-03`: Tìm kiếm và phân trang danh mục dịch vụ theo trạng thái & từ khóa.
4. `TC-SVC-04`: Xem chi tiết dịch vụ không tồn tại → trả `404 NotFoundException`.
5. `TC-SVC-05`: Cập nhật tên dịch vụ trùng với dịch vụ khác → trả `409 ConflictException`.
6. `TC-SVC-06`: Cập nhật đơn giá (`updatePrice`) → lưu đơn giá mới và ghi `UPDATE_SERVICE_PRICE` kèm `giá cũ -> giá mới`.
7. `TC-SVC-07`: Chuyển trạng thái ngừng kinh doanh (`ACTIVE -> INACTIVE`) → ghi `TOGGLE_SERVICE_STATUS`.
8. `TC-SVC-08`: Xóa dịch vụ **đã dùng trong báo giá** → **tự động xóa mềm `INACTIVE`**, bảo toàn dữ liệu báo giá, ghi `DEACTIVATE_SERVICE`.
9. `TC-SVC-09`: Xóa dịch vụ **chưa dùng trong báo giá** → xóa cứng và ghi `DELETE_SERVICE`.
10. `TC-SVC-10` (**DTO Validation**): `CreateServiceDto` & `UpdateServicePriceDto` chặn đơn giá âm (`< 0`), tên dịch vụ rỗng/ký tự lạ, đơn vị tính chứa ký tự đặc biệt, `status` không hợp lệ; chấp nhận đơn giá `0` và tên dịch vụ tiếng Việt hợp lệ.
