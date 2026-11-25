import AppKit
import CoreGraphics
import Darwin
import Foundation
import ImageIO
import ScreenCaptureKit
import UniformTypeIdentifiers

struct CaptureRequest: Decodable {
    let schema: String
    let parentPid: pid_t
    let ownerPid: pid_t
    let executable: String
    let displayId: CGDirectDisplayID
    let displayFrame: [Double]
    let anchorFrame: [Double]
    let validUntilMilliseconds: Int64
}

struct CaptureResult: Encodable {
    let status: String
    var windowId: CGWindowID?
    var ownerPid: pid_t?
    var displayId: CGDirectDisplayID?
    var frame: [Double]?
    var pixels: [Int]?
    var capturedAtMilliseconds: Int64?
}

enum CaptureStop: Error { case invalidRequest, sourceChanged, permissionUnavailable, popupNotShareable, invalidImage }

private func nowMilliseconds() -> Int64 {
    return Int64(Date().timeIntervalSince1970 * 1000)
}

private func frame(_ components: [Double]) throws -> CGRect {
    guard components.count == 4 else { throw CaptureStop.invalidRequest }
    let rect = CGRect(x: components[0], y: components[1], width: components[2], height: components[3])
    guard finiteFrame(rect) else { throw CaptureStop.invalidRequest }
    return rect
}

private func onScreenWindows(ownedBy pid: pid_t) -> [PopupWindow] {
    let rows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], 0) as? [[String: Any]] ?? []
    return rows.compactMap { row in
        guard (row[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value == pid,
              let id = (row[kCGWindowNumber as String] as? NSNumber)?.uint32Value,
              let layer = (row[kCGWindowLayer as String] as? NSNumber)?.intValue,
              let dictionary = row[kCGWindowBounds as String] as? NSDictionary,
              let frame = CGRect(dictionaryRepresentation: dictionary as CFDictionary)
        else { return nil }
        let onScreen = (row[kCGWindowIsOnscreen as String] as? NSNumber)?.boolValue ?? false
        return PopupWindow(id: id, pid: pid, layer: layer, frame: frame, onScreen: onScreen)
    }
}

private func readRequest(_ path: String) throws -> (CaptureRequest, URL) {
    let url = URL(fileURLWithPath: path)
    let output = url.deletingLastPathComponent()
    let root = output.deletingLastPathComponent()
    let stage = root.deletingLastPathComponent()
    let cache = URL(fileURLWithPath: "/Users/taowang/projects/tockteam/.cache", isDirectory: true)
    guard url.path == path, url.resolvingSymlinksInPath().path == path,
          url.lastPathComponent == "owned-popup-request.json", output.lastPathComponent == "unpublished",
          root.lastPathComponent == "transition.noindex",
          stage.lastPathComponent.hasPrefix("raycast-installed-proof.noindex-"),
          stage.deletingLastPathComponent().path == cache.path
    else { throw CaptureStop.invalidRequest }
    var file = stat()
    guard lstat(path, &file) == 0, file.st_mode & S_IFMT == S_IFREG,
          file.st_mode & 0o777 == 0o600, file.st_uid == getuid(), file.st_nlink == 1,
          (1...4096).contains(file.st_size)
    else { throw CaptureStop.invalidRequest }
    var dir = stat()
    guard lstat(output.path, &dir) == 0, dir.st_mode & S_IFMT == S_IFDIR,
          dir.st_mode & 0o777 == 0o700, dir.st_uid == getuid()
    else { throw CaptureStop.invalidRequest }
    let request = try JSONDecoder().decode(CaptureRequest.self, from: Data(contentsOf: url))
    let expected = root.appendingPathComponent("Applications/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop").path
    let now = nowMilliseconds()
    guard request.schema == "tocklauncher-owned-popup-capture/v1", request.parentPid == getppid(),
          request.ownerPid > 1, request.ownerPid != request.parentPid, request.executable == expected,
          request.validUntilMilliseconds > now, request.validUntilMilliseconds <= now + 900_000
    else { throw CaptureStop.invalidRequest }
    return (request, output.appendingPathComponent("owned-appkit-menu.png"))
}

private func encodePNG(_ image: CGImage, to output: URL) throws {
    let contents = NSMutableData()
    guard let destination = CGImageDestinationCreateWithData(contents, UTType.png.identifier as CFString, 1, nil)
    else { throw CaptureStop.invalidImage }
    CGImageDestinationAddImage(destination, image, nil)
    guard CGImageDestinationFinalize(destination), contents.length > 24, contents.length <= 4_194_304
    else { throw CaptureStop.invalidImage }
    umask(0o077)
    try (contents as Data).write(to: output, options: .withoutOverwriting)
}

private func capture(_ candidate: PopupWindow, request: CaptureRequest, app: NSRunningApplication,
                     started: Date, display: CGRect, anchor: CGRect, output: URL) async throws -> CaptureResult {
    guard nowMilliseconds() < request.validUntilMilliseconds else { throw CaptureStop.sourceChanged }
    guard CGPreflightScreenCaptureAccess() else { throw CaptureStop.permissionUnavailable }
    let metadata = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: true)
    let windows = metadata.windows.filter { window in
        window.windowID == candidate.id && window.owningApplication?.processID == request.ownerPid
            && window.windowLayer == candidate.layer && window.frame == candidate.frame && window.isOnScreen
    }
    guard windows.count == 1 else { throw CaptureStop.popupNotShareable }
    let filter = SCContentFilter(desktopIndependentWindow: windows[0])
    let scale = Double(filter.pointPixelScale)
    guard scale.isFinite, (1...3).contains(scale) else { throw CaptureStop.invalidImage }
    let width = Int((candidate.frame.width * scale).rounded())
    let height = Int((candidate.frame.height * scale).rounded())
    guard width > 0, height > 0, width <= 4096, height <= 4096,
          width * height <= 6_000_000
    else { throw CaptureStop.invalidImage }
    let configuration = SCStreamConfiguration()
    configuration.width = width
    configuration.height = height
    configuration.showsCursor = false
    configuration.includeChildWindows = false
    configuration.ignoreShadowsSingleWindow = true
    let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: configuration)

    guard !app.isTerminated, app.launchDate == started, getppid() == request.parentPid,
          nowMilliseconds() < request.validUntilMilliseconds, CGDisplayBounds(request.displayId) == display
    else { throw CaptureStop.sourceChanged }
    let windowsNow = onScreenWindows(ownedBy: request.ownerPid)
    guard uniqueOwnedPopup(windowsNow, owner: request.ownerPid, popupLayer: candidate.layer,
                           display: display, anchor: anchor) == candidate
    else { throw CaptureStop.popupNotShareable }
    guard image.width == width, image.height == height else { throw CaptureStop.invalidImage }
    try encodePNG(image, to: output)
    return CaptureResult(status: "captured-owned-popup", windowId: candidate.id, ownerPid: request.ownerPid,
                         displayId: request.displayId,
                         frame: [candidate.frame.minX, candidate.frame.minY, candidate.frame.width, candidate.frame.height],
                         pixels: [image.width, image.height],
                         capturedAtMilliseconds: nowMilliseconds())
}

