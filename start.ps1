# Start Backend & Frontend for Student & Attendance Management System
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; .\.venv\Scripts\uvicorn app.main:app --reload --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev"
Write-Host "Backend running at http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "Frontend running at http://localhost:5173" -ForegroundColor Green
