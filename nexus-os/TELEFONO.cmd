@echo off
rem Texto sin acentos a proposito: evita errores de codificacion en la consola de Windows.
setlocal
cd /d "%~dp0"
title NEXUS OS
where docker >nul 2>nul
if errorlevel 1 goto sindocker
docker info >nul 2>nul
if not errorlevel 1 goto listo
echo Abriendo Docker Desktop, espera un momento...
if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
set n=0
:espera
ping -n 6 127.0.0.1 >nul
docker info >nul 2>nul
if not errorlevel 1 goto listo
set /a n+=1
if %n% lss 48 goto espera
:sindocker
echo.
echo Falta Docker Desktop o no termino de arrancar.
echo Instalalo desde https://www.docker.com/products/docker-desktop/ , abrelo y repite este paso.
goto fin
:listo
if not exist .env goto sininstalar
docker compose --profile telefono up -d --wait telefono
if errorlevel 1 goto fallo
echo.
echo 1. Entra con tu cuenta en el enlace que aparece. Si ya entraste, este paso se salta solo.
docker compose --profile telefono exec telefono tailscale up --hostname=nexus --accept-dns=false
if errorlevel 1 goto fallo
echo.
echo 2. Activando la direccion segura. Si aparece un enlace, abrelo y acepta.
docker compose --profile telefono exec telefono tailscale serve --bg http://app:3000
if errorlevel 1 goto fallo
docker compose --profile telefono exec -T telefono tailscale status --json | docker run --rm -i -v "%cd%:/w" -w /w node:22-bookworm-slim node scripts/direccion.mjs
if errorlevel 1 goto fallo
docker compose up -d --wait
if errorlevel 1 goto fallo
echo.
echo 3. En el telefono instala Tailscale, entra con la misma cuenta y abre esa direccion.
goto fin
:sininstalar
echo Primero ejecuta INSTALAR.cmd
goto fin

:fallo
echo.
echo Algo fallo. Arriba esta el motivo. Puedes ejecutar este archivo otra vez sin perder datos.
echo Si el problema sigue, revisa docs\DESPLIEGUE.md
:fin
echo.
pause
