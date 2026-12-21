#!/usr/bin/env bash
# Sao lưu cơ sở dữ liệu PostgreSQL của hệ thống DT14 - OPC SmartOffice (NFR-SEC-08 / NFR-09)
set -euo pipefail

CONTAINER_NAME="${CONTAINER_NAME:-opc_postgres}"
DB_USER="${DATABASE_USER:-postgres}"
DB_NAME="${DATABASE_NAME:-opc_smartoffice}"
BACKUP_DIR="${BACKUP_DIR:-backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${REPO_ROOT}/${BACKUP_DIR}"
mkdir -p "${OUT_DIR}"

if ! docker ps --filter "name=^/${CONTAINER_NAME}$" --format '{{.Names}}' | grep -qx "${CONTAINER_NAME}"; then
  echo "[ERROR] Container PostgreSQL '${CONTAINER_NAME}' hiện không chạy." >&2
  exit 1
fi

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${OUT_DIR}/${DB_NAME}_${TIMESTAMP}.dump"

echo "[BACKUP] Bắt đầu sao lưu DB '${DB_NAME}' từ container '${CONTAINER_NAME}'..."
docker exec "${CONTAINER_NAME}" pg_dump -U "${DB_USER}" -d "${DB_NAME}" -Fc --no-owner --no-acl > "${BACKUP_FILE}"

if [ ! -s "${BACKUP_FILE}" ]; then
  rm -f "${BACKUP_FILE}"
  echo "[ERROR] File backup rỗng." >&2
  exit 1
fi

sha256sum "${BACKUP_FILE}" > "${BACKUP_FILE}.sha256"
find "${OUT_DIR}" -name "${DB_NAME}_*.dump*" -mtime +"${KEEP_DAYS}" -delete 2>/dev/null || true

echo "[OK] Sao lưu thành công: ${BACKUP_FILE}"
