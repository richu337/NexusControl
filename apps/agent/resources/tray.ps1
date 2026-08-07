param(
  [int]$Port = 9787
)

# Nexus Control system tray icon (WPF-based, stays resident until quit).
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName PresentationFramework

$base = "http://127.0.0.1:$Port"
$toolTip = "Nexus Control"

function Invoke-Api {
  param([string]$Method = "GET", [string]$Path = "/status")
  try {
    $resp = Invoke-WebRequest -Uri ($base + $Path) -Method $Method -UseBasicParsing -TimeoutSec 5
    return $resp.Content | ConvertFrom-Json
  } catch {
    return $null
  }
}

function Get-ConnLabel {
  param($Status)
  if ($null -eq $Status) { return "Agent unreachable" }
  $state = [string]$Status.connectionState
  if (-not $state) {
    $state = if ($Status.connected) { "connected" } else { "offline" }
  }
  switch ($state) {
    "connected"  { return "Connected" }
    "connecting" { return "Connecting..." }
    default      { return "Offline - retrying" }
  }
}

function Update-IconText {
  $status = Invoke-Api -Method GET -Path "/status"
  $conn = Get-ConnLabel -Status $status
  if ($conn -eq "Connected" -and -not $status.remoteControlEnabled) {
    $conn = "Connected (remote disabled)"
  }
  $trayIcon.Text = "Nexus Control - $conn"
}

$icon = New-Object System.Drawing.Icon([System.Drawing.SystemIcons]::Application, 16, 16)
$trayIcon = New-Object System.Windows.Forms.NotifyIcon
$trayIcon.Icon = $icon
$trayIcon.Text = "Nexus Control"
$trayIcon.Visible = $true

$menu = New-Object System.Windows.Forms.ContextMenuStrip

$statusItem = New-Object System.Windows.Forms.ToolStripMenuItem
$statusItem.Text = "Checking status..."
$menu.Items.Add($statusItem)

$menu.Items.Add("-")

$toggleItem = New-Object System.Windows.Forms.ToolStripMenuItem
$toggleItem.Text = "Enable remote control"
$toggleItem.Add_Click({
  $enabled = $toggleItem.Text -eq "Enable remote control"
  if ($enabled) {
    Invoke-Api -Method POST -Path "/enable" | Out-Null
    $toggleItem.Text = "Disable remote control"
  } else {
    Invoke-Api -Method POST -Path "/disable" | Out-Null
    $toggleItem.Text = "Enable remote control"
  }
  Update-IconText
})
$menu.Items.Add($toggleItem)

$qrItem = New-Object System.Windows.Forms.ToolStripMenuItem
$qrItem.Text = "Pairing code"
$qrItem.Add_Click({
  $pair = Invoke-Api -Method GET -Path "/qr"
  if ($pair) {
    [System.Windows.Forms.MessageBox]::Show(
      "Pairing code: $($pair.pairingCode)`n`nOpen the Nexus Control dashboard and choose`n'Add Device' -> 'Pairing code' to connect.",
      "Nexus Control pairing",
      [System.Windows.Forms.MessageBoxButtons]::OK,
      [System.Windows.Forms.MessageBoxIcon]::Information
    )
  }
})
$menu.Items.Add($qrItem)

$menu.Items.Add("-")

$settingsItem = New-Object System.Windows.Forms.ToolStripMenuItem
$settingsItem.Text = "Open Settings"
$settingsItem.Add_Click({
  $cfg = Invoke-Api -Method GET -Path "/settings"
  if ($cfg -and $cfg.dashboardUrl) {
    Start-Process $cfg.dashboardUrl
  } else {
    [System.Windows.Forms.MessageBox]::Show(
      "No dashboard URL configured.",
      "Nexus Control",
      [System.Windows.Forms.MessageBoxButtons]::OK,
      [System.Windows.Forms.MessageBoxIcon]::Information
    )
  }
})
$menu.Items.Add($settingsItem)

$updateItem = New-Object System.Windows.Forms.ToolStripMenuItem
$updateItem.Text = "Check for updates"
$updateItem.Add_Click({
  Invoke-Api -Method POST -Path "/check-update" | Out-Null
})
$menu.Items.Add($updateItem)

$restartItem = New-Object System.Windows.Forms.ToolStripMenuItem
$restartItem.Text = "Restart Agent"
$restartItem.Add_Click({
  Invoke-Api -Method POST -Path "/restart" | Out-Null
})
$menu.Items.Add($restartItem)

$menu.Items.Add("-")

$exitItem = New-Object System.Windows.Forms.ToolStripMenuItem
$exitItem.Text = "Quit Nexus Control"
$exitItem.Add_Click({
  $trayIcon.Visible = $false
  Invoke-Api -Method POST -Path "/quit" | Out-Null
  [System.Windows.Forms.Application]::Exit()
})
$menu.Items.Add($exitItem)

$trayIcon.ContextMenuStrip = $menu

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 10000
$timer.Add_Tick({
  $status = Invoke-Api -Method GET -Path "/status"
  if ($null -ne $status) {
    $connState = Get-ConnLabel -Status $status
    if ($status.paired) {
      $statusItem.Text = "$connState - Paired to: $($status.deviceId.Substring(0, [Math]::Min(8, $status.deviceId.Length)))"
    } else {
      $statusItem.Text = "$connState - Not paired - code: $($status.pairingCode)"
    }
    if ($status.remoteControlEnabled) {
      $toggleItem.Text = "Disable remote control"
    } else {
      $toggleItem.Text = "Enable remote control"
    }
  } else {
    $statusItem.Text = "Agent unreachable"
  }
  Update-IconText
})
$timer.Start()

Update-IconText

# Keep the script alive for the lifetime of the tray icon.
$context = [System.Windows.Threading.Dispatcher]::CurrentDispatcher
$context.ProcessIncoming = $true
[System.Windows.Threading.Dispatcher]::Run()

$timer.Stop()
$trayIcon.Dispose()
