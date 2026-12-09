$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host "正在启动 FastAPI 后端 (http://127.0.0.1:8000)..." -ForegroundColor Cyan
$BackendCmd = "Set-Location '$BackendDir'; .\.venv\Scripts\alembic.exe upgrade head; .\.venv\Scripts\python.exe scripts\init_db.py; .\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000"
Start-Process pwsh -ArgumentList "-NoExit", "-Command", $BackendCmd

Write-Host "正在启动 Vue 3 前端 (http://127.0.0.1:5173)..." -ForegroundColor Green
$FrontendCmd = "Set-Location '$FrontendDir'; npm run dev"
Start-Process pwsh -ArgumentList "-NoExit", "-Command", $FrontendCmd

Write-Host "前后端开发服务器已在新窗口中启动！" -ForegroundColor Yellow
