# 构建产物校验：版本号、assets 一致性、签名与摘要
# 用法：
#   .\verify.ps1
#   .\verify.ps1 -Apk "..\apk\zhuli-door-lite-v1.2.apk"
param(
    [string]$Apk = '',
    [string]$Sdk = $(if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'D:\env\android' }),
    [string]$BuildTools = '34.0.0'
)

$ErrorActionPreference = 'Stop'
$P = $PSScriptRoot
if (-not $Apk) { $Apk = Join-Path $P '..\apk\zhuli-door-lite-v1.2.apk' }
$Apk = (Get-Item -LiteralPath $Apk).FullName

$aapt2 = Join-Path $Sdk "build-tools\$BuildTools\aapt2.exe"
$apksigner = Join-Path $Sdk "build-tools\$BuildTools\apksigner.bat"
foreach ($t in @($aapt2, $apksigner)) {
    if (-not (Test-Path -LiteralPath $t)) { throw "缺少校验工具：$t" }
}

$fail = 0
function Check($name, $ok, $detail) {
    if ($ok) { Write-Host ("  [OK]   {0}  {1}" -f $name, $detail) }
    else { Write-Host ("  [FAIL] {0}  {1}" -f $name, $detail) -ForegroundColor Red; $script:fail++ }
}

Write-Host ("校验产物：{0}" -f $Apk)

# --- 1. 包名与版本 ---
$badging = & $aapt2 dump badging $Apk 2>$null | Select-String '^package:'
$pkgLine = $badging.Line
$pkgName = [regex]::Match($pkgLine, "name='([^']+)'").Groups[1].Value
$pkgCode = [regex]::Match($pkgLine, "versionCode='([^']+)'").Groups[1].Value
$pkgVer = [regex]::Match($pkgLine, "versionName='([^']+)'").Groups[1].Value
Check 'package' ($pkgName -eq 'com.zhuli.opendoor') $pkgName

$manifest = Get-Content -LiteralPath (Join-Path $P 'AndroidManifest.xml') -Raw
$srcCode = [regex]::Match($manifest, 'android:versionCode="([^"]+)"').Groups[1].Value
$srcVer = [regex]::Match($manifest, 'android:versionName="([^"]+)"').Groups[1].Value
Check 'versionCode' ($pkgCode -eq $srcCode) ("包内 $pkgCode / Manifest $srcCode")
Check 'versionName' ($pkgVer -eq $srcVer) ("包内 $pkgVer / Manifest $srcVer")

# --- 2. assets 与源码一致 ---
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($Apk)
try {
    $assetsRoot = (Get-Item -LiteralPath (Join-Path $P 'assets')).FullName
    $missing = 0; $different = 0; $count = 0
    Get-ChildItem -LiteralPath $assetsRoot -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($assetsRoot.Length + 1).Replace('\', '/')
        $entry = $zip.GetEntry("assets/$rel")
        $count++
        if ($null -eq $entry) { $missing++; Write-Host ("         缺少 assets/$rel") -ForegroundColor Red; return }
        $stream = $entry.Open()
        try { $sha = [System.Security.Cryptography.SHA256]::Create().ComputeHash($stream) } finally { $stream.Close() }
        $srcSha = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash
        $hex = ([System.BitConverter]::ToString($sha)).Replace('-', '')
        if ($hex -ne $srcSha) { $different++; Write-Host ("         assets/$rel 内容不一致") -ForegroundColor Red }
    }
    Check 'assets 数量' ($missing -eq 0) ("{0} 个文件，缺失 {1}" -f $count, $missing)
    Check 'assets 内容' ($different -eq 0) ("不一致 {0} 个" -f $different)
    Check 'classes.dex' ($null -ne $zip.GetEntry('classes.dex')) ("{0:N0} 字节" -f $zip.GetEntry('classes.dex').Length)
} finally { $zip.Dispose() }

# --- 3. 签名 ---
$signOut = & $apksigner verify --print-certs $Apk 2>&1 | Out-String
$cert = [regex]::Match($signOut, 'certificate SHA-256 digest: ([0-9a-f]+)').Groups[1].Value
Check 'signature' (-not ($signOut -match 'DOES NOT VERIFY|ERROR')) ("SHA-256 证书 {0}" -f $cert.Substring(0, [Math]::Min(16, $cert.Length)))

# --- 4. 摘要 ---
$item = Get-Item -LiteralPath $Apk
$sha256 = (Get-FileHash -LiteralPath $Apk -Algorithm SHA256).Hash
Write-Host ("  文件     {0}" -f $item.Name)
Write-Host ("  大小     {0:N0} 字节 ({1:N1} KB)" -f $item.Length, ($item.Length / 1KB))
Write-Host ("  SHA-256  {0}" -f $sha256)

if ($fail -gt 0) { throw ("校验失败：{0} 项不通过" -f $fail) }
Write-Host "校验通过"
