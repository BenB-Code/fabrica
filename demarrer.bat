@echo off
rem Lance Fabrica : demarre le petit serveur local, puis ouvre le navigateur.
rem Necessite Node.js (https://nodejs.org). Fermez cette fenetre pour arreter.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable. Installez-le depuis https://nodejs.org puis relancez ce fichier.
  pause
  exit /b 1
)
start "" "http://localhost:5173"
node tools\serve.mjs
pause
