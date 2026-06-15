Set-Location $PSScriptRoot

$python = Join-Path $PSScriptRoot 'venv311\Scripts\python.exe'

if (-not (Test-Path $python)) {
    Write-Error "Expected Python interpreter not found at $python"
    exit 1
}

& $python app.py