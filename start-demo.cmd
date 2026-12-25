@echo off
setlocal
set "ROOT=%~dp0"
pushd "%ROOT%" || exit /b 1

docker compose version >nul 2>&1
if errorlevel 1 (
  echo Docker Compose V2 is required.
  goto failed
)

if not exist ".env.demo" (
  echo Missing .env.demo. Copy .env.demo.example to .env.demo and generate separate demo secrets.
  goto failed
)

docker compose -p tvn-demo --env-file "%ROOT%.env.demo" -f compose.yaml -f docker\compose.demo.override.yaml config --quiet
if errorlevel 1 goto failed

docker compose -p tvn-demo --env-file "%ROOT%.env.demo" -f compose.yaml -f docker\compose.demo.override.yaml up -d --build --wait --wait-timeout 600
if errorlevel 1 goto failed

echo Demo Frontend: http://localhost:3050
echo Demo Mailpit: http://localhost:8050
echo Demo project: tvn-demo
popd
exit /b 0

:failed
popd
exit /b 1
