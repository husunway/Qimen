# 奇门遁甲 Android 版

Trusted Web Activity（TWA）：App 用手机上的 Chrome 全屏打开 https://qimen-ruby.vercel.app ，与网页版同一套代码，
离线排盘、指南针、日历提醒、Google/Apple/Microsoft 登录都照常可用；网站更新后 App 自动是最新的，不用重新发版。
项目由 Google 的 Bubblewrap（`@bubblewrap/core` 1.28.1）按网站的 manifest 生成，配置见 `twa-manifest.json`。

- 包名：`com.husunway.qimen`
- 签名密钥（上传密钥）：`%USERPROFILE%\.qimen-android\qimen-upload.jks`，密码在同目录的 `keystore.properties`。
  **不在仓库里，请另外备份这两个文件**；丢了就不能用同一个密钥更新 App（上了 Google Play 后可找 Google 重置上传密钥）。
- 网站上的 `/.well-known/assetlinks.json`（`frontend/public/.well-known/`）写着这个密钥的 SHA-256 指纹，
  Android 据此确认 App 与网站同属一人，才会全屏显示、不出现 Chrome 地址栏。

## 构建

需要 `%USERPROFILE%\.bubblewrap` 下的 JDK 17 和 Android SDK 命令行工具（已下载好）。在仓库根目录运行：

```powershell
powershell -ExecutionPolicy Bypass -File android\build.ps1
```

第一次会逐条显示 Android SDK 许可，阅读后输入 `y` 同意；之后自动下载编译组件和 Gradle（约 1 GB，只需一次），
生成 `android\dist\qimen.apk`（装手机测试）和 `android\dist\qimen.aab`（上传 Google Play）。

## 在手机上测试

先把网站部署好（`assetlinks.json` 要在线上能访问到：https://qimen-ruby.vercel.app/.well-known/assetlinks.json ）。

**方法一：USB（推荐）**

1. 手机：设置 → 关于手机 → 连点“版本号”7 次打开开发者选项；再到开发者选项里打开“USB 调试”。
2. 用 USB 线连电脑，手机上弹出“允许 USB 调试吗”时点允许。
3. 运行 `powershell -ExecutionPolicy Bypass -File android\build.ps1 -Install`，构建完自动安装。
   已构建过的话也可以直接：`%USERPROFILE%\.bubblewrap\android_sdk\platform-tools\adb install -r android\dist\qimen.apk`

**方法二：直接传文件**

把 `android\dist\qimen.apk` 用微信文件传输、邮件或网盘发到手机，点开安装；系统会提示“允许安装未知来源应用”，按提示允许即可。

**要检查的地方**

- 桌面图标“奇门遁甲”，点开有红色启动画面，然后**全屏**进入网站，顶部没有 Chrome 地址栏。
  如果出现了地址栏，说明 `assetlinks.json` 没通过验证：确认线上地址能打开、指纹与密钥一致，然后清除 App 数据或卸载重装。
  可以用 `adb shell pm get-app-links com.husunway.qimen` 查看验证状态（显示 `verified` 为通过）。
- 登录（Google 等）、排盘、出行诀、万年历。
- 打开飞行模式后再开 App：应显示“离线模式”，阴盘、阳盘、出行诀、万年历仍可用。
- 出行诀里“开启指南针”，转动手机看箭头；“加入日历”能导入系统日历并按时提醒；“📍 定位”能取到经度。
- 手机需要装有 Chrome（或其他支持 TWA 的浏览器）；没有的话会退回普通的浏览器标签页打开。

## 上架 Google Play（可选）

1. 注册 Google Play 开发者账号（一次性 25 美元），新建应用，上传 `android\dist\qimen.aab`，先放到“内部测试”轨道给自己和测试者安装。
2. Play 默认启用“Play 应用签名”：Google 会用它自己的密钥重新签名。到 Play Console → 测试与发布 → 应用完整性 → 应用签名，
   复制“应用签名密钥证书”的 SHA-256 指纹，加到 `frontend/public/.well-known/assetlinks.json` 的
   `sha256_cert_fingerprints` 里（与现有的上传密钥指纹并列），部署网站。否则从 Play 安装的 App 会出现地址栏。
3. 以后发新版：把 `twa-manifest.json` 和 `app/build.gradle` 里的 `appVersionCode`/`versionCode` 加 1，重新构建上传。
   只改网站不需要发新版。
