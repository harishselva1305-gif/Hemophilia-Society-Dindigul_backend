$ErrorActionPreference = "Stop"
if (-not $env:DATABASE_URL) {
  throw "Set DATABASE_URL before taking a backup."
}
New-Item -ItemType Directory -Force -Path "backups" | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$target = Join-Path "backups" "hsd-$stamp.dump"
pg_dump $env:DATABASE_URL -Fc -f $target
Write-Output "Backup written to $target"
