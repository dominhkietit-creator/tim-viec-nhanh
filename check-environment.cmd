@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local\check-environment.ps1" %*
exit /b %ERRORLEVEL%
