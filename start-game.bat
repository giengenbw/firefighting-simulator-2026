@echo off
cd /d "%~dp0"
start "" http://localhost:8000
node "%~dp0serve.js"
