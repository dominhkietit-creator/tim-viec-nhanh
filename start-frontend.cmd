@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local\start-frontend.ps1" %*
exit /b %ERRORLEVEL%
