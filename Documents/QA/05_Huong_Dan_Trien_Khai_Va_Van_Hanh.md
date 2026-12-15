# HƯỚNG DẪN TRIỂN KHAI, VẬN HÀNH CI/CD, BẢO MẬT & PHỤC HỒI HỆ THỐNG
## DỰ ÁN DT14 – OPC SMARTOFFICE (DEPLOYMENT & RECOVERY RUNBOOK)

> **Phụ trách:** SV06 – Trà (QA / DevOps / Security)  
> **Đáp ứng tiêu chuẩn kỹ thuật HKDN Zentech (Mục IV – Deployment & Operations):** Docker, CI/CD pipeline, Logging, Health Check, Security Hardening và Deployment/Recovery Guide.

---

## 1. KIẾN TRÚC TRIỂN KHAI & PHÂN BỔ CỔNG

| Dịch vụ (Container) | Công nghệ | Cổng Host → Container | Health Check |
| :--- | :--- | :---: | :--- |
| `opc_postgres` | PostgreSQL 16 Alpine | `127.0.0.1:5433 → 5432` | `pg_isready` (5s) |
| `opc_backend` | NestJS + Prisma 7 (Node 22) | `127.0.0.1:8080 → 8080` | `GET /api/v1` (10s) |
| `opc_frontend` | React 19 + Nginx (Node 20 build) | `127.0.0.1:3000 → 3000` | HTTP 200 |
| `opc_ai_service` | FastAPI + Uvicorn (Python 3.10/3.11) | `127.0.0.1:5000 → 5000` | `GET /health` (15s) |

---

## 2. HƯỚNG DẪN TRIỂN KHAI (DEPLOYMENT GUIDE)

### 2.1. Chuẩn bị file biến môi trường (tuyệt đối KHÔNG commit `.env` lên Git)
Sao chép từ các file mẫu có sẵn:
- Gốc dự án: `.env.example` → `.env` (`DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`)
- Backend: `backend/.env.example` → `backend/.env` (`DATABASE_URL`, `JWT_SECRET`, `AI_SERVICE_URL`, `CORS_ORIGINS`, `SMTP_*`)
- AI Service: `ai_service/.env.example` → `ai_service/.env` (`GEMINI_API_KEY` – có thể để trống để chạy fallback offline)
- Frontend: `frontend/.env.example` → `frontend/.env` (`VITE_API_URL=http://localhost:8080/api/v1`)

### 2.2. Chế độ Production / Demo toàn hệ thống bằng Docker Compose
```bash
# 1. Build và khởi chạy toàn bộ 4 container
docker compose up --build -d

# 2. Kiểm tra trạng thái healthy của các dịch vụ
docker compose ps

# 3. Áp dụng Prisma migration & sinh dữ liệu mẫu (chỉ chạy lần đầu hoặc khi reset DB)
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npm run db:seed

# 4. Xem log tập trung
docker compose logs -f backend ai_service

# 5. Dừng hệ thống (giữ nguyên dữ liệu volume PostgreSQL & uploads)
docker compose down
```

### 2.3. Chế độ Phát triển (Development)
```bash
# Khởi chạy riêng PostgreSQL bằng Docker
docker compose -f docker-compose.dev.yml up -d

# Chạy từng dịch vụ native ở 3 terminal riêng
cd backend && npx prisma migrate dev && npm run start:dev
cd frontend && npm run dev
cd ai_service && uvicorn main:app --reload --port 5000
```

---

## 3. QUY TRÌNH CI/CD TỰ ĐỘNG (GITHUB ACTIONS)

Pipeline định nghĩa tại `.github/workflows/ci.yml` tự động kích hoạt trên mọi `push` và `pull_request` vào nhánh `develop` và `main` (hoặc chạy tay qua `workflow_dispatch`):

1. **Job `backend`:** Cài dependencies (`npm ci`) → `prisma generate` → `oxlint` → `vitest run` (63 unit tests) → `nest build`.
2. **Job `frontend`:** Cài dependencies (`npm ci`) → `tsc -b && vite build` (chặn lỗi type/build) → `eslint` (advisory).
3. **Job `ai-service`:** Cài dependencies nhẹ (bỏ qua PaddlePaddle nặng nhờ lazy-load) → `pytest -v` với `GEMINI_API_KEY=""`.
4. **Job `security-and-devops`:** Quét toàn bộ file theo dõi trên Git chặn tuyệt đối file `.env` bí mật → xác thực cú pháp `docker-compose.yml` & `docker-compose.dev.yml` → `npm audit` (advisory).

---

## 4. CÁC LỚP BẢO VỆ DỮ LIỆU TÀI CHÍNH & GIÁM SÁT NHẬT KÝ

- **Xác thực & Phiên làm việc:** `JwtAuthGuard` áp dụng toàn cục; chỉ `GET /api/v1` và `POST /api/v1/auth/login` mở `@Public()`. Mật khẩu lưu bằng `bcrypt`.
- **Chống dò mật khẩu (Brute-force):** `LoginRateLimitGuard` giới hạn mặc định 10 lần thử / 15 phút theo cặp `(IP + tài khoản)` (tùy chỉnh qua `LOGIN_RATE_LIMIT_MAX`, `LOGIN_RATE_LIMIT_WINDOW_MS`), vượt ngưỡng trả `HTTP 429`.
- **Bảo vệ chứng từ tài chính:** Không mở public thư mục `/uploads/`. Mọi chứng từ chỉ tải qua `GET /api/v1/documents/:id/download` có `JwtAuthGuard` kết hợp chống Path Traversal (`resolveUploadPath`).
- **HTTP Security Headers & CORS:** Ẩn `X-Powered-By`, bật `nosniff`, `X-Frame-Options: DENY`, `Cache-Control: no-store` cho mọi API `/api/v1`, bật `HSTS` và siết danh sách `CORS_ORIGINS` khi `NODE_ENV=production`.
- **Chống lộ bí mật ra Log (`NFR-SEC-09`):** `sanitizeSensitiveText` tự động che mật khẩu PostgreSQL/SMTP, Bearer JWT và trường `password`/`secret`/`apiKey` trước khi ghi log lỗi và `activity_logs`.
- **Nhật ký thao tác bất biến (`ACTIVITY_LOGS`):** Ghi đầy đủ đăng nhập/đăng xuất/đổi mật khẩu/sửa công ty, CRUD nghiệp vụ, phê duyệt/từ chối/gửi email, đối chiếu sao kê, tạo tờ khai, xuất báo cáo và lỗi tích hợp (`FR-126`). Không cung cấp API sửa/xóa bản ghi nhật ký.

---

## 5. QUY TRÌNH SAO LƯU & PHỤC HỒI DỮ LIỆU (BACKUP & DISASTER RECOVERY)

Chi tiết xem thêm tại `scripts/README.md`:

```powershell
# Sao lưu PostgreSQL (định dạng nén -Fc kèm mã băm SHA-256, tự xóa bản cũ > 14 ngày)
.\scripts\db-backup.ps1

# Phục hồi PostgreSQL (tự động kiểm tra SHA-256, chạy trong --single-transaction và in thống kê các bảng tài chính)
.\scripts\db-restore.ps1 -BackupFile .\backups\opc_smartoffice_YYYYMMDD_HHMMSS.dump
```

- **Quy tắc an toàn:** Thư mục `backups/` và `*.dump` đã bị loại trừ vĩnh viễn trong `.gitignore`. Không gửi file dump dữ liệu tài chính qua kênh công khai hoặc commit lên Git.
