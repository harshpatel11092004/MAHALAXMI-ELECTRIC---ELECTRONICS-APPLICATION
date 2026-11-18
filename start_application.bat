@echo off
title Mahalaxmi Billing System Launcher
cls
echo ==========================================================
echo        MAHALAXMI BILLING SYSTEM - STARTING SERVICES
echo ==========================================================
echo.

cd /d "%~dp0backend"
echo [1/3] Checking MongoDB ReplicaSet on port 27018...
node scratch\ensure_mongo.js

echo.
echo [2/3] Starting NestJS Backend Server (Port 3001)...
start "Mahalaxmi Backend API" cmd /k "cd /d "%~dp0backend" && node dist\src\main"

echo.
echo [3/3] Starting Next.js Frontend Server (Port 3000)...
start "Mahalaxmi Frontend Web" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo Waiting 5 seconds for services to initialize...
timeout /t 5 /nobreak >nul

echo Opening browser at http://localhost:3000 ...
start http://localhost:3000

echo.
echo ==========================================================
echo   APPLICATION IS RUNNING!
echo   - Frontend: http://localhost:3000
echo   - Backend:  http://localhost:3001
echo   - Database: mongodb://localhost:27018/mahalaxmi
echo ==========================================================
pause
