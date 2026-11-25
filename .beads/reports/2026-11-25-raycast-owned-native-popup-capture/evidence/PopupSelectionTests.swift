import CoreGraphics
import Foundation

struct PopupTestFailure: Error, CustomStringConvertible {
    let description: String
}

func testPopupSelection() throws {
    let owner: pid_t = 707
    let layer = Int(CGWindowLevelForKey(.popUpMenuWindow))
    let display = CGRect(x: 1512, y: 148, width: 1194, height: 834)
    let anchor = CGRect(x: 2520, y: 153, width: 65, height: 22)
    func popup(_ id: CGWindowID = 17, pid: pid_t? = nil, level: Int? = nil,
               x: CGFloat = 2410, y: CGFloat = 176, height: CGFloat = 136, visible: Bool = true) -> PopupWindow {
        PopupWindow(id: id, pid: pid ?? owner, layer: level ?? layer,
                    frame: CGRect(x: x, y: y, width: 240, height: height), onScreen: visible)
    }
    func select(_ windows: [PopupWindow], anchor at: CGRect? = nil) -> PopupWindow? {
        uniqueOwnedPopup(windows, owner: owner, popupLayer: layer, display: display, anchor: at ?? anchor)
    }
    let root = popup()
    let checks: [(String, Bool)] = [
        ("one owned anchored popup", select([root]) == root),
        ("reject another app", select([popup(pid: owner + 1)]) == nil),
        ("reject ordinary windows", select([popup(level: 0)]) == nil),
        ("reject off-screen windows", select([popup(visible: false)]) == nil),
        ("reject windows crossing the display edge", select([popup(x: 2530)]) == nil),
        ("reject the loading placeholder", select([popup(height: 23)]) == nil),
        ("reject a different anchor", select([root], anchor: CGRect(x: 1740, y: 153, width: 60, height: 22)) == nil),
        ("reject overlapping ambiguity", select([root, popup(19)]) == nil),
        ("ignore unrelated candidates", select([popup(19, pid: owner + 1), root]) == root),
        ("reject a remote popup", select([popup(y: 500)]) == nil),
    ]
    if let failed = checks.first(where: { !$0.1 }) { throw PopupTestFailure(description: failed.0) }
}
