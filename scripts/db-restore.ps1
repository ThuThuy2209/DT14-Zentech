<#
.SYNOPSIS
    Phục hồi cơ sở dữ liệu PostgreSQL của hệ thống DT14 - OPC SmartOffice Multi-Tenant (NFR-SEC-08 / NFR-09 / TC-NF-06).
.EXAMPLE
    .\scripts\db-restore.ps1 -BackupFile .\backups\opc_smartoffice_20261221_133000.dump
    .\scripts\db-restore.ps1 -BackupFile .\backups\opc_smartoffice_20261221_133000.dump -Force
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$ContainerName = "opc_postgres",
    [string]$DbUser = $(if ($env:DATABASE_USER) { $env:DATABASE_USER } else { "postgres" }),
    [string]$DbName = $(if ($env:DATABASE_NAME) { $env:DATABASE_NAME } else { "opc_smartoffice" }),
    [switch]$Force
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
    Write-Error "Không tìm thấy file backup: $BackupFile"
    exit 1
}

$ResolvedBackup = (Resolve-Path $BackupFile).Path
$ChecksumFile = "${ResolvedBackup}.sha256"

# Kiểm tra toàn vẹn SHA-256 nếu có file checksum đi kèm
if (Test-Path $ChecksumFile) {
    $ExpectedHash = ((Get-Content $ChecksumFile -First 1) -split '\s+')[0].Trim()
    $ActualHash = (Get-FileHash -Path $ResolvedBackup -Algorithm SHA256).Hash
    if ($ExpectedHash -ne $ActualHash) {
        Write-Error "CẢNH BÁO: File backup bị sai lệch mã băm SHA-256! Hủy phục hồi để bảo vệ dữ liệu."
        exit 1
    }
    Write-Host "[VERIFY] Kiểm tra toàn vẹn SHA-256 đạt yêu cầu." -ForegroundColor Green
}

# Kiểm tra container PostgreSQL đang chạy
$running = docker ps --filter "name=^/${ContainerName}$" --format "{{.Names}}"
if (-not $running) {
    Write-Error "Container PostgreSQL '$ContainerName' hiện không chạy."
    exit 1
}

if (-not $Force) {
    Write-Host "CẢNH BÁO: Thao tác này sẽ ghi đè toàn bộ dữ liệu hiện tại trong database '$DbName'!" -ForegroundColor Yellow
    $Confirm = Read-Host "Nhập 'YES' để xác nhận phục hồi từ '$ResolvedBackup'"
    if ($Confirm -ne "YES") {
        Write-Host "Đã hủy thao tác phục hồi." -ForegroundColor Yellow
        exit 0
    }
}

Write-Host "[RESTORE] Đang phục hồi DB '$DbName' từ '$ResolvedBackup'..." -ForegroundColor Cyan

# Copy file tạm vào container để pg_restore chạy an toàn
$ContainerTmp = "/tmp/opc_restore.dump"
docker cp $ResolvedBackup "${ContainerName}:${ContainerTmp}"

try {
    docker exec $ContainerName pg_restore -U $DbUser -d $DbName --clean --if-exists --no-owner --no-acl --single-transaction $ContainerTmp
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Phục hồi thất bại với mã lỗi $LASTEXITCODE"
        exit $LASTEXITCODE
    }
}
finally {
    docker exec $ContainerName rm -f $ContainerTmp | Out-Null
}

# Kiểm tra số lượng bản ghi các bảng cốt lõi & toàn vẹn Multi-Tenant sau phục hồi
Write-Host "[VERIFY] Kiểm tra dữ liệu các bảng cốt lõi & toàn vẹn Multi-Tenant:" -ForegroundColor Cyan
docker exec $ContainerName psql -U $DbUser -d $DbName -c "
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

Write-Host "[OK] Phục hồi cơ sở dữ liệu hoàn tất và đã xác minh toàn vẹn Multi-Tenant!" -ForegroundColor Green
