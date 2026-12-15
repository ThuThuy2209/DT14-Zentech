# THREAT MODEL (STRIDE) & YÊU CẦU BẢO MẬT OWASP ASVS
## DỰ ÁN DT14 – OPC SMARTOFFICE (HỌC KỲ DOANH NGHIỆP ZENTECH)

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Giai đoạn** | **Giai đoạn 2 (Tuần 2–3) – Thiết kế Bảo mật & Kiểm soát dữ liệu tài chính** |
| **Phụ trách** | **SV06 – Trà** *(QA / DevOps / Security)* |
| **Chuẩn tham chiếu** | **STRIDE Threat Modeling**, **OWASP ASVS v4.0.3 (Level 1 & Level 2 Financial)**, `BRD.docx` (`NFR-SEC-01..10`, `AC-CTL-01..06`), `SRS.docx` (`FR-124..126`, `NFR-13`) |
| **Phạm vi mô hình hóa** | Toàn bộ hệ thống 4 dịch vụ (`Frontend React/Nginx`, `Backend NestJS`, `AI Service FastAPI`, `PostgreSQL 16`), kho chứng từ `backend_uploads`, dịch vụ ngoài (`Gemini API`, `SMTP Server`), và pipeline `GitHub Actions CI/CD`. |

---

## 1. TÀI SẢN CẦN BẢO VỆ (ASSETS) & TÁC NHÂN ĐE DỌA (THREAT ACTORS)

### 1.1. Danh mục tài sản trọng yếu (Critical Assets)

| Mã tài sản | Tên tài sản | Mức độ nhạy cảm | Hậu quả nếu bị xâm phạm (CIA Impact) |
| :---: | :--- | :---: | :--- |
| **AST-01** | Thông tin xác thực (`users.password_hash`, `JWT_SECRET`, Access Token) | **Rất cao** | Chiếm quyền chủ doanh nghiệp, truy cập toàn bộ dữ liệu tài chính & phê duyệt giả mạo. |
| **AST-02** | Chứng từ tài chính & hóa đơn PDF/ảnh (`/app/uploads/documents`, `/uploads/mock_invoices`) | **Rất cao** | Lộ hóa đơn GTGT, MST, hợp đồng, thông tin khách hàng/nhà cung cấp ra ngoài Internet. |
| **AST-03** | Dữ liệu tài chính & thuế (Hóa đơn mua/bán, Công nợ, Sao kê ngân hàng, Bản nháp 01/GTGT) | **Rất cao** | Sai lệch doanh thu/chi phí/thuế phải nộp, gây thiệt hại tài chính và pháp lý cho DN. |
| **AST-04** | Luồng Phê duyệt Human-in-the-Loop (`APPROVAL_REQUESTS`, `EMAIL_LOGS`) | **Rất cao** | AI hoặc kẻ tấn công tự gửi email nhắc nợ sai/giả mạo, hoặc tự ghi sổ không có sự đồng ý của chủ DN. |
| **AST-05** | Nhật ký thao tác bất biến (`ACTIVITY_LOGS`) | **Cao** | Mất dấu vết truy xuất (non-repudiation) hoặc rò rỉ mật khẩu/token/chuỗi kết nối DB vào log. |
| **AST-06** | Bí mật hạ tầng (`.env`, `DATABASE_URL`, `SMTP_PASS`, `GEMINI_API_KEY`, file backup `.dump`) | **Rất cao** | Lộ toàn bộ CSDL, chiếm dụng quota AI hoặc gửi email spam từ tên miền doanh nghiệp. |

### 1.2. Tác nhân đe dọa (Threat Actors)
1. **Kẻ tấn công bên ngoài chưa xác thực (External Unauthenticated Attacker):** Dò mật khẩu (brute-force), quét URL `/uploads/` công khai, khai thác Path Traversal hoặc thiếu xác thực trên endpoint API.
2. **Tệp chứng từ / Sao kê độc hại (Malicious File / Data Source):** Hóa đơn PDF giả mạo đuôi (`.txt` đổi thành `.pdf`), tệp thực thi `.exe`/`.sh`/`.js`, PDF hỏng gây crash, hoặc hóa đơn chứa nội dung Prompt Injection nhằm đánh lừa LLM/AI.
3. **Lỗi tự động hóa / AI không kiểm soát (Uncontrolled AI / Logic Bypass):** AI tạo đề xuất sai hoặc client gọi tắt API gửi email / ghi sổ bỏ qua trạng thái phê duyệt `APPROVED`.
4. **Rò rỉ vô ý trong quá trình phát triển & vận hành (Developer / Ops Mistake):** Commit nhầm file `.env` lên Git, log nguyên mật khẩu/JWT ra console/DB, hoặc mất dữ liệu khi sự cố container/DB.

