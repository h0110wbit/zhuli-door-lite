# 住理·开门 独立版 APK 构建脚本（Windows / PowerShell 版）
# 与 build.sh 一一对应：aapt2 编译 -> aapt2 链接 -> javac -> d8 -> 打包 -> zipalign -> apksigner
# 注意：aapt2 无法处理含中文的路径，因此所有中间产物都放在 %TEMP% 下的 ASCII 目录里，
#       只把原始资源拷进去，最终 APK 再移动到目标位置。
# 用法：
#   .\build.ps1
#   .\build.ps1 -Out "..\apk\zhuli-door-lite-v1.0.apk"
param(
    [string]$Sdk       = $(if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'D:\env\android' }),
    [string]$PlatformJar = '',
    [string]$BuildTools = '34.0.0',
    [string]$JdkHome   = 'D:\java\jdk-17.0.2',
    [string]$Out       = ''
)

$ErrorActionPreference = 'Stop'
$P  = $PSScriptRoot
$BT = Join-Path $Sdk "build-tools\$BuildTools"
if (-not $PlatformJar) { $PlatformJar = Join-Path $Sdk 'platforms\android-34\android.jar' }
if (-not $Out) { $Out = Join-Path $P '..\apk\zhuli-door-lite-v1.2.apk' }
$Stage = Join-Path $env:TEMP 'zhuli-apk-build'
$Build = Join-Path $Stage 'build'

$javac = Join-Path $JdkHome 'bin\javac.exe'
foreach ($t in @((Join-Path $BT 'aapt2.exe'), (Join-Path $BT 'd8.bat'),
                 (Join-Path $BT 'zipalign.exe'), (Join-Path $BT 'apksigner.bat'),
                 $PlatformJar, $javac)) {
    if (-not (Test-Path -LiteralPath $t)) { throw "缺少构建依赖：$t" }
}

# 统一使用指定 JDK，避免落到系统的 JDK 8
$env:JAVA_HOME = $JdkHome
$env:Path = (Join-Path $JdkHome 'bin') + ';' + $env:Path

# --- 准备 ASCII 工作目录 ---
if (Test-Path -LiteralPath $Stage) { Remove-Item -Recurse -Force -LiteralPath $Stage }
New-Item -ItemType Directory -Force -Path $Stage, "$Build\classes", "$Build\dex", "$Build\apk" | Out-Null
Copy-Item -LiteralPath "$P\res" -Destination "$Stage\res" -Recurse
Copy-Item -LiteralPath "$P\assets" -Destination "$Stage\assets" -Recurse
Copy-Item -LiteralPath "$P\AndroidManifest.xml" -Destination "$Stage\AndroidManifest.xml"

Write-Host '[1/6] aapt2 编译资源'
& (Join-Path $BT 'aapt2.exe') compile --dir "$Stage\res" -o "$Build\res.zip"
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile 失败' }

Write-Host '[2/6] aapt2 链接生成 base.apk'
& (Join-Path $BT 'aapt2.exe') link -o "$Build\apk\base.apk" `
    -I $PlatformJar `
    --manifest "$Stage\AndroidManifest.xml" `
    -R "$Build\res.zip" `
    --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link 失败' }

Write-Host '[3/6] javac 编译 Java'
$jars = @()
if (Test-Path -LiteralPath "$P\libs") { $jars = @(Get-ChildItem -LiteralPath "$P\libs" -Filter *.jar | ForEach-Object FullName) }
$classpath = (@($PlatformJar) + $jars) -join ';'
$sources = @(Get-ChildItem -LiteralPath "$P\java" -Recurse -Filter *.java | ForEach-Object FullName)
& $javac -source 11 -target 11 -nowarn -encoding UTF-8 -classpath $classpath -d "$Build\classes" $sources
if ($LASTEXITCODE -ne 0) { throw 'javac 失败' }

Write-Host '[4/6] d8 转 dex'
$classFiles = @(Get-ChildItem -LiteralPath "$Build\classes" -Recurse -Filter *.class | ForEach-Object FullName)
& (Join-Path $BT 'd8.bat') --release --lib $PlatformJar --min-api 24 --output "$Build\dex" @classFiles @jars
if ($LASTEXITCODE -ne 0) { throw 'd8 失败' }

Write-Host '[5/6] 打包 dex 与 assets'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$apkPath = "$Build\apk\base.apk"
$zip = [System.IO.Compression.ZipFile]::Open($apkPath, 'Update')
function Add-Entry($zip, $name, [byte[]]$bytes) {
    $old = $zip.GetEntry($name)
    if ($old) { $old.Delete() }
    $e = $zip.CreateEntry($name, [System.IO.Compression.CompressionLevel]::Optimal)
    $s = $e.Open()
    $s.Write($bytes, 0, $bytes.Length)
    $s.Close()
}
try {
    Add-Entry $zip 'classes.dex' ([System.IO.File]::ReadAllBytes("$Build\dex\classes.dex"))
    # 注意：不能用 Resolve-Path，它可能返回 8.3 短路径（EPHEME~1），导致相对路径算错
    $assetsRoot = (Get-Item -LiteralPath "$Stage\assets").FullName
    Get-ChildItem -LiteralPath $assetsRoot -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($assetsRoot.Length + 1).Replace('\', '/')
        Add-Entry $zip "assets/$rel" ([System.IO.File]::ReadAllBytes($_.FullName))
    }
} finally {
    $zip.Dispose()
}

Write-Host '[6/6] 对齐与签名'
& (Join-Path $BT 'zipalign.exe') -p -f 4 "$apkPath" "$Build\base_aligned.apk"
if ($LASTEXITCODE -ne 0) { throw 'zipalign 失败' }

$signed = Join-Path $Stage 'signed.apk'
& (Join-Path $BT 'apksigner.bat') sign `
    --ks "$P\signing\zhuli-lite.keystore" `
    --ks-key-alias zhuli `
    --ks-pass pass:zhuli2026 `
    --key-pass pass:zhuli2026 `
    --out $signed "$Build\base_aligned.apk"
if ($LASTEXITCODE -ne 0) { throw 'apksigner 签名失败' }

& (Join-Path $BT 'apksigner.bat') verify --verbose $signed
if ($LASTEXITCODE -ne 0) { throw '签名校验失败' }

$outDir = Split-Path -Parent $Out
if (-not (Test-Path -LiteralPath $outDir)) { New-Item -ItemType Directory -Force -Path $outDir | Out-Null }
if (Test-Path -LiteralPath $Out) { Remove-Item -Force -LiteralPath $Out }
Move-Item -LiteralPath $signed -Destination $Out

$item = Get-Item -LiteralPath $Out
Write-Host ("构建完成：{0}（{1:N0} 字节）" -f $item.FullName, $item.Length)

Write-Host ''
& (Join-Path $P 'verify.ps1') -Apk $Out -Sdk $Sdk -BuildTools $BuildTools
