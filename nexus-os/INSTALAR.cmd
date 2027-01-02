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
if exist .env goto construir
echo Creando tus claves...
docker run --rm -i -v "%cd%:/w" -w /w node:22-bookworm-slim node scripts/setup.mjs
if errorlevel 1 goto fallo
:construir
echo Preparando NEXUS. La primera vez tarda varios minutos...
docker compose up -d --build --wait
if errorlevel 1 goto fallo
echo.
echo NEXUS esta listo. Se abre en tu navegador.
echo Guarda una copia del archivo .env de esta carpeta en un lugar seguro.
start "" http://localhost:3000
goto fin

:fallo
echo.
echo Algo fallo. Arriba esta el motivo. Puedes ejecutar este archivo otra vez sin perder datos.
echo Si dice que el puerto 3000 esta ocupado, cambia NEXUS_PORT y APP_URL en el archivo .env
:fin
echo.
pause
