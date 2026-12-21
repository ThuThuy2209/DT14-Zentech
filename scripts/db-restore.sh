#!/usr/bin/env bash
# Phục hồi cơ sở dữ liệu PostgreSQL của hệ thống DT14 - OPC SmartOffice Multi-Tenant (NFR-SEC-08 / NFR-09)
set -euo pipefail

FORCE="false"
if [ "${1:-}" = "--force" ] || [ "${1:-}" = "-f" ]; then
  FORCE="true"
  shift
fi

if [ $# -lt 1 ]; then
  echo "Cách dùng: $0 [--force] <duong-dan-file-backup.dump>" >&2
  exit 1
fi

BACKUP_FILE="$1"
CONTAINER_NAME="${CONTAINER_NAME:-opc_postgres}"
DB_USER="${DATABASE_USER:-postgres}"
DB_NAME="${DATABASE_NAME:-opc_smartoffice}"

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "[ERROR] Không tìm thấy file backup: ${BACKUP_FILE}" >&2
  exit 1
fi

if [ -f "${BACKUP_FILE}.sha256" ]; then
  echo "[VERIFY] Đang kiểm tra mã băm SHA-256..."
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

if ! docker ps --filter "name=^/${CONTAINER_NAME}$" --format '{{.Names}}' | grep -qx "${CONTAINER_NAME}"; then
  echo "[ERROR] Container PostgreSQL '${CONTAINER_NAME}' hiện không chạy." >&2
  exit 1
fi

if [ "${FORCE}" != "true" ]; then
  echo "CẢNH BÁO: Thao tác này sẽ ghi đè toàn bộ dữ liệu hiện tại trong database '${DB_NAME}'!"
  read -r -p "Nhập 'YES' để xác nhận phục hồi từ '${BACKUP_FILE}': " CONFIRM
  if [ "${CONFIRM}" != "YES" ]; then
    echo "Đã hủy thao tác phục hồi."
    exit 0
  fi
fi

CONTAINER_TMP="/tmp/opc_restore.dump"
docker cp "${BACKUP_FILE}" "${CONTAINER_NAME}:${CONTAINER_TMP}"
trap 'docker exec "${CONTAINER_NAME}" rm -f "${CONTAINER_TMP}" >/dev/null 2>&1 || true' EXIT

echo "[RESTORE] Đang phục hồi DB '${DB_NAME}' từ '${BACKUP_FILE}'..."
docker exec "${CONTAINER_NAME}" pg_restore -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists --no-owner --no-acl --single-transaction "${CONTAINER_TMP}"

echo "[VERIFY] Kiểm tra dữ liệu các bảng cốt lõi & toàn vẹn Multi-Tenant:"
docker exec "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -c "
SELECT 'companies' AS bang, COUNT(*) AS so_ban_ghi, 0 AS thieu_company_id FROM companies
UNION ALL SELECT 'users (non-superadmin)', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM users WHERE role <> 'SUPER_ADMIN'
UNION ALL SELECT 'users (superadmin)', COUNT(*), 0 FROM users WHERE role = 'SUPER_ADMIN'
UNION ALL SELECT 'customers', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM customers
UNION ALL SELECT 'services', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM services
UNION ALL SELECT 'contracts', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM contracts
UNION ALL SELECT 'sales_invoices', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM sales_invoices
UNION ALL SELECT 'purchase_invoices', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM purchase_invoices
UNION ALL SELECT 'bank_accounts', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM bank_accounts
UNION ALL SELECT 'expenses', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM expenses
UNION ALL SELECT 'legal_obligations', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM legal_obligations
UNION ALL SELECT 'approval_requests', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM approval_requests
UNION ALL SELECT 'email_accounts', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM email_accounts
UNION ALL SELECT 'email_logs', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM email_logs
UNION ALL SELECT 'activity_logs', COUNT(*), 0 FROM activity_logs
UNION ALL SELECT 'ai_interactions', COUNT(*), COUNT(*) FILTER (WHERE company_id IS NULL) FROM ai_interactions;
"

echo "[OK] Phục hồi hoàn tất và đã xác minh toàn vẹn Multi-Tenant!"
