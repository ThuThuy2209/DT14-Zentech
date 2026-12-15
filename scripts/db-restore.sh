#!/usr/bin/env bash
# Phục hồi cơ sở dữ liệu PostgreSQL của hệ thống DT14 - OPC SmartOffice (NFR-SEC-08 / NFR-09)
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Cách dùng: $0 <duong-dan-file-backup.dump>" >&2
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
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

CONTAINER_TMP="/tmp/opc_restore.dump"
docker cp "${BACKUP_FILE}" "${CONTAINER_NAME}:${CONTAINER_TMP}"
trap 'docker exec "${CONTAINER_NAME}" rm -f "${CONTAINER_TMP}" >/dev/null 2>&1 || true' EXIT

echo "[RESTORE] Đang phục hồi DB '${DB_NAME}' từ '${BACKUP_FILE}'..."
docker exec "${CONTAINER_NAME}" pg_restore -U "${DB_USER}" -d "${DB_NAME}" --clean --if-exists --no-owner --no-acl --single-transaction "${CONTAINER_TMP}"

echo "[OK] Phục hồi hoàn tất!"
