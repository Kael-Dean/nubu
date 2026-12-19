# Show what Blender MCP addon files exist (real APPDATA, run in the user's terminal)
$d = "$env:APPDATA\Blender Foundation\Blender\5.3\scripts"
Get-ChildItem "$d\addons" | Select-Object Name, Length, LastWriteTime | Format-Table -AutoSize
foreach ($f in 'addon.py', 'blender_mcp.py') {
  "== $f"
  Select-String -Path "$d\addons\$f" -Pattern '"version"|ADDON_PROTOCOL_VERSION =|"name":|bl_idname = "|auto_start|autostart|def register|bpy.app.timers' |
    Select-Object -First 14 | ForEach-Object { "$($_.LineNumber): $($_.Line.Trim())" }
}
"== startup"
Get-ChildItem "$d\startup" -ErrorAction SilentlyContinue | Select-Object Name
"== userpref addons"
Get-ChildItem "$env:APPDATA\Blender Foundation\Blender\5.3\config" -ErrorAction SilentlyContinue | Select-Object Name, LastWriteTime
