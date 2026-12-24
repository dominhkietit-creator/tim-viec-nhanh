@echo off
setlocal
set "ROOT=%~dp0"
pushd "%ROOT%" || exit /b 1
docker compose -p tvn-demo --env-file "%ROOT%.env.demo" -f compose.yaml -f docker\compose.demo.override.yaml stop
set "RESULT=%ERRORLEVEL%"
popd
exit /b %RESULT%
