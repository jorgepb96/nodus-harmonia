import SwiftUI
import UniformTypeIdentifiers
import WebKit

@main
struct HarmoniaApp: App {
  var body: some Scene {
    // The page draws up to the edges and keeps clear of the notch and the home bar by itself.
    WindowGroup { WebScreen().ignoresSafeArea().background(Color("Launch")) }
  }
}

struct WebScreen: UIViewRepresentable {
  func makeCoordinator() -> Links { Links() }

  func makeUIView(context: Context) -> WKWebView {
    let settings = WKWebViewConfiguration()
    settings.setURLSchemeHandler(Files(), forURLScheme: Files.scheme)
    settings.allowsInlineMediaPlayback = true
    settings.mediaTypesRequiringUserActionForPlayback = []
    #if DEBUG
    // To open a given screen from `simctl launch`, for the screenshots.
    if let script = ProcessInfo.processInfo.environment["HARMONIA_SCRIPT"] {
      let code = "window.__router = (go) => { window.__go = go; }; addEventListener('load', () => { \(script) });"
      settings.userContentController.addUserScript(WKUserScript(source: code, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    #endif
    let sync = SyncBridge()
    settings.userContentController.addScriptMessageHandler(sync, contentWorld: .page, name: SyncBridge.name)
    let midi = MidiBridge()
    settings.userContentController.addScriptMessageHandler(midi, contentWorld: .page, name: MidiBridge.name)
    let view = WKWebView(frame: .zero, configuration: settings)
    sync.view = view
    midi.view = view
    view.uiDelegate = context.coordinator
    view.navigationDelegate = context.coordinator
    view.isOpaque = false
    view.backgroundColor = UIColor(named: "Launch")
    view.scrollView.contentInsetAdjustmentBehavior = .never
    view.scrollView.isScrollEnabled = false
    view.allowsLinkPreview = false
    view.scrollView.delegate = context.coordinator
    #if DEBUG
    view.isInspectable = true
    #endif
    view.load(URLRequest(url: URL(string: "\(Files.scheme)://localhost/index.html")!))
    return view
  }

  func updateUIView(_ view: WKWebView, context: Context) {}
}

/// The app's own pages stay here; any other address opens in the browser.
final class Links: NSObject, WKNavigationDelegate, WKUIDelegate, UIScrollViewDelegate {
  /// It is an app and not a page: two fingers do not enlarge it.
  func scrollViewWillBeginZooming(_ scrollView: UIScrollView, with view: UIView?) { scrollView.pinchGestureRecognizer?.isEnabled = false }

  /// The system has already asked about the microphone; the page does not ask again.
  func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
    decisionHandler(origin.protocol == Files.scheme && type == .microphone ? .grant : .deny)
  }

  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
    return nil
  }

  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
    guard let url = action.request.url, url.scheme != Files.scheme, url.scheme != "about", url.scheme != "blob" else { return decisionHandler(.allow) }
    if url.scheme == "https" || url.scheme == "mailto" { UIApplication.shared.open(url) }
    decisionHandler(.cancel)
  }
}

/// Serves the files that travel with the app, and nothing outside their folder.
final class Files: NSObject, WKURLSchemeHandler {
  static let scheme = "harmonia"
  /// A file of the app by its address, never one from outside it.
  static func local(_ path: String) -> URL? {
    let root = Bundle.main.resourceURL!.appendingPathComponent("dist-ios", isDirectory: true).standardizedFileURL, file = root.appendingPathComponent(path).standardizedFileURL
    return file.path.hasPrefix(root.path + "/") ? file : nil
  }
  private let root = Bundle.main.resourceURL!.appendingPathComponent("dist-ios", isDirectory: true).standardizedFileURL
  private static let types = ["js": "text/javascript", "mjs": "text/javascript", "wasm": "application/wasm", "json": "application/json", "webmanifest": "application/manifest+json", "mxl": "application/octet-stream", "woff2": "font/woff2"]

  func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
    let url = task.request.url!, path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
    let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
    guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
      task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
      task.didFinish()
      return
    }
    let type = Self.types[file.pathExtension] ?? UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
    task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": String(data.count)])!)
    task.didReceive(data)
    task.didFinish()
  }

  func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {}
}
