# Make sure a GUI Blender with the MCP server is reachable on localhost:9876.
# Run it in a REAL terminal (Claude: run_in_terminal), never from the app's sandboxed shell:
# the app sees a private copy of %APPDATA%, so a Blender launched from there loads the wrong addon/prefs.
#   powershell -ExecutionPolicy Bypass -File D:\NUBU\scripts\blender-mcp-ensure.ps1
param([int]$Port = 9876, [int]$WaitSec = 90)

$exe = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
$addons = "$env:APPDATA\Blender Foundation\Blender\5.3\scripts\addons"

function Test-Listening { [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) }

# 1. addon file present and current (both names are written by `uvx mcp-for-blender install-addon`)
foreach ($f in 'addon.py', 'blender_mcp.py') {
  $hit = Select-String -Path "$addons\$f" -Pattern 'ADDON_PROTOCOL_VERSION = (\d+)' -ErrorAction SilentlyContinue
  if ($hit) { "addon $f protocol $($hit.Matches[0].Groups[1].Value)" } else { "addon $f missing" }
}

# 2. already listening?
if (Test-Listening) { "OK: MCP server listening on $Port"; exit 0 }

# 3. GUI Blender open but server down? (-b background renders have no window and never run the server)
$gui = Get-Process blender -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }
if ($gui) {
  "Blender is open (PID $($gui.Id -join ',')) but port $Port is closed."
  "In Blender: N panel > MCP for Blender > Start MCP Server (auto-start is on, so a restart also fixes it)."
  exit 2
}

# 4. no GUI Blender: open one; the addon auto-starts the server
"No GUI Blender running - starting it..."
Start-Process -FilePath $exe
$t = 0
while ($t -lt $WaitSec -and -not (Test-Listening)) { Start-Sleep 2; $t += 2 }
if (Test-Listening) { "OK: Blender started, MCP server listening on $Port after ${t}s"; exit 0 }
"FAIL: Blender started but port $Port not open after ${WaitSec}s - check Preferences > Add-ons > MCP for Blender"
exit 1
