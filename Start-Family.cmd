@echo off
setlocal
cd /d "%~dp0"
rem First run creates .venv and installs packages; Qwen3-0.6B (about 1.2 GB) downloads on first launch.
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv || goto failed
)
rem After an update, the packages and the window are prepared again only when their sources changed.
fc /b requirements.txt ".venv\installed-requirements.txt" >nul 2>&1
if errorlevel 1 (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto failed
  copy /y requirements.txt ".venv\installed-requirements.txt" >nul
)
".venv\Scripts\python.exe" -m family.fresh
if errorlevel 1 (
  call npm install || goto failed
  call npm run build || goto failed
)
".venv\Scripts\python.exe" -m family.app %*
exit /b %errorlevel%
:failed
echo 起動の準備に失敗しました。上のメッセージを確認してください。
pause
exit /b 1
