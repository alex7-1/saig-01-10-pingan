@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "NODE_OPTIONS="
set "NODE_PATH="
node coach.cjs --open
if errorlevel 1 pause
