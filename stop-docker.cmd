@echo off
setlocal
pushd "%~dp0" || exit /b 1
docker compose stop
set "TVN_RESULT=%ERRORLEVEL%"
echo.
echo Du lieu MySQL van duoc giu lai. Containers se tu chay khi Docker khoi dong lai.
popd
pause
exit /b %TVN_RESULT%
