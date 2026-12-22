@echo off
setlocal
cd /d "%~dp0"
rem First run creates .venv and installs packages; Qwen3-0.6B (about 1.2 GB) downloads on first launch.
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv || goto failed
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto failed
)
if not exist "dist\index.html" (
  call npm install || goto failed
  call npm run build || goto failed
)
".venv\Scripts\python.exe" -m family.app %*
exit /b %errorlevel%
:failed
echo 起動の準備に失敗しました。上のメッセージを確認してください。
pause
exit /b 1
