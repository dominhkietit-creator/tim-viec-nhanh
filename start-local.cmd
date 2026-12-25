@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local\start-local.ps1" %*
exit /b %ERRORLEVEL%
