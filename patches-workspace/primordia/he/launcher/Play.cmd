@echo off
setlocal
set "game=%~1"
if not defined game set "game=%ProgramFiles(x86)%\Steam\steamapps\common\Primordia"
if not exist "%game%\Primordia.exe" set /p "game=Paste the path to the Primordia folder: "
"%~dp0primordia-hebrew.exe" "%game:"=%" --play
pause
