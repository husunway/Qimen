# 构建 Android 版（TWA）：签好名的 APK（直接装手机测试）和 AAB（上传 Google Play）。
# 用法：powershell -ExecutionPolicy Bypass -File android\build.ps1 [-Install]
#   -Install  构建后用 USB 装到已连接、已开 USB 调试的手机上
# 需要：%USERPROFILE%\.bubblewrap 下的 JDK 17 与 Android SDK，%USERPROFILE%\.qimen-android 下的签名密钥（见 android\README.md）
param([switch]$Install)
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$B = Join-Path $env:USERPROFILE ".bubblewrap"
$env:JAVA_HOME = Join-Path $B "jdk"
$env:ANDROID_HOME = Join-Path $B "android_sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
$sdkmanager = Join-Path $env:ANDROID_HOME "cmdline-tools\latest\bin\sdkmanager.bat"

if (-not (Test-Path "$env:JAVA_HOME\bin\java.exe")) { throw "找不到 JDK：$env:JAVA_HOME" }
if (-not (Test-Path $sdkmanager)) { throw "找不到 Android SDK 命令行工具：$sdkmanager" }
if (-not (Test-Path (Join-Path $env:USERPROFILE ".qimen-android\keystore.properties"))) { throw "找不到签名密钥配置 %USERPROFILE%\.qimen-android\keystore.properties" }

# 1. Android SDK 许可：第一次会逐条显示，请阅读后输入 y 同意
if (-not (Test-Path (Join-Path $env:ANDROID_HOME "licenses\android-sdk-license"))) {
  Write-Host "== 请阅读并同意 Android SDK 许可 ==" -ForegroundColor Yellow
  & $sdkmanager --sdk_root="$env:ANDROID_HOME" --licenses
}

# 2. 安装编译需要的 SDK 组件（已装的会跳过）
& $sdkmanager --sdk_root="$env:ANDROID_HOME" "platform-tools" "build-tools;35.0.0" "platforms;android-36"
if ($LASTEXITCODE) { throw "SDK 组件安装失败" }

# 3. 告诉 Gradle SDK 在哪里
"sdk.dir=$($env:ANDROID_HOME -replace '\', '/')" | Out-File -Encoding ascii (Join-Path $here "local.properties")

# 4. 构建
Push-Location $here
try {
  & .\gradlew.bat assembleRelease bundleRelease --no-daemon
  if ($LASTEXITCODE) { throw "Gradle 构建失败" }
} finally { Pop-Location }

$dist = New-Item -ItemType Directory -Force (Join-Path $here "dist")
Copy-Item (Join-Path $here "app\build\outputs\apk\release\app-release.apk") (Join-Path $dist "qimen.apk") -Force
Copy-Item (Join-Path $here "app\build\outputs\bundle\release\app-release.aab") (Join-Path $dist "qimen.aab") -Force
Write-Host "完成：$dist\qimen.apk（装手机测试）、$dist\qimen.aab（上传 Google Play）" -ForegroundColor Green

if ($Install) {
  & adb devices
  & adb install -r (Join-Path $dist "qimen.apk")
}
