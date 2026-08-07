#define MyAppName "Nexus Control Agent"
#ifndef MyAppVersion
#define MyAppVersion "1.0.0"
#endif
#define MyAppExeName "NexusControlAgent.exe"

[Setup]
AppId={{8C03E72A-9B1F-4C5E-8A6D-2F1E0D9B7A51}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher=Nexus Control
DefaultDirName={userpf}\Nexus Control Agent
DisableProgramGroupPage=yes
OutputDir=..\release
OutputBaseFilename=NexusControlAgent-{#MyAppVersion}-setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
UninstallDisplayIcon={app}\{#MyAppExeName}

[Files]
Source: "..\release\NexusControlAgent.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\resources\tray.ps1"; DestDir: "{app}\resources"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Start Nexus Control Agent"; Flags: nowait postinstall skipifsilent
