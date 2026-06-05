@echo off
chcp 65001 >nul
title Mise a jour Capitaine Express
cd /d "%~dp0"

echo Mise a jour apres installation d une nouvelle version...
echo.
echo 1/2 - Mise a jour des composants
call npm install
echo.
echo 2/2 - Recompilation de l interface
if exist "dist" rmdir /s /q "dist"
call npm run build

echo.
echo ============================================================
echo   Mise a jour terminee.
echo   Lancez l application avec "Demarrer Capitaine Express.bat"
echo ============================================================
pause
