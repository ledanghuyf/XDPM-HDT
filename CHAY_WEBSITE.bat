@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Can cai Node.js 22.13 tro len. Khuyen nghi Node.js 24.
 pause
 exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<22||(v[0]===22&&v[1]<13))process.exit(1)"
if errorlevel 1 (
 echo Node.js qua cu. Can Node.js 22.13 hoac 24.
 pause
 exit /b 1
)
if not defined PORT set "PORT=3000"
echo Dang khoi dong Thu vien Dai hoc...
echo Giu cua so nay mo khi su dung website.
node server.mjs --open
pause
