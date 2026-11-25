import CoreGraphics

struct PopupWindow: Equatable {
    let id: CGWindowID
    let pid: pid_t
    let layer: Int
    let frame: CGRect
    let onScreen: Bool
}

func uniqueOwnedPopup(
    _ windows: [PopupWindow], owner: pid_t, popupLayer: Int, display: CGRect, anchor: CGRect
) -> PopupWindow? {
    guard finiteFrame(display), finiteFrame(anchor), display.contains(anchor) else { return nil }
    let candidates = windows.filter { window in
        let frame = window.frame
        return window.id != 0 && window.pid == owner && window.layer == popupLayer && window.onScreen
            && finiteFrame(frame) && display.contains(frame)
            && (48...1600).contains(frame.width) && (64...1200).contains(frame.height)
            && frame.minX - 8 <= anchor.midX && anchor.midX <= frame.maxX + 8
            && abs(frame.minY - anchor.maxY) <= max(12, anchor.height)
    }
    return candidates.count == 1 ? candidates[0] : nil
}

func finiteFrame(_ rect: CGRect) -> Bool {
    return [rect.minX, rect.minY, rect.width, rect.height].allSatisfy { $0.isFinite }
        && rect.width > 0 && rect.height > 0
}
