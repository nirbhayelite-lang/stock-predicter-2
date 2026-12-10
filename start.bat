@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 18 or newer from https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install
start "" /b cmd /c "timeout /t 3 >nul & start http://localhost:3008"
node server.js
pause
