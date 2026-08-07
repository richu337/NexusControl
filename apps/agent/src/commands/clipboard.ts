import { runPowerShell, runPowerShellJson } from "../powershell.js";

export async function readClipboard(): Promise<string> {
  const result = await runPowerShell(`Add-Type -AssemblyName System.Windows.Forms
  $text = [System.Windows.Forms.Clipboard]::GetText()
  if ($null -eq $text) { $text = "" }
  Write-Output $text`);
  return result.stdout;
}

export async function writeClipboard(text: string): Promise<void> {
  const escaped = text.replace(/''/g, "'").replace(/'/g, "''");
  await runPowerShell(`Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.Clipboard]::SetText('${escaped}')`);
}

export async function readClipboardJson(): Promise<string> {
  const result = await runPowerShellJson<{ text: string }>(
    `Add-Type -AssemblyName System.Windows.Forms
     $text = [System.Windows.Forms.Clipboard]::GetText()
     [pscustomobject]@{ text = if ($null -eq $text) { "" } else { $text } }`
  );
  return result.data?.text ?? "";
}
