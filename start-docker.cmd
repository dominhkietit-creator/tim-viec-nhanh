@echo off
setlocal
set "TVN_DOCKER_ROOT=%~dp0"
pushd "%TVN_DOCKER_ROOT%" || exit /b 1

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

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TVN_DOCKER_ROOT%docker\Initialize-LocalEnvironment.ps1" -ProjectRoot "%TVN_DOCKER_ROOT%."
if errorlevel 1 goto failed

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

echo Dang build va khoi dong du an. Lan dau can Internet va co the mat vai phut.
docker compose --env-file "%TVN_DOCKER_ROOT%.env" up -d --build --wait --wait-timeout 600
if errorlevel 1 goto failed

echo.
echo Trang thai container:
docker compose --env-file "%TVN_DOCKER_ROOT%.env" ps -a
for /f "tokens=2 delims=:" %%P in ('docker compose --env-file "%TVN_DOCKER_ROOT%.env" port frontend 3000') do set "TVN_FRONTEND_PORT=%%P"
echo.
echo Frontend: http://localhost:%TVN_FRONTEND_PORT%
echo Mailpit: http://localhost:8025
echo Thong tin dang nhap local duoc luu trong file .env (khong chia se file nay).
echo Cac lan sau chay lai start-docker.cmd de ap dung thay doi.
popd
exit /b 0

:failed
echo.
echo Khoi dong chua thanh cong. Xem loi phia tren va muc Docker trong README.md.
popd
exit /b 1
