<#
.SYNOPSIS
    Sao lưu cơ sở dữ liệu PostgreSQL của hệ thống DT14 - OPC SmartOffice (NFR-SEC-08 / NFR-09).
.EXAMPLE
    .\scripts\db-backup.ps1
    .\scripts\db-backup.ps1 -ContainerName opc_postgres -KeepDays 14
#>
param(
    [string]$ContainerName = "opc_postgres",
    [string]$DbUser = $(if ($env:DATABASE_USER) { $env:DATABASE_USER } else { "postgres" }),
    [string]$DbName = $(if ($env:DATABASE_NAME) { $env:DATABASE_NAME } else { "opc_smartoffice" }),
    [string]$OutputDir = "backups",
    [int]$KeepDays = 14
)

$ErrorActionPreference = "Stop"

# Đảm bảo chạy từ thư mục gốc repository
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$BackupDir = Join-Path $RepoRoot $OutputDir
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

# Kiểm tra container PostgreSQL đang chạy
$running = docker ps --filter "name=^/${ContainerName}$" --format "{{.Names}}"
if (-not $running) {
    Write-Error "Container PostgreSQL '$ContainerName' hiện không chạy. Hãy khởi động bằng: docker compose -f docker-compose.dev.yml up -d"
    exit 1
}

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$BackupFile = Join-Path $BackupDir "${DbName}_${Timestamp}.dump"
$ChecksumFile = "${BackupFile}.sha256"

Write-Host "[BACKUP] Bắt đầu sao lưu DB '$DbName' từ container '$ContainerName'..." -ForegroundColor Cyan

# Sử dụng pg_dump định dạng custom (-Fc) có nén sẵn và hỗ trợ pg_restore --clean
$cmd = "docker exec $ContainerName pg_dump -U $DbUser -d $DbName -Fc --no-owner --no-acl"
cmd /c "$cmd > `"$BackupFile`""
if ($LASTEXITCODE -ne 0) {
    if (Test-Path $BackupFile) { Remove-Item $BackupFile -Force }
    Write-Error "Sao lưu thất bại với mã lỗi $LASTEXITCODE"
    exit $LASTEXITCODE
}

$FileInfo = Get-Item $BackupFile
if ($FileInfo.Length -eq 0) {
    Remove-Item $BackupFile -Force
    Write-Error "File backup rỗng (0 bytes). Kiểm tra lại thông tin kết nối DB."
    exit 1
}

# Tạo mã băm SHA-256 để kiểm tra toàn vẹn file backup
$Hash = (Get-FileHash -Path $BackupFile -Algorithm SHA256).Hash
"$Hash  $(Split-Path $BackupFile -Leaf)" | Out-File -FilePath $ChecksumFile -Encoding utf8

# Dọn dẹp các bản sao lưu cũ hơn $KeepDays ngày
if ($KeepDays -gt 0) {
    $Cutoff = (Get-Date).AddDays(-$KeepDays)
    Get-ChildItem -Path $BackupDir -Filter "${DbName}_*.dump*" |
        Where-Object { $_.LastWriteTime -lt $Cutoff } |
        Remove-Item -Force
}

Write-Host "[OK] Sao lưu thành công!" -ForegroundColor Green
Write-Host "     File     : $BackupFile ($([math]::Round($FileInfo.Length / 1KB, 2)) KB)"
Write-Host "     SHA-256  : $Hash"
