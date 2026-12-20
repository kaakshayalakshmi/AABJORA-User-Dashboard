@echo off
setlocal
cd /d "%~dp0"
where java >nul 2>&1
if errorlevel 1 (
  echo Install Java 21 or later and reopen this launcher.
  pause
  exit /b 1
)
set "JAR=AABJORA.jar"
if not exist "%JAR%" set "JAR=target\aabjora-1.0.0.jar"
if not exist "%JAR%" (
  echo Building AABJORA. This first build needs Node 24, Maven 3.9 and JDK 21.
  pushd web
  call npm ci
  if errorlevel 1 goto failed
  call npm run build
  if errorlevel 1 goto failed
  popd
  call mvn -B -ntp package
  if errorlevel 1 goto failed
)
echo Starting AABJORA at http://localhost:8080/
echo The local admin sign-in is in .local\admin.txt if generated automatically.
echo Keep this window open. Press Ctrl+C to stop.
start "" /b powershell.exe -NoProfile -NonInteractive -Command "for($i=0;$i -lt 60;$i++){Start-Sleep 1;try{$r=Invoke-WebRequest 'http://localhost:8080/' -UseBasicParsing -TimeoutSec 2;if($r.Content -match 'AABJORA'){try{Start-Process 'chrome.exe' 'http://localhost:8080/' -ErrorAction Stop}catch{Start-Process 'http://localhost:8080/'};break}}catch{}}"
java -jar "%JAR%"
if not errorlevel 1 exit /b 0
:failed
echo AABJORA stopped. Check the message above and the setup guide.
pause
exit /b 1
