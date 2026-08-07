import { runPowerShellJson } from "./powershell.js";

const SCOPE = "[System.Security.Cryptography.DataProtectionScope]::CurrentUser";
const MARKER = "enc:";

/**
 * Encrypts a string with the Windows DPAPI (CurrentUser scope) so only the
 * same Windows account can decrypt it. Returns `enc:<base64>` or the raw
 * value if DPAPI is unavailable (e.g. non-Windows fallback).
 */
export async function protectSecret(plain: string): Promise<string> {
  try {
    const b64 = Buffer.from(plain, "utf-8").toString("base64");
    const result = await runPowerShellJson<{ value?: string }>(
      `Add-Type -AssemblyName System.Security
       $bytes = [Convert]::FromBase64String('${b64}')
       $protected = [System.Security.Cryptography.ProtectedData]::Protect($bytes, $null, ${SCOPE})
       [pscustomobject]@{ value = [Convert]::ToBase64String($protected) }`
    );
    if (result.ok && result.data?.value) {
      return `${MARKER}${result.data.value}`;
    }
  } catch {
    // fall through to plaintext
  }
  return plain;
}

export async function unprotectSecret(stored: string): Promise<string> {
  if (!stored.startsWith(MARKER)) return stored;
  try {
    const b64 = stored.slice(MARKER.length);
    const result = await runPowerShellJson<{ value?: string }>(
      `Add-Type -AssemblyName System.Security
       $bytes = [Convert]::FromBase64String('${b64}')
       $plain = [System.Security.Cryptography.ProtectedData]::Unprotect($bytes, $null, ${SCOPE})
       [pscustomobject]@{ value = [Convert]::ToBase64String($plain) }`
    );
    if (result.ok && result.data?.value) {
      return Buffer.from(result.data.value, "base64").toString("utf-8");
    }
  } catch {
    // fall through to stored value
  }
  return stored;
}
