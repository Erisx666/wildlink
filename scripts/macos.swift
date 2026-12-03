import AppKit
import WebKit

final class WildLinkApp: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private var window: NSWindow!
    private var webView: WKWebView!

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        let menu = NSMenu()
        let appMenuItem = NSMenuItem()
        menu.addItem(appMenuItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "关于野外来客", action: #selector(showAbout), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "退出野外来客", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu
        let editItem = NSMenuItem()
        menu.addItem(editItem)
        let edit = NSMenu(title: "编辑")
        edit.addItem(withTitle: "撤销", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "剪切", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "复制", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "粘贴", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "全选", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit
        let companionItem = NSMenuItem()
        menu.addItem(companionItem)
        let companion = NSMenu(title: "陪伴")
        let topmost = NSMenuItem(title: "小窗置顶", action: #selector(toggleTopmost(_:)), keyEquivalent: "t")
        topmost.state = .on
        companion.addItem(topmost)
        companion.addItem(withTitle: "打开完整体验", action: #selector(openFullExperience), keyEquivalent: "o")
        companionItem.submenu = companion
        NSApp.mainMenu = menu

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 430, height: 490), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "野外来客 · 给远方留一扇窗"
        window.minSize = NSSize(width: 340, height: 465)
        window.level = .floating
        window.isReleasedWhenClosed = false
        window.setFrameAutosaveName("WildLinkCompanion")
        window.center()
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.add(self, name: "wildlinkDownload")
        webView = WKWebView(frame: window.contentView!.bounds, configuration: configuration)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        window.contentView?.addSubview(webView)
        guard let html = Bundle.main.url(forResource: "wildlink-companion", withExtension: "html") else { NSApp.terminate(nil); return }
        var url = URLComponents(url: html, resolvingAgainstBaseURL: false)!
        url.queryItems = [URLQueryItem(name: "companion", value: "1")]
        webView.loadFileURL(url.url!, allowingReadAccessTo: html.deletingLastPathComponent())
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc private func toggleTopmost(_ sender: NSMenuItem) {
        let enabled = sender.state != .on
        window.level = enabled ? .floating : .normal
        sender.state = enabled ? .on : .off
    }

    @objc private func showAbout() {
        webView.evaluateJavaScript("document.querySelector('#about-dialog').showModal()", completionHandler: nil)
    }

    @objc private func openFullExperience() {
        if let url = Bundle.main.url(forResource: "wildlink-companion", withExtension: "html") { NSWorkspace.shared.open(url) }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "wildlinkDownload", let data = message.body as? [String: Any], let content = data["content"] as? String, let name = data["name"] as? String else { return }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = (name as NSString).lastPathComponent
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { result in
            guard result == .OK, let url = panel.url else { return }
            do { try content.write(to: url, atomically: true, encoding: .utf8) }
            catch { NSAlert(error: error).runModal() }
        }
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = false
        panel.beginSheetModal(for: window) { result in completionHandler(result == .OK ? panel.urls : nil) }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

let app = NSApplication.shared
let delegate = WildLinkApp()
app.delegate = delegate
app.run()
