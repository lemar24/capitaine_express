@echo off
chcp 65001 >nul
title Capitaine Express
cd /d "%~dp0"

rem Premiere utilisation : installer les composants si absents
if not exist "node_modules\vite" (
  echo Premiere utilisation : installation des composants...
  echo Cela peut prendre quelques minutes, merci de patienter.
  call npm install
)

rem Compiler l interface si pas encore fait
if not exist "dist\index.html" (
  echo Preparation de l interface...
  call npm run build
)

set NODE_ENV=production
set PORT=3001

echo.
echo ============================================================
echo   CAPITAINE EXPRESS est en cours de demarrage...
echo.
echo   L application va s ouvrir dans votre navigateur.
echo   GARDEZ CETTE FENETRE OUVERTE pendant que vous travaillez.
echo   Pour quitter l application : fermez cette fenetre.
echo ============================================================
echo.

rem Ouvre le navigateur apres 3 secondes, le temps que le serveur demarre
start "" /b cmd /c "timeout /t 3 >nul & start http://localhost:3001"

node server/index.js

pause