---

## 2. SƠ ĐỒ LUỒNG DỮ LIỆU & RANH GIỚI TIN CẬY (DFD & TRUST BOUNDARIES)

```mermaid
flowchart LR
    User["Chủ doanh nghiệp<br/>(Web Browser / Mobile)"]
    subgraph TB1["Trust Boundary 1: Mạng Client / Presentation"]
        FE["opc_frontend<br/>React 19 + Nginx :3000"]
    end
    subgraph TB2["Trust Boundary 2: Application & Security Perimeter (opc_network)"]
        BE["opc_backend<br/>NestJS API :8080<br/>JwtAuthGuard + RateLimit + OWASP Headers"]
        AI["opc_ai_service<br/>FastAPI OCR/Agent :5000"]
    end
    subgraph TB3["Trust Boundary 3: Data Persistence"]
        DB[("opc_postgres<br/>PostgreSQL 16 :5432")]
        FS[("Volume backend_uploads<br/>Chứng từ PDF/Ảnh")]
    end
    subgraph TB4["Trust Boundary 4: External Services"]
        SMTP["SMTP Mail Server"]
        LLM["Google Gemini API"]
    end

    User -->|"HTTPS/HTTP + Bearer JWT"| FE
    FE -->|"REST JSON /api/v1"| BE
    BE -->|"Prisma ORM (Parameterized)"| DB
    BE -->|"Authenticated Download + Path Check"| FS
    BE -->|"Internal HTTP (opc_network)"| AI
    BE -->|"TLS SMTP (Chỉ sau APPROVED)"| SMTP
    AI -->|"HTTPS API Key (Optional Fallback)"| LLM
```

**4 Ranh giới tin cậy (Trust Boundaries) cần kiểm soát cứng:**
- **TB1 → TB2 (`Client → Backend API`):** Mọi request (trừ `GET /api/v1` và `POST /api/v1/auth/login`) bắt buộc đi qua `JwtAuthGuard`, `ValidationPipe(whitelist: true)`, `securityHeadersMiddleware`, `CORS_ORIGINS` và `LoginRateLimitGuard`.
- **TB2 → TB3 (`Backend → PostgreSQL & File Storage`):** Không mở static `/uploads/`; tải file bắt buộc qua `GET /api/v1/documents/:id/download` có `resolveUploadPath` chống Path Traversal; truy vấn SQL hoàn toàn qua Prisma ORM (chống SQL Injection); sao lưu có kiểm tra SHA-256.
- **TB2 Nội bộ (`Backend ↔ AI Service`):** `ai_service` chỉ trả về đề xuất ở trạng thái `DRAFT/PENDING`, tuyệt đối không có quyền kết nối trực tiếp vào `PostgreSQL` hoặc `SMTP Server`.
- **TB2 → TB4 (`Backend/AI → External SMTP & Gemini`):** Backend chỉ gọi `SmtpMailerService` khi `ApprovalRequest.status === 'APPROVED'` và người nhận không bị thay đổi; mọi lỗi kết nối ngoài đều được lọc bí mật qua `sanitizeSensitiveText` trước khi ghi `INTEGRATION_ERROR_*` (`FR-126`).

---

## 3. PHÂN TÍCH MỐI ĐE DỌA THEO MÔ HÌNH STRIDE (14 THREAT SCENARIOS)

