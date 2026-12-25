@echo off
setlocal
set "TVN_DOCKER_ROOT=%~dp0"
pushd "%TVN_DOCKER_ROOT%" || exit /b 1

if /i "%~1"=="--help" goto help
set "TVN_REBUILD="
set "TVN_ALLOW_AI_CHANGE="
set "TVN_START_EXISTING="
set "TVN_STATUS="

if not "%~1"=="" (
  if /i "%~1"=="--start-existing" (
    if not "%~2"=="" goto usage_error
    set "TVN_START_EXISTING=1"
  ) else if /i "%~1"=="--status" (
    if not "%~2"=="" goto usage_error
    set "TVN_STATUS=1"
  ) else if /i "%~1"=="--rebuild" (
    if "%~2"=="" goto usage_error
    set "TVN_REBUILD=%~2"
    if /i "%~3"=="--allow-ai-change" set "TVN_ALLOW_AI_CHANGE=1"
    if not "%~3"=="" if /i not "%~3"=="--allow-ai-change" goto usage_error
    if not "%~4"=="" goto usage_error
  ) else (
    goto usage_error
  )
)

where docker >nul 2>&1
if errorlevel 1 (
  echo Chua tim thay Docker CLI. Hay cai Docker Desktop va thu lai.
  goto failed
)

docker version --format "Client={{.Client.Version}} Server={{.Server.Version}}" >nul 2>&1
if errorlevel 1 (
  echo Docker Engine chua san sang. Hay mo Docker Desktop.
  docker desktop start --detach >nul 2>&1
)

set /a TVN_WAIT=0
:wait_docker
docker version --format "Client={{.Client.Version}} Server={{.Server.Version}}" >nul 2>&1
if not errorlevel 1 goto docker_ready
set /a TVN_WAIT+=1
if %TVN_WAIT% GEQ 90 (
  echo Docker Engine chua san sang. Hay mo Docker Desktop va thu lai.
  goto failed
)
timeout /t 2 /nobreak >nul
goto wait_docker

:docker_ready
docker compose version >nul 2>&1
if errorlevel 1 (
  echo Khong tim thay Docker Compose V2.
  goto failed
)

if not defined TVN_STATUS (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TVN_DOCKER_ROOT%docker\Initialize-LocalEnvironment.ps1" -ProjectRoot "%TVN_DOCKER_ROOT%."
  if errorlevel 1 goto failed
)

rem Compose gives inherited process variables precedence over .env; use the local file.
set "MYSQL_PASSWORD="
set "MYSQL_ROOT_PASSWORD="
set "INTERNAL_API_TOKEN="
set "JWT_SECRET="
set "PAYMENT_SANDBOX_SECRET="
set "ADMIN_PASSWORD="
set "DEMO_SEED_PASSWORD="
set "ADMIN_EMAIL="
set "SUBSCRIPTION_PROFILES="
set "FRONTEND_PORT="
set "SITE_URL="
set "AI_MODE="
set "AI_DAILY_REQUEST_LIMIT="
set "BACKEND_MEMORY_LIMIT="
set "MYSQL_MEMORY_LIMIT="
set "FRONTEND_MEMORY_LIMIT="
set "GEMINI_MODEL="
set "GEMINI_API_KEY="
set "MAIL_HOST="
set "MAIL_PORT="
set "MAIL_USERNAME="
set "MAIL_PASSWORD="
set "MAIL_FROM="
set "MAIL_SMTP_AUTH="
set "MAIL_STARTTLS="

docker compose --env-file "%TVN_DOCKER_ROOT%.env" config --quiet
if errorlevel 1 (
  echo Docker Compose configuration is invalid. No containers were started.
  goto failed
)

if defined TVN_STATUS (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TVN_DOCKER_ROOT%docker\Start-SharedEnvironment.ps1" -Status
) else if defined TVN_START_EXISTING (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TVN_DOCKER_ROOT%docker\Start-SharedEnvironment.ps1" -StartExisting
) else if defined TVN_REBUILD (
  if defined TVN_ALLOW_AI_CHANGE (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TVN_DOCKER_ROOT%docker\Start-SharedEnvironment.ps1" -RebuildService "%TVN_REBUILD%" -AllowAiChange
  ) else (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TVN_DOCKER_ROOT%docker\Start-SharedEnvironment.ps1" -RebuildService "%TVN_REBUILD%"
  )
) else (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TVN_DOCKER_ROOT%docker\Start-SharedEnvironment.ps1"
)
if errorlevel 1 goto failed

if defined TVN_STATUS goto done_ok
echo Thong tin dang nhap local duoc luu trong file .env (khong chia se file nay).
:done_ok
popd
exit /b 0

:usage_error
echo Usage: start-docker.cmd [--status ^| --start-existing ^| --rebuild service^|all [--allow-ai-change]]
goto failed

:help
echo Usage: start-docker.cmd [--status ^| --start-existing ^| --rebuild service^|all [--allow-ai-change]]
echo Services: frontend, auth-user-service, cv-service, job-recruitment-service, ai-service, subscription-service
echo   --status          Read-only check of Docker Engine, WSL, images, and FRESH/STALE status.
echo   --start-existing  Start using existing local images only (--no-build --pull never); never rebuilds AI.
echo   --rebuild svc     Rebuild and recreate only the selected service (never touches AI unless approved).
echo Normal startup reuses existing images, builds missing non-AI images, and blocks if AI source is newer than its image.
echo AI rebuilds require owner approval and the explicit --allow-ai-change flag.
popd
exit /b 0

:failed
echo.
echo Khoi dong chua thanh cong. Xem loi phia tren va muc Docker trong README.md.
popd
exit /b 1
