#Requires -RunAsAdministrator
[CmdletBinding(SupportsShouldProcess)]
param(
    [ValidatePattern('^(?:\d{1,3}\.){3}\d{1,3}$')]
    [string]$HostIpAddress = '192.168.110.22',
    [ValidateRange(1, 65535)]
    [int]$SecurePort = 8181
)

$ErrorActionPreference = 'Stop'
$qzDirectory = Join-Path $env:ProgramFiles 'QZ Tray'
$console = Join-Path $qzDirectory 'qz-tray-console.exe'

if (-not (Test-Path -LiteralPath $console -PathType Leaf)) {
    throw "QZ Tray 2.2 ou version ultérieure est introuvable dans $qzDirectory."
}
if (($HostIpAddress.Split('.') | ForEach-Object { [int]$_ }) | Where-Object { $_ -gt 255 }) {
    throw "Adresse IPv4 invalide : $HostIpAddress"
}
if ((Get-NetConnectionProfile).Profile -notcontains 'Private') {
    Write-Warning "Aucun profil réseau Privé détecté. Placez le Wi-Fi du PC en réseau Privé avant d'autoriser le port."
}

$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDirectory = Join-Path $qzDirectory "auth\backup-android-$timestamp"
Write-Host "Sauvegarde des fichiers de certificat dans $backupDirectory"
New-Item -ItemType Directory -Path $backupDirectory -Force | Out-Null
foreach ($name in @('root-ca.crt', 'qz-tray.jks', 'qz-tray.properties')) {
    $candidates = @(
        (Join-Path $qzDirectory "auth\$name"),
        (Join-Path $env:APPDATA "QZ Tray\$name"),
        (Join-Path $env:ProgramData "QZ Tray\$name")
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            Copy-Item -LiteralPath $candidate -Destination (Join-Path $backupDirectory $name) -Force
        }
    }
}

if ($PSCmdlet.ShouldProcess($console, "Générer un certificat pour localhost et $HostIpAddress")) {
    # localhost est conservé pour que la connexion QZ Tray existante sur ce PC continue de fonctionner.
    & $console certgen --hosts "localhost;$HostIpAddress"
    if ($LASTEXITCODE -ne 0) {
        throw "La génération du certificat QZ Tray a échoué (code $LASTEXITCODE). Aucune autorisation pare-feu ajoutée."
    }
}

$ruleName = 'QZ Tray - Impression Android securisee'
$existingRule = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existingRule) {
    Remove-NetFirewallRule -DisplayName $ruleName
}
New-NetFirewallRule `
    -DisplayName $ruleName `
    -Description 'WebSocket securise QZ Tray, limite au reseau local prive pour les étiquettes Android.' `
    -Direction Inbound `
    -Action Allow `
    -Protocol TCP `
    -LocalPort $SecurePort `
    -Profile Private `
    -RemoteAddress LocalSubnet | Out-Null

Write-Host ''
Write-Host 'Configuration Windows terminée.' -ForegroundColor Green
Write-Host "Certificat généré pour : localhost et $HostIpAddress"
Write-Host "Pare-feu privé : TCP $SecurePort, sous-réseau local uniquement."
Write-Warning 'Fermez complètement QZ Tray puis rouvrez-le avant le test Android.'
Write-Host 'Dans QZ Tray : Advanced > Troubleshooting > Browse Shared Folder.'
Write-Host 'Copiez root-ca.crt sur le téléphone et installez-le comme autorité de certification.'
Write-Host "Connexion attendue depuis Android : wss://$HostIpAddress`:$SecurePort"
Write-Host 'Ne désactivez aucune sécurité du navigateur et ne distribuez jamais de clé privée.'
