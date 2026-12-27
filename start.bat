@echo off
cd /d "%~dp0"
echo Starting Designer Diary. Keep both new windows open.
start "Designer Diary API" cmd /k npm run dev:api
start "Designer Diary Web" cmd /k npm run dev:web
timeout /t 8 /nobreak >nul
start "" http://localhost:5173/admin
