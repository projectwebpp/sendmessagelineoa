@echo off
setlocal
cd /d "%~dp0"
title LINE OA Local Agent - Installer
echo.
echo ==========================================
echo       LINE OA Local Agent - Installer
echo ==========================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Not found Node.js.
  echo Please install Node.js LTS from https://nodejs.org/ then run this file again.
  echo.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Not found npm. Please reinstall Node.js LTS.
  pause
  exit /b 1
)
echo [1/2] Installing project dependencies...
call npm install
if errorlevel 1 (
  echo.
  echo [ERROR] npm install failed. Check the messages above.
  pause
  exit /b 1
)
echo.
echo [2/2] Installing Playwright Chromium...
call npx playwright install chromium
if errorlevel 1 (
  echo.
  echo [ERROR] Playwright browser installation failed.
  pause
  exit /b 1
)
echo.
echo [SUCCESS] Installation completed.
echo Next time, double-click "start.bat" to run the agent.
echo.
pause
