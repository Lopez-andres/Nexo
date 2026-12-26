// Ventana de Nexo para macOS (LOCAL-APP-001): arranca el servidor local al
// abrirse, muestra la aplicación y apaga todo al cerrarse.
import Cocoa
import WebKit

let port = ProcessInfo.processInfo.environment["NEXO_PORT"] ?? "3100"
let home = URL(string: "http://localhost:\(port)")!

final class Nexo: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private var window: NSWindow!
    private var web: WKWebView!
    private let service = Process()
    private let script = (Bundle.main.object(forInfoDictionaryKey: "NexoRepo") as! String) + "/scripts/mac/nexo-service.sh"
    private var pending = ""
    private var failure: String?
    private var stopping = false
    private var downloads: [ObjectIdentifier: URL] = [:]

    func applicationDidFinishLaunching(_ notification: Notification) {
        buildMenu()
        web = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 860),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Nexo"
        window.contentMinSize = NSSize(width: 420, height: 560)
        window.contentView = web
        window.center()
        window.setFrameAutosaveName("Nexo")
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        show("Arrancando Nexo…")
        startService()
    }

    private func show(_ message: String, working: Bool = true) {
        let spinner = working ? "<div class=s></div>" : ""
        let text = message.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
        web.loadHTMLString("""
        <meta charset=utf-8><style>:root{color-scheme:light dark}body{display:grid;place-content:center;justify-items:center;gap:18px;height:90vh;margin:0;padding:24px;font:15px -apple-system;text-align:center}
        .s{width:28px;height:28px;border:3px solid #8884;border-top-color:#1f7a5c;border-radius:50%;animation:g .8s linear infinite}@keyframes g{to{transform:rotate(1turn)}}</style>\(spinner)<div>\(text)</div>
        """, baseURL: nil)
    }

    private func startService() {
        let logURL = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Logs/Nexo.log")
        FileManager.default.createFile(atPath: logURL.path, contents: nil, attributes: [.posixPermissions: 0o600])
        let log = try? FileHandle(forWritingTo: logURL)
        let pipe = Pipe()
        service.executableURL = URL(fileURLWithPath: "/bin/zsh")
        service.arguments = [script, "start"]
        service.standardOutput = pipe
        service.standardError = pipe
        pipe.fileHandleForReading.readabilityHandler = { handle in
            let data = handle.availableData
            if data.isEmpty { handle.readabilityHandler = nil; return }
            try? log?.write(contentsOf: data)
            DispatchQueue.main.async { self.read(String(decoding: data, as: UTF8.self)) }
        }
        service.terminationHandler = { _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                if self.stopping { return }
                self.show((self.failure ?? "Nexo se detuvo.") + " Detalle en ~/Library/Logs/Nexo.log.", working: false)
            }
        }
        do { try service.run() } catch { show("No pude ejecutar el arranque de Nexo.", working: false) }
    }

    private func read(_ chunk: String) {
        pending += chunk
        var lines = pending.components(separatedBy: "\n")
        pending = lines.removeLast()
        for line in lines {
            if line.hasPrefix("@@") { show(String(line.dropFirst(2))) }
            else if line.hasPrefix("!!") { failure = String(line.dropFirst(2)) }
            else if line == "##servidor" { waitForServer() }
        }
    }

    private func waitForServer() {
        var request = URLRequest(url: home.appendingPathComponent("api/health"))
        request.timeoutInterval = 2
        URLSession.shared.dataTask(with: request) { _, response, _ in
            DispatchQueue.main.async {
                if self.stopping || !self.service.isRunning { return }
                if (response as? HTTPURLResponse)?.statusCode == 200 {
                    self.web.load(URLRequest(url: home))
                } else {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { self.waitForServer() }
                }
            }
        }.resume()
    }

    // Los enlaces externos van al navegador; «Descargar» guarda en Descargas.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { decisionHandler(.download); return }
        if let url = action.request.url, ["http", "https"].contains(url.scheme), url.host != "localhost" {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { NSWorkspace.shared.open(url) }
        return nil
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let folder = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        let name = (suggestedFilename as NSString).deletingPathExtension
        let ext = (suggestedFilename as NSString).pathExtension
        var target = folder.appendingPathComponent(suggestedFilename)
        var n = 2
        while FileManager.default.fileExists(atPath: target.path) {
            target = folder.appendingPathComponent("\(name) \(n)").appendingPathExtension(ext)
            n += 1
        }
        downloads[ObjectIdentifier(download)] = target
        completionHandler(target)
    }

    func downloadDidFinish(_ download: WKDownload) {
        if let file = downloads.removeValue(forKey: ObjectIdentifier(download)) {
            NSWorkspace.shared.activateFileViewerSelecting([file])
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if stopping { return .terminateLater }
        stopping = true
        window.orderOut(nil)
        let stop = Process()
        stop.executableURL = URL(fileURLWithPath: "/bin/zsh")
        stop.arguments = [script, "stop"] + (service.isRunning ? [String(service.processIdentifier)] : [])
        stop.terminationHandler = { _ in DispatchQueue.main.async { sender.reply(toApplicationShouldTerminate: true) } }
        do { try stop.run() } catch { return .terminateNow }
        return .terminateLater
    }

    @objc private func reload() { web.url?.host == "localhost" ? _ = web.reload() : () }
    @objc private func zoomIn() { web.pageZoom = min(web.pageZoom + 0.1, 2) }
    @objc private func zoomOut() { web.pageZoom = max(web.pageZoom - 0.1, 0.6) }
    @objc private func zoomReset() { web.pageZoom = 1 }

    // Sin menú «Edición», copiar y pegar no funcionan en la ventana.
    private func buildMenu() {
        let bar = NSMenu()
        func menu(_ title: String, _ items: [(String, Selector?, String)]) {
            let item = NSMenuItem()
            let sub = NSMenu(title: title)
            for (label, action, key) in items {
                if action == nil { sub.addItem(.separator()); continue }
                let entry = sub.addItem(withTitle: label, action: action, keyEquivalent: key)
                if [#selector(reload), #selector(zoomIn), #selector(zoomOut), #selector(zoomReset)].contains(action) { entry.target = self }
            }
            item.submenu = sub
            bar.addItem(item)
        }
        menu("Nexo", [("Ocultar Nexo", #selector(NSApplication.hide(_:)), "h"), ("", nil, ""), ("Salir de Nexo", #selector(NSApplication.terminate(_:)), "q")])
        menu("Edición", [("Deshacer", Selector(("undo:")), "z"), ("Rehacer", Selector(("redo:")), "Z"), ("", nil, ""),
                         ("Cortar", #selector(NSText.cut(_:)), "x"), ("Copiar", #selector(NSText.copy(_:)), "c"),
                         ("Pegar", #selector(NSText.paste(_:)), "v"), ("Seleccionar todo", #selector(NSText.selectAll(_:)), "a")])
        menu("Visualización", [("Recargar", #selector(reload), "r"), ("Acercar", #selector(zoomIn), "+"),
                               ("Alejar", #selector(zoomOut), "-"), ("Tamaño real", #selector(zoomReset), "0")])
        menu("Ventana", [("Minimizar", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Cerrar", #selector(NSWindow.performClose(_:)), "w")])
        NSApp.mainMenu = bar
    }
}

let app = NSApplication.shared
let delegate = Nexo()
app.delegate = delegate
app.setActivationPolicy(.regular)
let signals = [SIGTERM, SIGINT].map { number -> DispatchSourceSignal in
    signal(number, SIG_IGN)
    let source = DispatchSource.makeSignalSource(signal: number, queue: .main)
    // Fuera de la cola principal: si no, el cierre esperaría a un aviso que no puede entrar.
    source.setEventHandler { NSApp.perform(#selector(NSApplication.terminate(_:)), with: nil, afterDelay: 0) }
    source.resume()
    return source
}
app.run()
