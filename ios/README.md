# 奇门遁甲 iPhone 版

SwiftUI ＋ WKWebView：App 全屏打开 https://qimen-ruby.vercel.app ，与网页版同一套功能，网站更新后 App 自动是最新的。
网页做不到的由 App 补上：

- **登录**：Google 不允许在 App 内嵌网页里登录。App 里点“登录”会跳到 Safari，照常用 Google / Apple / Microsoft 登录，
  完成后 Safari 询问“在‘奇门遁甲’中打开？”，点“打开”即回到 App 并已登录。
  交接用一次性 code（2 分钟有效）加只存在 App 里的 verifier，截获 code 也换不到会话（`backend/qimen/auth.py`）。
- **吉时提醒**：出行诀的“加入日历”直接写进 iPhone 日历（带提前提醒），不用下载文件。
- **离线**：用 App-Bound Domains 让网站的 Service Worker 在 App 里工作，登录过一次后断网也能排盘、看万年历。
- 定位、指南针（方向传感器）照常询问权限；外部链接（Google 日历、古籍出处）用 Safari 打开；下拉可刷新。

## 在 Mac 上构建并装到自己的 iPhone（免费 Apple ID）

需要：Mac、Xcode 15 或更新（App Store 免费下载）、[Homebrew](https://brew.sh)、iPhone（iOS 16 或更新）和 USB 线。

1. 取代码并生成 Xcode 项目：
   ```sh
   git clone https://github.com/husunway/Qimen.git   # 已有就 git pull
   cd Qimen/ios
   brew install xcodegen
   xcodegen
   open Qimen.xcodeproj
   ```
2. Xcode → Settings… → Accounts → 左下角 “+” → Apple ID，登录你的 Apple ID（免费即可）。
3. 左侧点项目 **Qimen** → TARGETS 选 **Qimen** → **Signing & Capabilities**：
   勾选 “Automatically manage signing”，Team 选 “你的名字 (Personal Team)”。
   如果提示 Bundle Identifier 已被占用，把 `com.husunway.qimen` 改成独一无二的，如 `com.你的名字.qimen`。
4. iPhone 用 USB 连 Mac，手机上点“信任此电脑”。
   iOS 16 起要打开开发者模式：设置 → 隐私与安全性 → 开发者模式 → 打开，手机重启后确认。
5. Xcode 顶部运行目标选你的 iPhone，按 ⌘R（Run）。第一次装好后打开会提示“不受信任的开发者”：
   设置 → 通用 → VPN 与设备管理 → 选你的 Apple ID → 信任。再点 App 图标即可打开。

免费 Apple ID 签的 App **7 天后会失效**，到时连上 Mac 再按一次 ⌘R 即可（数据和登录都保留）。
付费的 Apple Developer Program（每年 99 美元）可用 TestFlight 发给别人、上架 App Store，并且一年有效。

不连手机也可以先在模拟器里看：运行目标选任一 iPhone 模拟器，⌘R。模拟器不需要签名，但没有指南针。

## 要测试的地方

- 首次打开：显示网站，点“登录” → 跳到 Safari 登录 → 点“打开”回到 App，顶部显示“已登录”。
- 排盘、出行诀、万年历、AI 分析、历史记录。
- 出行诀：“🧭 开启指南针”转动手机看箭头；“📅 加入日历”→ 允许日历权限 → 提示“已加入日历”，打开 iPhone 日历能看到吉时和提醒。
- “📍 定位”：允许位置权限后填入经度。
- 开飞行模式再打开 App：显示“离线模式”，阴盘、阳盘、出行诀、万年历仍可用。
- 调试：Mac 上 Safari → 设置 → 高级 → 勾选“显示网页开发者功能”，App 运行时在 Safari“开发”菜单里能看到它的网页。

## 文件

- `project.yml`：XcodeGen 项目描述（包名、版本、Info.plist 权限说明、`qimen://` 回调、App-Bound Domains）。
  `Qimen.xcodeproj` 和 `Qimen/Info.plist` 由 `xcodegen` 生成，不进仓库；改了 `project.yml` 要重新运行 `xcodegen`。
- `Qimen/QimenApp.swift`：App 入口，接收 `qimen://` 回调。
- `Qimen/WebViewController.swift`：网页视图、外部链接、登录交接、写日历、权限。
- 网页一侧：`frontend/lib/app.ts`（认出 App、发消息）、`frontend/app/auth/app/page.tsx`（Safari 里的登录交接页）。
