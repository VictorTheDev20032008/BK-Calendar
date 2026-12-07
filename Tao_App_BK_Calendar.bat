@echo off
chcp 65001 >nul
set "BK_APP_DIR=%~dp0"
if "%BK_APP_DIR:~-1%"=="\" set "BK_APP_DIR=%BK_APP_DIR:~0,-1%"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dir = $env:BK_APP_DIR;" ^
  "$html = Join-Path $dir 'index.html';" ^
  "$ico  = Join-Path $dir 'assets\bk-calendar.ico';" ^
  "$lnk  = Join-Path $dir 'BK Calendar.lnk';" ^
  "$uri  = ([System.Uri]$html).AbsoluteUri;" ^
  "$prof = Join-Path $dir '.app-profile';" ^
  "$browsers = @(" ^
  "  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe')," ^
  "  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')," ^
  "  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe')," ^
  "  (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe')," ^
  "  (Join-Path $env:LocalAppData 'Google\Chrome\Application\chrome.exe')" ^
  ");" ^
  "$exe = $browsers | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1;" ^
  "if (-not $exe) { Start-Process $html; exit 0 }" ^
  "$sh = New-Object -ComObject WScript.Shell;" ^
  "$sc = $sh.CreateShortcut($lnk);" ^
  "$sc.TargetPath = $exe;" ^
  "$sc.Arguments = ('--app=\"' + $uri + '\" --user-data-dir=\"' + $prof + '\" --window-size=1440,880');" ^
  "$sc.IconLocation = ($ico + ',0');" ^
  "$sc.WorkingDirectory = $dir;" ^
  "$sc.Description = 'BK Calendar - Sap xep TKB MyBK';" ^
  "$sc.Save();" ^
  "Write-Host 'Da tao shortcut BK Calendar.lnk (ban co the keo ra Desktop hoac Pin to taskbar).';" ^
  "Start-Process -FilePath $exe -ArgumentList $sc.Arguments -WorkingDirectory $dir"
