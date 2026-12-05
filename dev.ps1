# Start backend (8000) and frontend (3000):  powershell -ExecutionPolicy Bypass -File dev.ps1
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
$api = Start-Process "$PSScriptRoot\backend\.venv\Scripts\python.exe" `
    -ArgumentList '-m uvicorn qimen.api:app --reload --port 8000' `
    -WorkingDirectory "$PSScriptRoot\backend" -PassThru -NoNewWindow
try {
    Set-Location "$PSScriptRoot\frontend"
    npm.cmd run dev
} finally {
    taskkill /T /F /PID $api.Id | Out-Null
    Set-Location $PSScriptRoot
}
