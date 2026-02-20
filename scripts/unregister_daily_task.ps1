param(
  [string]$TaskName = "FacebookAdsDailyJob"
)

$ErrorActionPreference = "Stop"

schtasks /Delete /F /TN "$TaskName" | Out-Null
Write-Host "Tarefa removida: $TaskName"
