# Hướng dẫn Sao lưu & Phục hồi Cơ sở dữ liệu (DevOps / Security)

Tài liệu đáp ứng yêu cầu **NFR-SEC-08 (BRD)**, **NFR-09 (SRS)** và kịch bản kiểm thử **TC-NF-06**.

## 1. Sao lưu dữ liệu (Backup)

Đảm bảo container `opc_postgres` đang chạy (`docker compose -f docker-compose.dev.yml up -d` hoặc `docker compose up -d`).

**Trên Windows (PowerShell):**
```powershell
.\scripts\db-backup.ps1
```

**Trên Linux / macOS:**
```bash
bash scripts/db-backup.sh
```

- File sao lưu định dạng nhị phân nén (`pg_dump -Fc`) được lưu tại thư mục `backups/` kèm file mã băm `.sha256` để kiểm tra toàn vẹn dữ liệu.
- Thư mục `backups/` đã được loại trừ trong `.gitignore` để tuyệt đối không đưa dữ liệu tài chính lên Git (`NFR-SEC-05`, `NFR-SEC-09`).
- Tự động xoay vòng giữ lại bản sao lưu trong 14 ngày gần nhất (tùy chỉnh qua tham số `-KeepDays`).

## 2. Phục hồi dữ liệu (Restore)

**Trên Windows (PowerShell):**
```powershell
.\scripts\db-restore.ps1 -BackupFile .\backups\opc_smartoffice_YYYYMMDD_HHMMSS.dump
```

**Trên Linux / macOS:**
```bash
bash scripts/db-restore.sh backups/opc_smartoffice_YYYYMMDD_HHMMSS.dump
```

Script sẽ:
1. Kiểm tra tính toàn vẹn SHA-256 (nếu có file `.sha256`).
2. Yêu cầu xác nhận `YES` (trừ khi truyền `-Force`).
3. Phục hồi toàn bộ schema và dữ liệu trong một transaction nguyên tử (`--single-transaction`).
4. In thống kê số bản ghi các bảng cốt lõi (`users`, `companies`, `customers`, `sales_invoices`, `purchase_invoices`, `approval_requests`, `activity_logs`) để xác minh.