private func run(_ path: String) async throws -> CaptureResult {
    let (request, output) = try readRequest(path)
    let display = try frame(request.displayFrame), anchor = try frame(request.anchorFrame)
    guard display.contains(anchor), CGDisplayBounds(request.displayId) == display,
          CGDisplayIsBuiltin(request.displayId) == 0, CGDisplayIsMain(request.displayId) == 0,
          let app = NSRunningApplication(processIdentifier: request.ownerPid),
          let started = app.launchDate, !app.isTerminated,
          app.executableURL?.resolvingSymlinksInPath().path == request.executable
    else { throw CaptureStop.invalidRequest }
    guard CGPreflightScreenCaptureAccess() else { throw CaptureStop.permissionUnavailable }
    let clock = ContinuousClock()
    let deadline = clock.now + .seconds(240)
    let layer = Int(CGWindowLevelForKey(.popUpMenuWindow))
    var stableWindow: PopupWindow?
    var stableSince = clock.now

    while clock.now < deadline && nowMilliseconds() < request.validUntilMilliseconds {
        guard !app.isTerminated, app.launchDate == started, getppid() == request.parentPid
        else { throw CaptureStop.sourceChanged }
        let windows = onScreenWindows(ownedBy: request.ownerPid)
        let candidate = uniqueOwnedPopup(windows, owner: request.ownerPid, popupLayer: layer, display: display, anchor: anchor)
        if candidate != stableWindow {
            stableWindow = candidate
            stableSince = clock.now
        } else if let candidate, stableSince.duration(to: clock.now) >= .milliseconds(850) {
            do {
                return try await capture(candidate, request: request, app: app, started: started,
                                         display: display, anchor: anchor, output: output)
            }
            catch CaptureStop.popupNotShareable { stableSince = clock.now }
        }
        try await Task.sleep(for: .milliseconds(250))
    }
    return CaptureResult(status: "no-unique-shareable-owned-popup")
}

@main
struct Main {
    static func emit(_ result: CaptureResult) {
        let bytes = try! JSONEncoder().encode(result)
        print(String(decoding: bytes, as: UTF8.self))
    }

    static func main() async {
        let arguments = Array(CommandLine.arguments.dropFirst())
        if arguments == ["--self-test"] {
            do {
                try testPopupSelection()
                emit(CaptureResult(status: "selection-tests-passed"))
            } catch {
                emit(CaptureResult(status: "selection-test-failed"))
                exit(1)
            }
            return
        }
        guard arguments.count == 2, arguments[0] == "--capture" else {
            emit(CaptureResult(status: "invalid-invocation"))
            exit(1)
        }
        do { emit(try await run(arguments[1])) }
        catch CaptureStop.permissionUnavailable { emit(CaptureResult(status: "screen-capture-access-unavailable")) }
        catch CaptureStop.invalidRequest { emit(CaptureResult(status: "invalid-request")); exit(1) }
        catch CaptureStop.sourceChanged { emit(CaptureResult(status: "owned-window-changed")) }
        catch { emit(CaptureResult(status: "capture-unavailable")); exit(1) }
    }
}
