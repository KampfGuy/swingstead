$ErrorActionPreference = 'Stop'
$httpPort = 8080
$httpsPort = 8443
Add-Type -Path (Join-Path $PSScriptRoot 'server.cs') -ReferencedAssemblies System.Core, System.Web.Extensions
try { [SwingServer]::Start($PSScriptRoot, $httpPort, $httpsPort) }
catch {
  Write-Host "Could not start. Is Swingstead already running in another window?" -ForegroundColor Red
  Write-Host $_.Exception.InnerException.Message
  exit 1
}
Write-Host ""
Write-Host "  SWINGSTEAD is running. Keep this window open while you play." -ForegroundColor Green
Write-Host ""
Write-Host "  On this PC:              http://localhost:$httpPort"
foreach ($ip in [SwingServer]::LocalIPs()) { Write-Host "  In the headset browser:  https://${ip}:$httpsPort" -ForegroundColor Cyan }
Write-Host ""
Write-Host "  The headset must be on the same Wi-Fi as this PC. Press Ctrl+C to stop."
Write-Host ""
try { while ($true) { Start-Sleep -Seconds 1 } } finally { [SwingServer]::SaveAll() }