| Mã Threat | Nhóm STRIDE | Mối đe dọa cụ thể trong DT14 | Tài sản | Mức rủi ro | Biện pháp kiểm soát đã triển khai trong mã nguồn | Kiểm chứng (Verification) |
| :---: | :---: | :--- | :---: | :---: | :--- | :--- |
| **THR-01** | **S** (Spoofing) | Dò mật khẩu (Brute-force / Credential Stuffing) vào `POST /api/v1/auth/login` | AST-01 | **Cao** | `LoginRateLimitGuard` giới hạn tối đa 10 lần thử / 15 phút theo cặp `(IP + tài khoản)`, vượt ngưỡng trả `HTTP 429`. | `login-rate-limit.guard.spec.ts` (PASS) |
| **THR-02** | **S** (Spoofing) | Giả mạo danh tính gọi API nghiệp vụ khi chưa đăng nhập hoặc dùng JWT giả/hết hạn | AST-01, AST-03 | **Rất cao** | `JwtAuthGuard` đăng ký toàn cục (`app.useGlobalGuards` trong `main.ts`), chỉ mở `@Public()` cho `/api/v1` và `/auth/login`. | `main.ts` audit + Swagger Auth test |
| **THR-03** | **T** (Tampering) | Sửa nội dung hoặc đổi địa chỉ người nhận email **sau khi** chủ DN đã bấm Phê duyệt (`APPROVED`) | AST-04 | **Rất cao** | `ApprovalsService`: mọi chỉnh sửa tiêu đề/nội dung sau khi duyệt tự động reset trạng thái về `PENDING`; chặn đổi người nhận. | `approvals.service.spec.ts` (PASS) |
| **THR-04** | **T** (Tampering) | Gửi payload thao túng công thức tài chính (`subtotal + tax ≠ total`, chiết khấu > thành tiền, thanh toán vượt dư nợ) | AST-03 | **Cao** | `ValidationPipe({ whitelist: true, transform: true })` + validate nghiệp vụ cứng tại `QuotesService`, `SalesInvoicesService`, `ReceivablesService`, `TaxCalculatorUtil`. | `quotes.service.spec.ts`, `sales-invoices.service.spec.ts`, `receivables.service.spec.ts`, `tax-calculator.util.spec.ts` |
| **THR-05** | **T** (Tampering) | Prompt Injection / AI tự sinh số liệu sai (Hallucination) từ hóa đơn hoặc câu hỏi pháp lý | AST-03, AST-04 | **Cao** | `ai_service` tách biệt khỏi DB/SMTP; mọi đề xuất giữ trạng thái `DRAFT/PENDING`; đính kèm bắt buộc `disclaimer` (`FR-107`) và `audit_explanation`. | `test_security_and_anomaly.py` (PASS) |
| **THR-06** | **R** (Repudiation) | Người dùng phủ nhận thao tác tài chính quan trọng (sửa công ty, xóa khách hàng, sửa đơn giá, phê duyệt/từ chối, xuất báo cáo) | AST-05 | **Cao** | Phủ `ACTIVITY_LOGS` trên toàn bộ thao tác quan trọng (Auth, Company, Customers, Services, Quotes, Invoices, Approvals, Reports, Errors) và **không có API sửa/xóa log**. | `auth.service.spec.ts`, `customers.service.spec.ts`, `services.service.spec.ts`, `activity-logs.service.spec.ts` |
| **THR-07** | **I** (Info Disclosure) | Truy cập trực tiếp chứng từ nhạy cảm qua URL tĩnh `/uploads/documents/*.pdf` không cần đăng nhập | AST-02 | **Rất cao** | Đã gỡ hoàn toàn static serving `/uploads/` trong `main.ts`; bắt buộc tải qua `GET /api/v1/documents/:id/download` có `JwtAuthGuard`. | `main.ts` audit + `multer.config.spec.ts` |
| **THR-08** | **I** (Info Disclosure) | Khai thác Path Traversal (`../../.env`) khi tải tệp chứng từ | AST-02, AST-06 | **Rất cao** | Hàm `resolveUploadPath` chuẩn hóa đường dẫn tuyệt đối và từ chối mọi đường dẫn thoát ra khỏi thư mục gốc `uploads`. | `multer.config.spec.ts` (PASS) |
| **THR-09** | **I** (Info Disclosure) | Rò rỉ mật khẩu người dùng, Bearer JWT, `DATABASE_URL` hoặc `SMTP_PASS` vào log lỗi/Docker logs/`activity_logs` | AST-01, AST-05, AST-06 | **Cao** | `sanitizeSensitiveText` & `sanitizeSensitiveObject` tự động ẩn toàn bộ bí mật trước khi lưu log (`ActivityLogsService`, `AllExceptionsFilter`); mật khẩu băm `bcrypt`. | `security-sanitize.util.spec.ts`, `auth.service.spec.ts`, `activity-logs.service.spec.ts` |
| **THR-10** | **I** (Info Disclosure) | Lộ file `.env`, API key hoặc file sao lưu `.dump` khi push lên GitHub | AST-06 | **Rất cao** | `.gitignore` loại trừ `.env`, `backups/`, `*.dump`; job `security-and-devops` trong `.github/workflows/ci.yml` tự động quét Git và fail build nếu phát hiện `.env` bị track. | `.github/workflows/ci.yml` + `.gitignore` |
| **THR-11** | **I** (Info Disclosure) | Lộ dữ liệu nhạy cảm qua trình duyệt cache, Clickjacking, MIME sniffing hoặc lộ header `X-Powered-By` | AST-02, AST-03 | **Trung bình** | `app.disable('x-powered-by')` + `securityHeadersMiddleware` gắn `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cache-Control: no-store` trên `/api/v1`, `HSTS` trên production. | `security-headers.middleware.spec.ts` (PASS) |
| **THR-12** | **D** (Denial of Service) | Upload file thực thi độc hại (`.exe`, `.sh`, `.js`), file giả mạo MIME, PDF hỏng, file 0 byte hoặc file dung lượng quá lớn gây sập dịch vụ OCR/Backend | AST-02, AST-03 | **Cao** | Kiểm tra kép extension + MIME type + giới hạn 15MB ở `Multer`; `ai_service` bắt lỗi an toàn trả `HTTP 400` (`ERR_INVALID_FILE_TYPE`, `ERR_PARSING_FAILED`, `ERR_EMPTY_FILE`). | `purchase-invoices.service.spec.ts`, `multer.config.spec.ts`, `test_security_and_anomaly.py` |
| **THR-13** | **D** (Denial of Service) | Dịch vụ ngoài (`ai_service` hoặc `SMTP`) mất kết nối / sập làm treo toàn hệ thống hoặc mất dữ liệu CSDL | AST-03 | **Cao** | Xử lý ngoại lệ không crash + ghi `INTEGRATION_ERROR_*` (`FR-126`); Docker healthcheck + `restart: unless-stopped`; quy trình `scripts/db-backup.*` & `db-restore.*` kiểm tra SHA-256. | `approvals.service.spec.ts`, `activity-logs.service.spec.ts`, `docker-compose.yml` |
| **THR-14** | **E** (Elevation of Privilege) | Bỏ qua cổng phê duyệt (`Approval Gate Bypass`): gọi trực tiếp API gửi email nhắc nợ hoặc chốt tờ khai khi trạng thái là `PENDING`/`REJECTED` | AST-04 | **Rất cao** | Backend kiểm tra bắt buộc `status === 'APPROVED'` trước khi gọi SMTP; tài khoản `INACTIVE` bị từ chối đăng nhập; không có endpoint tự nộp tờ khai thuế. | `approvals.service.spec.ts`, `auth.service.spec.ts`, `tax-calculator.util.spec.ts` |

