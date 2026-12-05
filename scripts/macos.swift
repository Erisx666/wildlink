import AppKit
import WebKit

final class LightPanel: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

final class WildLinkApp: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var panel: LightPanel!
    private var webView: WKWebView!
    private var status: NSStatusItem!
    private var menu: NSMenu!
    private var pauseItem: NSMenuItem!
    private var flockItem: NSMenuItem!
    private var definitionItem: NSMenuItem!
    private var visibilityItem: NSMenuItem!
    private var pointerTimer: Timer?
    private var pointerMonitor: Any?
    private var mouseDown: NSEvent?
    private var isDragging = false
    private var showingDialog = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        menu = NSMenu()
        let title = NSMenuItem(title: "野外来客 · 微光", action: nil, keyEquivalent: "")
        title.isEnabled = false
        menu.addItem(title)
        let provenance = NSMenuItem(title: "当前为模拟旅程 · 非实时信号", action: nil, keyEquivalent: "")
        provenance.isEnabled = false
        menu.addItem(provenance)
        menu.addItem(.separator())
        menu.addItem(withTitle: "去下一处远方", action: #selector(nextPlace), keyEquivalent: "")
        let environments = NSMenuItem(title: "让远方换一种颜色", action: nil, keyEquivalent: "")
        let choices = NSMenu()
        for (index, label) in ["湿地 · 青", "海洋 · 蓝", "森林 · 绿", "草地 · 金", "黄昏 · 暖白"].enumerated() {
            let item = NSMenuItem(title: label, action: #selector(selectPlace(_:)), keyEquivalent: "")
            item.tag = index
            choices.addItem(item)
        }
        environments.submenu = choices
        menu.addItem(environments)
        flockItem = NSMenuItem(title: "与鸟群同行", action: #selector(toggleFlock), keyEquivalent: "")
        menu.addItem(flockItem)
        definitionItem = NSMenuItem(title: "清晰轮廓 · 适合花背景", action: #selector(toggleDefinition), keyEquivalent: "")
        menu.addItem(definitionItem)
        pauseItem = NSMenuItem(title: "安静停留", action: #selector(togglePause), keyEquivalent: "")
        menu.addItem(pauseItem)
        visibilityItem = NSMenuItem(title: "暂时收起微光", action: #selector(toggleVisible), keyEquivalent: "")
        menu.addItem(visibilityItem)
        menu.addItem(withTitle: "带回屏幕右下角", action: #selector(resetPosition), keyEquivalent: "")
        menu.addItem(.separator())
        menu.addItem(withTitle: "这束光来自哪里", action: #selector(showAbout), keyEquivalent: "")
        menu.addItem(withTitle: "打开艺术小窗", action: #selector(openFullExperience), keyEquivalent: "")
        menu.addItem(withTitle: "退出微光", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        for item in menu.items where item.action != nil { item.target = self }
        choices.items.forEach { $0.target = self }
        menu.items.last?.target = NSApp
        status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        status.button?.image = NSImage(systemSymbolName: "sparkle", accessibilityDescription: "野外来客微光")
        status.button?.toolTip = "野外来客 · 微光：换色、暂停或退出"
        status.menu = menu

        let mobilePreview = CommandLine.arguments.contains("--mobile-preview")
        let webPreview = CommandLine.arguments.contains("--web-preview")
        panel = LightPanel(contentRect: NSRect(x: 0, y: 0, width: mobilePreview ? 320 : webPreview ? 1180 : 410, height: mobilePreview ? 700 : webPreview ? 760 : 330), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.title = "野外来客 · 透明微光"
        panel.level = .floating
        panel.isFloatingPanel = true
        panel.becomesKeyOnlyIfNeeded = true
        panel.backgroundColor = .clear
        panel.isOpaque = false
        panel.hasShadow = false
        panel.isReleasedWhenClosed = false
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        panel.acceptsMouseMovedEvents = true
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.add(self, name: "wildlinkAction")
        configuration.userContentController.add(self, name: "wildlinkDownload")
        webView = WKWebView(frame: panel.contentView!.bounds, configuration: configuration)
        webView.uiDelegate = self
        webView.navigationDelegate = self
        webView.autoresizingMask = [.width, .height]
        webView.setValue(false, forKey: "drawsBackground")
        webView.underPageBackgroundColor = .clear
        panel.contentView = webView
        guard let html = Bundle.main.url(forResource: "wildlink-companion", withExtension: "html") else { NSApp.terminate(nil); return }
        var url = URLComponents(url: html, resolvingAgainstBaseURL: false)!
        url.queryItems = (mobilePreview || webPreview) ? [] : [URLQueryItem(name: "desktop", value: "1")]
        if let poseIndex = CommandLine.arguments.firstIndex(of: "--pose"), poseIndex + 1 < CommandLine.arguments.count {
            url.queryItems?.append(URLQueryItem(name: "still", value: CommandLine.arguments[poseIndex + 1]))
        }
        if CommandLine.arguments.contains("--diagnostics") {
            url.queryItems?.append(URLQueryItem(name: "flock", value: CommandLine.arguments.contains("--flock") ? "1" : "0"))
            url.queryItems?.append(URLQueryItem(name: "definition", value: CommandLine.arguments.contains("--soft") ? "soft" : "clear"))
        }
        if CommandLine.arguments.contains("--canvas") { url.queryItems?.append(URLQueryItem(name: "renderer", value: "2d")) }
        if CommandLine.arguments.contains("--reduced-motion") { url.queryItems?.append(URLQueryItem(name: "reduced", value: "1")) }
        if let phaseIndex = CommandLine.arguments.firstIndex(of: "--phase"), phaseIndex + 1 < CommandLine.arguments.count {
            url.queryItems?.append(URLQueryItem(name: "phase", value: CommandLine.arguments[phaseIndex + 1]))
        }
        webView.loadFileURL(url.url!, allowingReadAccessTo: html.deletingLastPathComponent())
        resetPosition()
        panel.orderFrontRegardless()
        print("WildLink desktop window created: borderless=true, opaque=\(panel.isOpaque), visible=\(panel.isVisible), shadow=\(panel.hasShadow)")
        fflush(stdout)
        pointerMonitor = NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDown, .leftMouseUp]) { [weak self] event in
            if event.window === self?.panel && event.type == .leftMouseDown { self?.mouseDown = event }
            if event.type == .leftMouseUp { self?.isDragging = false }
            return event
        }
        if !mobilePreview && !webPreview { pointerTimer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in self?.updateHitRegion() } }
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(willSleep), name: NSWorkspace.willSleepNotification, object: nil)
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(didWake), name: NSWorkspace.didWakeNotification, object: nil)
    }

    private func script(_ code: String) { webView.evaluateJavaScript(code, completionHandler: nil) }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let diagnosticIndex = CommandLine.arguments.firstIndex(of: "--diagnostics"), diagnosticIndex + 1 < CommandLine.arguments.count else { return }
        let directory = URL(fileURLWithPath: CommandLine.arguments[diagnosticIndex + 1], isDirectory: true)
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        if let backdropIndex = CommandLine.arguments.firstIndex(of: "--backdrop"), backdropIndex + 1 < CommandLine.arguments.count {
            let kind = CommandLine.arguments[backdropIndex + 1]
            let background = kind == "white" ? "#f5f4ee" : kind == "dark" ? "#080b0c" : "repeating-conic-gradient(#e7dab6 0% 25%,#718c7e 0% 50%) 0 0 / 70px 70px"
            script("document.body.style.setProperty('background', '\(background)', 'important')")
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
            guard let self else { return }
            self.webView.evaluateJavaScript("JSON.stringify((()=>{const api=window.wildlink;const before=api?.current();api?.choose(1);const ocean=api?.current();const colourSwitch=ocean?.environment.habitat==='ocean'&&ocean.appearance.color==='#72a9df';api?.choose(0);const pauseBefore=document.querySelector('#pause').getAttribute('aria-pressed');api?.pause();const paused=document.querySelector('#pause').getAttribute('aria-pressed')!==pauseBefore;api?.pause();const visual=api.visual();api.flock(!visual.flock);const flockSwitch=api.visual().flock!==visual.flock;api.flock(visual.flock);api.definition(!visual.definition);const contrastSwitch=api.visual().definition!==visual.definition;api.definition(visual.definition);return {ready:document.documentElement.dataset.ready,renderer:document.querySelector('#light').dataset.renderer,form:document.querySelector('#light').dataset.form,background:getComputedStyle(document.body).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth,visual:api.visual(),flightTime:document.querySelector('#light').dataset.flightTime,checks:{colourSwitch,paused,flockSwitch,contrastSwitch,controls:document.querySelectorAll('#stops button').length===5},signal:before}})())") { result, error in
                let state = result as? String ?? "{\"error\":\"renderer did not report ready\"}"
                try? state.write(to: directory.appendingPathComponent("runtime.json"), atomically: true, encoding: .utf8)
                print("WildLink renderer: \(state)")
                if let error { print("Renderer evaluation: \(error.localizedDescription)") }
                fflush(stdout)
            }
            for (frame, delay) in [0.0, 0.27, 0.54].enumerated() {
                DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
                    let configuration = WKSnapshotConfiguration()
                    configuration.rect = self.webView.bounds
                    self.webView.takeSnapshot(with: configuration) { image, error in
                        if let image, let data = image.tiffRepresentation, let bitmap = NSBitmapImageRep(data: data), let png = bitmap.representation(using: .png, properties: [:]) {
                            try? png.write(to: directory.appendingPathComponent(frame == 0 ? "desktop-light.png" : "flight-\(frame).png"))
                            print("Native flight frame \(frame) exported")
                        } else { print("Native snapshot: \(error?.localizedDescription ?? "unavailable")") }
                        fflush(stdout)
                    }
                }
            }
        }
    }
    @objc private func nextPlace() { script("window.wildlink?.next()") }
    @objc private func selectPlace(_ sender: NSMenuItem) { script("window.wildlink?.choose(\(sender.tag))") }
    @objc private func toggleFlock() { script("window.wildlink?.flock()") }
    @objc private func toggleDefinition() { script("window.wildlink?.definition()") }
    @objc private func togglePause() { script("window.wildlink?.pause()") }
    @objc private func resetPosition() {
        let screen = panel.screen ?? NSScreen.main
        guard let screen else { return }
        let frame = screen.visibleFrame
        panel.setFrameOrigin(NSPoint(x: frame.maxX - panel.frame.width - 20, y: frame.minY + 35))
        panel.orderFrontRegardless()
    }
    @objc private func toggleVisible() {
        if panel.isVisible {
            script("window.wildlink?.active(false)")
            panel.orderOut(nil)
            visibilityItem.title = "让微光回来"
        } else {
            panel.orderFrontRegardless()
            script("window.wildlink?.active(true)")
            visibilityItem.title = "暂时收起微光"
        }
    }
    @objc private func showAbout() {
        showingDialog = true
        panel.ignoresMouseEvents = false
        panel.orderFrontRegardless()
        script("window.wildlink?.about()")
    }
    @objc private func openFullExperience() {
        if let url = Bundle.main.url(forResource: "wildlink-companion", withExtension: "html") { NSWorkspace.shared.open(url) }
    }
    @objc private func willSleep() { script("window.wildlink?.active(false)") }
    @objc private func didWake() { if panel.isVisible { script("window.wildlink?.active(true)") } }
    private func updateHitRegion() {
        guard panel.isVisible, !showingDialog, !isDragging, NSEvent.pressedMouseButtons & 1 == 0 else { return }
        let mouse = NSEvent.mouseLocation
        let x = (mouse.x - panel.frame.midX) / (panel.frame.width * 0.48)
        let y = (mouse.y - panel.frame.midY) / (panel.frame.height * 0.43)
        panel.ignoresMouseEvents = x*x + y*y > 1.0
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let data = message.body as? [String: Any] else { return }
        if message.name == "wildlinkAction", let action = data["action"] as? String {
            if action == "drag", let event = mouseDown {
                isDragging = true
                panel.ignoresMouseEvents = false
                panel.performDrag(with: event)
                isDragging = false
                mouseDown = nil
            } else if action == "menu" {
                status.button?.performClick(nil)
            } else if action == "flightChanged", let flock = data["flock"] as? Bool, let definition = data["definition"] as? Bool {
                flockItem.state = flock ? .on : .off
                definitionItem.state = definition ? .on : .off
                if !CommandLine.arguments.contains("--mobile-preview") && !CommandLine.arguments.contains("--web-preview") {
                    let size = NSSize(width: flock ? 560 : 410, height: flock ? 390 : 330)
                    if panel.frame.size != size {
                        var frame = panel.frame
                        frame.origin.x += (frame.width - size.width) / 2
                        frame.origin.y += (frame.height - size.height) / 2
                        frame.size = size
                        if let screen = panel.screen ?? NSScreen.main {
                            frame.origin.x = max(screen.visibleFrame.minX, min(frame.origin.x, screen.visibleFrame.maxX - size.width))
                            frame.origin.y = max(screen.visibleFrame.minY, min(frame.origin.y, screen.visibleFrame.maxY - size.height))
                        }
                        panel.setFrame(frame, display: true)
                    }
                }
            } else if action == "pauseChanged", let paused = data["paused"] as? Bool {
                pauseItem.state = paused ? .on : .off
            } else if action == "dialogClosed" {
                showingDialog = false
            }
        } else if message.name == "wildlinkDownload", let content = data["content"] as? String, let name = data["name"] as? String {
            let save = NSSavePanel()
            save.nameFieldStringValue = (name as NSString).lastPathComponent
            NSApp.activate(ignoringOtherApps: true)
            save.beginSheetModal(for: panel) { result in
                guard result == .OK, let url = save.url else { return }
                do { try content.write(to: url, atomically: true, encoding: .utf8) }
                catch { NSAlert(error: error).runModal() }
            }
        }
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let open = NSOpenPanel()
        open.canChooseDirectories = false
        open.allowsMultipleSelection = false
        NSApp.activate(ignoringOtherApps: true)
        open.beginSheetModal(for: panel) { result in completionHandler(result == .OK ? open.urls : nil) }
    }
    func applicationWillTerminate(_ notification: Notification) {
        pointerTimer?.invalidate()
        if let pointerMonitor { NSEvent.removeMonitor(pointerMonitor) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}

let app = NSApplication.shared
let delegate = WildLinkApp()
app.delegate = delegate
app.run()
