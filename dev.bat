@echo off
REM ============================================================
REM  Database Monitor  -  Development mode (Tauri + React)
REM  Opens the native app window with live hot-reload.
REM  Edit files in src\ and the UI updates instantly.
REM  Double-click this file to start developing.
REM ============================================================
setlocal
cd /d "%~dp0"

set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"

echo.
echo   Database Monitor - DEV MODE (native window + hot reload)
echo   -------------------------------------------------------
echo   A desktop window will open. Edit files in src\ to see
echo   changes live. Close the window or press Ctrl+C to stop.
echo.

if not exist "node_modules" (
    echo   Installing frontend packages...
    call npm install --no-fund --no-audit
)

call npm run tauri dev
