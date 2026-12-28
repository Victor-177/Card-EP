@echo off
setlocal
cd /d "%~dp0"

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\local-start.ps1"
if errorlevel 1 (
    echo.
    echo Card EP could not be started. See LOCAL_SETUP.md.
    pause
)
