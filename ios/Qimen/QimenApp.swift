import SwiftUI

/// 奇门遁甲 iPhone App：全屏网页视图打开 https://qimen-ruby.vercel.app ，与网页版同一套功能。
/// 网页做不到的事由 App 补上：到 Safari 登录（Google 不允许在 App 内嵌网页里登录）、把吉时写进系统日历。
@main
struct QimenApp: App {
    var body: some Scene {
        WindowGroup {
            WebContainer()
                .ignoresSafeArea()
                .onOpenURL { url in WebViewController.open(url) }
        }
    }
}

struct WebContainer: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebViewController { WebViewController() }
    func updateUIViewController(_ controller: WebViewController, context: Context) {}
}