---

## 4. MA TRẬN YÊU CẦU & KIỂM CHỨNG BẢO MẬT OWASP ASVS v4.0.3 (LEVEL 1 & LEVEL 2)

Bảng dưới đây ánh xạ chuẩn **OWASP Application Security Verification Standard (ASVS) v4.0.3** với **10 yêu cầu bảo mật BRD (`NFR-SEC-01` → `NFR-SEC-10`)** và tình trạng kiểm chứng thực tế trên mã nguồn DT14:

| Mã OWASP ASVS | Nhóm kiểm soát | Yêu cầu bảo mật áp dụng cho DT14 | Ánh xạ BRD | Triển khai thực tế trong mã nguồn DT14 | Trạng thái |
| :---: | :--- | :--- | :---: | :--- | :---: |
| **V1.2.2** | Architecture | Mọi luồng dữ liệu tài chính nhạy cảm phải đi qua cổng kiểm soát tập trung, không gọi thẳng dịch vụ nội bộ từ ngoài. | `NFR-SEC-06` | `docker-compose.yml` chỉ bind `127.0.0.1`; `opc_network` nội bộ; `ai_service` không truy cập trực tiếp DB/SMTP. | **Đạt** |
| **V2.2.1** | Authentication | Chống tấn công dò mật khẩu tự động (Anti-automation / Rate Limiting). | `NFR-SEC-01` | `backend/src/common/guards/login-rate-limit.guard.ts` (`429 TOO_MANY_LOGIN_ATTEMPTS`). | **Đạt (Unit Test)** |
| **V2.4.1** | Credential Storage | Mật khẩu phải được băm bằng thuật toán kháng brute-force có salt (`bcrypt`/`Argon2`). | `NFR-SEC-02` | `bcrypt.hash(password, 10)` và `bcrypt.compare` trong `auth.service.ts` (không lưu plain-text). | **Đạt (Unit Test)** |
| **V2.1.5** | Password Change | Cho phép người dùng đổi mật khẩu, bắt buộc xác minh mật khẩu cũ và từ chối mật khẩu mới trùng mật khẩu cũ. | `NFR-SEC-01..02` | `AuthService.changePassword` kiểm tra `currentPassword` & chặn trùng mật khẩu cũ (`BadRequestException`). | **Đạt (Unit Test)** |
| **V3.5.2** | Session / Token | Sử dụng token ký số (`JWT`) truyền qua `Authorization: Bearer`, có hạn sử dụng và từ chối tài khoản bị khóa. | `NFR-SEC-03` | `JwtStrategy` + `AuthService.login` kiểm tra `user.status === 'ACTIVE'`, ký JWT qua `JWT_SECRET`. | **Đạt (Unit Test)** |
| **V4.1.1** | Access Control | Áp dụng kiểm soát truy cập mặc định từ chối (Deny by Default) ở tầng Backend cho toàn bộ endpoint tài chính. | `NFR-SEC-03`, `NFR-SEC-06`, `AC-CTL-02` | `app.useGlobalGuards(new JwtAuthGuard(reflector))` trong `main.ts`; whitelist `@Public()` chỉ gồm `/api/v1` và `/auth/login`. | **Đạt (Code Audit)** |
| **V4.1.5** | Business Logic Authz | Các hành động tài chính có hậu quả pháp lý phải kiểm tra điều kiện phê duyệt ở Backend (không chỉ ẩn nút ở FE). | `NFR-SEC-07`, `AC-CTL-01..06` | `ApprovalsService` chặn gửi email nếu chưa `APPROVED`; `TaxCalculatorUtil` chỉ tổng hợp HĐ đã xác nhận. | **Đạt (Unit Test)** |
| **V4.2.1** | Data Isolation | Phân tách dữ liệu doanh nghiệp, không cho phép truy cập chéo ngoài phạm vi được cấp phép. | `NFR-SEC-04` | Phiên bản v1 theo mô hình OPC đơn DN bảo vệ bằng `JwtAuthGuard`; lộ trình v2 bổ sung `company_id` multi-tenant (đã ghi rõ trong `02_Checklist_Ra_Soat_Yeu_Cau.md`). | **Đạt (Phạm vi v1)** |
| **V5.1.3** | Input Validation | Kiểm tra chặt dữ liệu đầu vào bằng allow-list và tự động loại bỏ trường thừa (Mass Assignment Protection). | `NFR-SEC-06` | `ValidationPipe({ whitelist: true, transform: true })` + `@Matches` regex trên `UpdateCompanyDto`, `CreateCustomerDto`, `CreateServiceDto`. | **Đạt (Unit Test)** |
| **V5.3.4** | Injection Prevention | Chống SQL Injection bằng truy vấn tham số hóa hoàn toàn. | `NFR-SEC-06` | Toàn bộ thao tác CSDL sử dụng **Prisma ORM** parameterized queries, không nối chuỗi SQL thô. | **Đạt (Code Audit)** |
| **V7.1.1** | Log Hygiene | Không bao giờ ghi mật khẩu, session token, API key hoặc thông tin xác thực vào log ứng dụng/DB. | `NFR-SEC-09` | `sanitizeSensitiveText` / `sanitizeSensitiveObject` trong `security-sanitize.util.ts` tích hợp vào `ActivityLogsService` và `AllExceptionsFilter`. | **Đạt (Unit Test)** |
| **V7.2.1** | Audit Logging | Ghi đầy đủ nhật ký sự kiện bảo mật và giao dịch tài chính (`ai`, `khi nào`, `làm gì`, `đối tượng nào`), bảo vệ tính toàn vẹn log. | `FR-124..126`, `NFR-13`, `AC-CTL-03` | `ACTIVITY_LOGS` phủ Auth, Company, Customers, Services, Quotes, Invoices, Approvals, Reports, Integration Errors; không có API sửa/xóa log. | **Đạt (Unit Test)** |
| **V8.3.4** | Sensitive Data Cache | Dữ liệu tài chính trả về từ API không được lưu cache ở trình duyệt hoặc proxy trung gian. | `NFR-SEC-05` | `securityHeadersMiddleware` đặt `Cache-Control: no-store, no-cache, must-revalidate` và `Pragma: no-cache` cho mọi route `/api/v1`. | **Đạt (Unit Test)** |
| **V12.1.1** | File Upload Size | Giới hạn kích thước tệp tải lên để chống cạn kiệt tài nguyên đĩa/bộ nhớ. | `NFR-SEC-10` | `Multer` giới hạn 15MB cho chứng từ & hóa đơn. | **Đạt (Unit Test)** |
| **V12.2.1** | File Type Validation | Xác thực cả phần mở rộng và MIME type tệp tải lên; từ chối tệp thực thi nguy hiểm. | `NFR-SEC-10` | `multer.config.ts`, `purchase-invoices` `fileFilter` chặn `.exe`/`.sh`/`.js`/`.txt` và giả mạo MIME (`#55`). | **Đạt (Unit Test)** |
| **V12.3.1** | Path Traversal | Ngăn chặn đường dẫn tệp do người dùng cung cấp thoát khỏi thư mục lưu trữ chỉ định. | `NFR-SEC-05`, `NFR-SEC-10` | `resolveUploadPath` trong `multer.config.ts` chặn `../` và kiểm tra prefix thư mục gốc. | **Đạt (Unit Test)** |
| **V12.5.1** | Protected File Access | Tệp chứng từ tải lên không được phục vụ công khai qua web root mà phải qua endpoint có xác thực. | `NFR-SEC-05` | Đóng static `/uploads/`; chỉ tải qua `GET /api/v1/documents/:id/download` có `JwtAuthGuard`. | **Đạt (Code Audit)** |
| **V14.2.1** | Dependency & Secret Hygiene | Kiểm soát lỗ hổng thư viện bên thứ ba và ngăn chặn rò rỉ bí mật cấu hình trong mã nguồn / CI. | `NFR-SEC-09` | `.github/workflows/ci.yml`: quét Git chặn file `.env` (hard fail) + `npm audit --omit=dev --audit-level=high`. | **Đạt (CI Pipeline)** |
| **V14.4.3** | HTTP Security Headers | Gắn đầy đủ security headers tiêu chuẩn và ẩn thông tin phiên bản framework. | `NFR-SEC-05..06` | `app.disable('x-powered-by')`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `HSTS` (prod), `CORS_ORIGINS` (prod). | **Đạt (Unit Test)** |
| **V14.5 / Ops** | Backup & Recovery | Có cơ chế sao lưu dữ liệu định kỳ, kiểm tra toàn vẹn và quy trình phục hồi khi sự cố. | `NFR-SEC-08` | `scripts/db-backup.ps1/.sh` (kèm checksum SHA-256) và `scripts/db-restore.ps1/.sh` (`--single-transaction`). | **Đạt (Script sẵn sàng)** |

---

## 5. KHUYẾN NGHỊ NÂNG CẤP BẢO MẬT CHO PHIÊN BẢN V2 (ROADMAP)
1. **Multi-tenant Isolation (`NFR-SEC-04` v2):** Bổ sung `company_id` scope bắt buộc ở tầng Prisma middleware khi mở rộng từ mô hình 1 doanh nghiệp (OPC) lên nhiều doanh nghiệp dùng chung máy chủ.
2. **Token Revocation & Short-lived Access Token:** Chuyển JWT sang Access Token ngắn hạn (15–30 phút) kết hợp Refresh Token lưu dạng HttpOnly Secure Cookie có danh sách thu hồi (blacklist/rotation) khi đăng xuất hoặc đổi mật khẩu.
3. **Production TLS & Reverse Proxy:** Triển khai Nginx/Traefik phía trước với chứng chỉ HTTPS/TLS 1.3 và tắt Swagger UI trên môi trường production (`ENABLE_SWAGGER=false`).
