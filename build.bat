@echo off
REM ============================================================
REM  Database Monitor  -  Native Windows build (Tauri + React)
REM  Produces an installer (.msi and .exe) under
REM  src-tauri\target\release\bundle\
REM  Double-click this file to build the native app.
REM ============================================================
setlocal
cd /d "%~dp0"

REM Make sure Rust's cargo is on PATH for this window
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"

echo.
echo   Database Monitor - building native Windows app
echo   ----------------------------------------------
echo   This compiles the Rust core and bundles the React UI.
echo   First build downloads/compiles crates and can take a while.
echo.

if not exist "node_modules" (
    echo   Installing frontend packages...
    call npm install --no-fund --no-audit
)

call npm run tauri build
if errorlevel 1 (
    echo.
    echo   BUILD FAILED. See the messages above.
    pause
    exit /b 1
)

echo.
echo   Done. Installers are in:
echo     src-tauri\target\release\bundle\msi\
echo     src-tauri\target\release\bundle\nsis\
echo   The raw executable is:
echo     src-tauri\target\release\Database Monitor.exe
echo.
pause
