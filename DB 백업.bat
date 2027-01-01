@echo off
cd /d "%~dp0"
title ready-smash DB backup
where node >nul 2>nul
if errorlevel 1 (
  start "" notepad "docs\local\node-install.txt"
  start "" "https://nodejs.org/ko/download"
  exit /b 1
)
chcp 65001 >nul
node scripts\db-backup.mjs
pause
