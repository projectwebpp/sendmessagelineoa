@echo off
setlocal
cd /d "%~dp0"
title LINE OA Local Agent
echo.
echo ==========================================
echo          LINE OA Local Agent
echo ==========================================
echo.
if not exist "node_modules" (
  echo [ERROR] Dependencies are missing.
  echo Please double-click install.bat first.
  pause
  exit /b 1
)
echo Starting local agent...
echo Keep this window open while using the web app.
echo Do not share the Agent token shown below.
echo.
call npm start
echo.
echo Local Agent has stopped.
pause
