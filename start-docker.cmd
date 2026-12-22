@echo off
setlocal
set "TVN_DOCKER_ROOT=%~dp0"
pushd "%~dp0" || exit /b 1
where docker >nul 2>&1
if errorlevel 1 (
  echo Chua tim thay Docker. Hay cai va mo Docker Desktop voi Linux containers.
  goto failed
)

if not exist ".env" (
  echo Tao cau hinh .env rieng cho may nay...
  powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $r=[Security.Cryptography.RandomNumberGenerator]::Create(); function New-Secret { $b=New-Object byte[] 32; $r.GetBytes($b); [BitConverter]::ToString($b).Replace('-','').ToLowerInvariant() }; $lines=@(('MYSQL_ROOT_PASSWORD='+(New-Secret)),('MYSQL_PASSWORD='+(New-Secret)),('INTERNAL_API_TOKEN='+(New-Secret)),('JWT_SECRET='+(New-Secret)),('PAYMENT_SANDBOX_SECRET='+(New-Secret)),('ADMIN_PASSWORD='+(New-Secret)),'ADMIN_EMAIL=admin@tvn.vn','FRONTEND_PORT=3000','AI_MODE=RULES','AI_DAILY_REQUEST_LIMIT=100'); [IO.File]::WriteAllLines((Join-Path $env:TVN_DOCKER_ROOT '.env'),$lines,(New-Object Text.UTF8Encoding($false))); $r.Dispose()"
  if errorlevel 1 goto failed
)

docker info >nul 2>&1
if errorlevel 1 (
  echo Dang mo Docker Desktop...
  docker desktop start --detach
  if errorlevel 1 (
    echo Hay mo Docker Desktop thu cong. Script se doi Docker khoi dong.
  )
)

set /a TVN_WAIT=0
:wait_docker
docker info >nul 2>&1
if not errorlevel 1 goto run_project
set /a TVN_WAIT+=1
if %TVN_WAIT% GEQ 90 (
  echo Docker chua san sang. Hay mo Docker Desktop va thu lai.
  goto failed
)
timeout /t 2 /nobreak >nul
goto wait_docker

:run_project
echo Dang dung va khoi dong du an. Lan dau can Internet va co the mat vai phut.
docker compose up -d --build --wait --wait-timeout 360
if errorlevel 1 goto failed
echo.
for /f "tokens=2 delims=:" %%P in ('docker compose port frontend 3000') do echo Du an da san sang tai http://localhost:%%P
docker compose ps
echo.
echo Nhung lan sau chi can mo Docker Desktop; containers se tu khoi dong lai.
popd
pause
exit /b 0

:failed
echo.
echo Khoi dong chua thanh cong. Xem loi phia tren va muc Docker trong README.md.
popd
pause
exit /b 1
