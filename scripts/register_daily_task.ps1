param(
  [string]$TaskName = "FacebookAdsDailyJob",
  [string]$Time = "07:10"
)

$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$pythonExe = Join-Path $projectRoot ".venv\Scripts\python.exe"

if (-not (Test-Path $pythonExe)) {
  throw "Python da venv nao encontrado em $pythonExe"
}

$taskRun = ('cmd /c cd /d "{0}" && "{1}" -m src.pipelines.daily_job' -f $projectRoot, $pythonExe)

Write-Host "Registrando tarefa: $TaskName"
schtasks /Create /F /TN $TaskName /SC DAILY /ST $Time /RL LIMITED /TR $taskRun | Out-Null
Write-Host "OK. Tarefa diaria criada para $Time em $projectRoot"
