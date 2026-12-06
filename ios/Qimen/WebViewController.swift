import CryptoKit
import EventKit
import UIKit
import WebKit

extension UIColor {
    /// 与网页背景色一致（浅色 #eef0ec，深色 #171b1a）
    static let qimenBackground = UIColor { trait in
        trait.userInterfaceStyle == .dark
            ? UIColor(red: 0x17 / 255, green: 0x1b / 255, blue: 0x1a / 255, alpha: 1)
            : UIColor(red: 0xee / 255, green: 0xf0 / 255, blue: 0xec / 255, alpha: 1)
    }
}

/// 网页消息处理器会被 WKUserContentController 强引用，经这里转一下避免循环引用
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}

final class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    static let host = "qimen-ruby.vercel.app"
    static let home = URL(string: "https://\(host)/")!
    /// 当前的网页控制器，供 qimen:// 回调使用
    static weak var current: WebViewController?
    /// App 冷启动时回调可能比网页视图先到，先存着
    static var pendingURL: URL?

    static func open(_ url: URL) {
        if let current { current.handleOpenURL(url) } else { pendingURL = url }
    }

    private var webView: WKWebView!
    private let eventStore = EKEventStore()
    private let verifierKey = "qimen.loginVerifier"

    // MARK: - 网页视图

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default() // 登录 cookie、离线缓存都持久保存
        config.limitsNavigationsToAppBoundDomains = true
        // 网页据此认出 App（见 frontend/lib/app.ts）；保留 Safari 字样，避免网站当成旧浏览器
        config.applicationNameForUserAgent = "Version/17.0 Mobile/15E148 Safari/604.1 QimenApp/1.0"
        config.userContentController.add(WeakMessageHandler(self), name: "qimen")

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = .qimenBackground
        webView.scrollView.backgroundColor = .qimenBackground
        if #available(iOS 16.4, *) { webView.isInspectable = true } // Mac 上 Safari“开发”菜单可调试

        let refresh = UIRefreshControl()
        refresh.addTarget(self, action: #selector(pullToRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        Self.current = self
        if let url = Self.pendingURL {
            Self.pendingURL = nil
            handleOpenURL(url) // 换完会话会自己回到首页
        } else {
            webView.load(URLRequest(url: Self.home))
        }
    }

    @objc private func pullToRefresh(_ sender: UIRefreshControl) {
        if webView.url == nil || webView.url?.host != Self.host {
            webView.load(URLRequest(url: Self.home))
        } else {
            webView.reload()
        }
        sender.endRefreshing()
    }

    private static func isOurs(_ url: URL) -> Bool { url.scheme == "https" && url.host == host }

    /// 本站在 App 里打开，其他网站（Google 日历、古籍出处等）交给 Safari
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if Self.isOurs(url) || ["about", "blob", "data"].contains(url.scheme ?? "") {
            return decisionHandler(.allow)
        }
        if action.targetFrame?.isMainFrame ?? true {
            UIApplication.shared.open(url)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    /// target=_blank 与 window.open
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if Self.isOurs(url) { webView.load(action.request) } else { UIApplication.shared.open(url) }
        }
        return nil
    }

    /// 第一次打开就没网（还没有离线缓存）时给个提示
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let code = (error as NSError).code
        guard code != NSURLErrorCancelled else { return }
        let html = """
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <body style="font:17px/1.6 -apple-system;padding:32px;background:#eef0ec;color:#1d2422">
        <h2>无法连接</h2><p>第一次使用需要联网登录；之后断网也能排盘。</p>
        <p><a href="\(Self.home.absoluteString)">重试</a></p></body>
        """
        webView.loadHTMLString(html, baseURL: nil)
    }

    // 网页的 alert、confirm
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "好", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    /// 出行诀指南针：本站请求方向传感器时照常询问用户
    @available(iOS 15.0, *)
    func webView(_ webView: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.host == Self.host ? .prompt : .deny)
    }

    // MARK: - 网页发来的请求（frontend/lib/app.ts）

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == Self.host,
              let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "signin": signIn()
        case "calendar": addToCalendar(body["events"] as? [[String: Any]] ?? [])
        default: break
        }
    }

    // MARK: - 登录：到 Safari 登录，再用一次性 code 换会话（见 backend/qimen/auth.py）

    private static func base64url(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    private func signIn() {
        var bytes = [UInt8](repeating: 0, count: 32)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else { return }
        let verifier = Self.base64url(Data(bytes))
        let challenge = Self.base64url(Data(SHA256.hash(data: Data(verifier.utf8))))
        // App 去 Safari 期间可能被系统关掉，verifier 先存起来
        UserDefaults.standard.set(verifier, forKey: verifierKey)
        var url = URLComponents(string: "https://\(Self.host)/auth/app")!
        url.queryItems = [URLQueryItem(name: "challenge", value: challenge)]
        UIApplication.shared.open(url.url!)
    }

    /// qimen://auth?code=…
    func handleOpenURL(_ url: URL) {
        guard url.scheme == "qimen", url.host == "auth",
              let code = URLComponents(url: url, resolvingAgainstBaseURL: false)?
                  .queryItems?.first(where: { $0.name == "code" })?.value,
                let verifier = UserDefaults.standard.string(forKey: verifierKey) else { return }
        UserDefaults.standard.removeObject(forKey: verifierKey)
        var exchange = URLComponents(string: "https://\(Self.host)/api/auth/app-exchange")!
        exchange.queryItems = [URLQueryItem(name: "code", value: code), URLQueryItem(name: "verifier", value: verifier)]
        webView.load(URLRequest(url: exchange.url!))
    }

    // MARK: - 吉时写进系统日历

    private func addToCalendar(_ items: [[String: Any]]) {
        guard !items.isEmpty else { return }
        let done: (Bool, Error?) -> Void = { [weak self] granted, _ in
            DispatchQueue.main.async {
                guard let self else { return }
                guard granted else {
                    return self.notice("没有日历权限", "请到“设置 → 隐私与安全性 → 日历”允许奇门遁甲添加日程。")
                }
                self.saveEvents(items)
            }
        }
        if #available(iOS 17.0, *) {
            eventStore.requestWriteOnlyAccessToEvents(completion: done)
        } else {
            eventStore.requestAccess(to: .event, completion: done)
        }
    }

    private func saveEvents(_ items: [[String: Any]]) {
        guard let calendar = eventStore.defaultCalendarForNewEvents else {
            return notice("无法添加", "没有找到可用的日历。")
        }
        var saved = 0
        for item in items {
            guard let title = item["title"] as? String,
                  let start = (item["start"] as? NSNumber)?.doubleValue,
                  let end = (item["end"] as? NSNumber)?.doubleValue else { continue }
            let event = EKEvent(eventStore: eventStore)
            event.calendar = calendar
            event.title = title
            event.notes = item["notes"] as? String
            event.startDate = Date(timeIntervalSince1970: start / 1000)
            event.endDate = Date(timeIntervalSince1970: end / 1000)
            let minutes = (item["alarmMinutes"] as? NSNumber)?.doubleValue ?? 0
            event.addAlarm(EKAlarm(relativeOffset: -minutes * 60))
            do {
                try eventStore.save(event, span: .thisEvent, commit: false)
                saved += 1
            } catch {
                continue
            }
        }
        do {
            try eventStore.commit()
            notice("已加入日历", "\(saved) 个吉时已写进日历，到时会提醒你。")
        } catch {
            notice("添加失败", error.localizedDescription)
        }
    }

    private func notice(_ title: String, _ message: String) {
        let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "好", style: .default))
        present(alert, animated: true)
    }
}
