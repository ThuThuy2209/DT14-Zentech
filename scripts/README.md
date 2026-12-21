# Hướng dẫn Sao lưu & Phục hồi Cơ sở dữ liệu (DevOps / Security)

Tài liệu đáp ứng yêu cầu **NFR-SEC-08 (BRD)**, **NFR-09 (SRS)** và kịch bản kiểm thử **TC-NF-06** cho hệ thống **Multi-Tenant (20 doanh nghiệp + Super Admin)**.

## 1. Sao lưu dữ liệu (Backup)

Đảm bảo container `opc_postgres` đang chạy (`docker compose -f docker-compose.dev.yml up -d`, `docker compose up -d`, hoặc `docker compose -f docker-compose.prod.yml up -d`).

**Trên Windows (PowerShell):**
```powershell
.\scripts\db-backup.ps1
```

**Trên Linux / macOS:**
```bash
bash scripts/db-backup.sh
```

- File sao lưu định dạng nhị phân nén (`pg_dump -Fc`) được lưu tại thư mục `backups/` kèm file mã băm `.sha256` để kiểm tra toàn vẹn dữ liệu.
- Thư mục `backups/` và các tệp `*.dump`, `*.sql.gz` đã được loại trừ trong `.gitignore` để tuyệt đối không đưa dữ liệu tài chính lên Git (`NFR-SEC-05`, `NFR-SEC-09`).
- Tự động xoay vòng giữ lại bản sao lưu trong 14 ngày gần nhất (tùy chỉnh qua tham số `-KeepDays` hoặc biến `KEEP_DAYS`).

## 2. Phục hồi dữ liệu (Restore)

**Trên Windows (PowerShell):**
```powershell
.\scripts\db-restore.ps1 -BackupFile .\backups\opc_smartoffice_YYYYMMDD_HHMMSS.dump
# Bỏ qua bước hỏi xác nhận (dùng trong tự động hóa):
.\scripts\db-restore.ps1 -BackupFile .\backups\opc_smartoffice_YYYYMMDD_HHMMSS.dump -Force
```

**Trên Linux / macOS:**
```bash
bash scripts/db-restore.sh backups/opc_smartoffice_YYYYMMDD_HHMMSS.dump
# Bỏ qua bước hỏi xác nhận:
bash scripts/db-restore.sh --force backups/opc_smartoffice_YYYYMMDD_HHMMSS.dump
```

Script trên cả Windows và Linux/macOS sẽ:
1. Kiểm tra tính toàn vẹn SHA-256 (nếu có file `.sha256`).
2. Yêu cầu xác nhận `YES` (trừ khi truyền `-Force` / `--force`).
3. Phục hồi toàn bộ schema và dữ liệu trong một transaction nguyên tử (`--single-transaction`).
4. In thống kê số bản ghi của các bảng cốt lõi (`companies`, `users`, `customers`, `services`, `contracts`, `sales_invoices`, `purchase_invoices`, `bank_accounts`, `expenses`, `legal_obligations`, `approval_requests`, `email_accounts`, `email_logs`, `activity_logs`, `ai_interactions`) kèm cột `thieu_company_id` để xác minh toàn vẹn dữ liệu Multi-Tenant.
