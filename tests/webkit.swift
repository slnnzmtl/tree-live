// A window with the page in WebKit, as in the Mac app, for webkit.test.mjs. It
// stands outside every screen, takes no focus, and keeps nothing it stores.
//
//   webkit <page.html> <width> <height>
//
// Reads one JSON command per line and answers each with one line,
// {"value": …} or {"error": "…"}, after a first {"value": "loaded"}:
//   {"eval": "<expression>"}                 its value
//   {"size": [w, h]}                         gives the page another size
//   {"mouse": "down" | "up", "at": [x, y]}   the left button, in CSS pixels
// It ends when its input does, so it never outlives the test.
import AppKit
import WebKit

func answer(_ o: [String: Any]) {
  let line = try! JSONSerialization.data(withJSONObject: o)
  FileHandle.standardOutput.write(line + Data([10]))
}

// AppKit moves windows back onto a screen and cuts them to its size.
final class FarWindow: NSWindow {
  override func constrainFrameRect(_ r: NSRect, to screen: NSScreen?) -> NSRect { r }
  override var canBecomeKey: Bool { true }
}

final class Page: NSObject, WKNavigationDelegate {
  let window: FarWindow, view: WKWebView

  init(width: Double, height: Double) {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    if #available(macOS 14.0, *) { config.preferences.inactiveSchedulingPolicy = .none }
    let box = NSRect(x: 0, y: 0, width: width, height: height)
    view = WKWebView(frame: box, configuration: config)
    window = FarWindow(contentRect: box.offsetBy(dx: -30000, dy: -30000), styleMask: .borderless, backing: .buffered, defer: false)
    super.init()
    view.navigationDelegate = self
    window.contentView = view
    window.orderBack(nil)
  }

  func webView(_ v: WKWebView, didFinish n: WKNavigation!) { answer(["value": "loaded"]) }
  func webView(_ v: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { fail(e) }
  func webView(_ v: WKWebView, didFail n: WKNavigation!, withError e: Error) { fail(e) }
  func webViewWebContentProcessDidTerminate(_ v: WKWebView) { answer(["error": "the page process ended"]); exit(1) }
  func fail(_ e: Error) { answer(["error": "\(e)"]); exit(1) }

  func run(_ line: String) {
    guard let o = (try? JSONSerialization.jsonObject(with: Data(line.utf8))) as? [String: Any] else { return answer(["error": "not a command: \(line)"]) }
    if let js = o["eval"] as? String {
      view.evaluateJavaScript(js) { value, error in
        if let e = error as NSError? { answer(["error": e.userInfo["WKJavaScriptExceptionMessage"] ?? "\(e)"]) }
        else { answer(["value": value ?? NSNull()]) }
      }
    } else if let s = o["size"] as? [Double], s.count == 2 {
      window.setContentSize(NSSize(width: s[0], height: s[1]))
      answer(["value": [view.frame.width, view.frame.height]])
    } else if let kind = o["mouse"] as? String, let p = o["at"] as? [Double], p.count == 2 {
      let down = kind == "down"
      let e = NSEvent.mouseEvent(with: down ? .leftMouseDown : .leftMouseUp, location: NSPoint(x: p[0], y: view.frame.height - p[1]), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: down ? 1 : 0)!
      // Straight to the view: a window that is not in front keeps the first click to itself.
      if down { view.mouseDown(with: e) } else { view.mouseUp(with: e) }
      answer(["value": NSNull()])
    } else { answer(["error": "not a command: \(line)"]) }
  }
}

let args = CommandLine.arguments
guard args.count == 4, let width = Double(args[2]), let height = Double(args[3]) else { fputs("usage: webkit <page.html> <width> <height>\n", stderr); exit(2) }
let file = URL(fileURLWithPath: args[1])
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let page = Page(width: width, height: height)
page.view.loadFileURL(file, allowingReadAccessTo: file.deletingLastPathComponent())
Thread.detachNewThread {
  while let line = readLine() { DispatchQueue.main.async { page.run(line) } }
  exit(0)
}
app.run()
