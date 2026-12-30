@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 or 26 from https://nodejs.org/ and retry.
  pause
  exit /b 1
)
node.exe scripts\local-app.mjs update
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%
