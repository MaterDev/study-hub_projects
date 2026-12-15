import AppKit
import CoreMedia
import CoreVideo
import ScreenCaptureKit

/// Records the wallpaper windows with ScreenCaptureKit and reports, per display,
/// how many refreshes each distinct picture actually stayed on screen.
/// Independent of the player's own log: it measures composited output.
///   probe [seconds] [outdir]
/// Writes one JPEG per display to outdir if given.

let seconds = Double(CommandLine.arguments.dropFirst().first ?? "") ?? 12
let outDir = CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : nil

let timebase: mach_timebase_info_data_t = {
    var t = mach_timebase_info_data_t()
    mach_timebase_info(&t)
    return t
}()
func secondsFrom(mach: UInt64) -> Double {
    Double(mach) * Double(timebase.numer) / Double(timebase.denom) / 1e9
}

final class Recorder: NSObject, SCStreamOutput {
    let name: String
    let hz: Double
    var changes: [Double] = []
    var lastSum: UInt64 = 0
    var completes = 0
    var saved = false
    let lock = NSLock()

    init(name: String, hz: Double) {
        self.name = name
        self.hz = hz
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen,
              let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
              let info = attachments.first,
              let raw = info[.status] as? Int, SCFrameStatus(rawValue: raw) == .complete,
              let pb = CMSampleBufferGetImageBuffer(sample) else { return }
        let displayTime = (info[.displayTime] as? UInt64).map(secondsFrom(mach:))
            ?? CMSampleBufferGetPresentationTimeStamp(sample).seconds
        CVPixelBufferLockBaseAddress(pb, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(pb) else { return }
        let bytes = CVPixelBufferGetBytesPerRow(pb) * CVPixelBufferGetHeight(pb)
        let p = base.assumingMemoryBound(to: UInt32.self)
        var sum: UInt64 = 0
        var i = 0
        while i < bytes / 4 {
            sum = sum &* 31 &+ UInt64(p[i])
            i += 97
        }
        lock.lock()
        completes += 1
        if sum != lastSum {
            changes.append(displayTime)
            lastSum = sum
        }
        lock.unlock()
        if !saved, let outDir, changes.count == 30 {
            saved = true
            let ci = CIImage(cvPixelBuffer: pb)
            let ctx = CIContext()
            let url = URL(fileURLWithPath: outDir).appendingPathComponent("probe-\(name).jpg")
            try? ctx.writeJPEGRepresentation(of: ci, to: url, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
        }
    }

    func report() -> String {
        lock.lock()
        defer { lock.unlock() }
        guard changes.count > 2 else { return "\(name): \(changes.count) picture changes (window hidden or covered?)" }
        var hist: [Int: Int] = [:]
        var longGaps = 0
        for (a, b) in zip(changes, changes.dropFirst()) {
            let r = Int(((b - a) * hz).rounded())
            if r > 30 { longGaps += 1; continue }
            hist[r, default: 0] += 1
        }
        let total = hist.values.reduce(0, +)
        if ProcessInfo.processInfo.environment["DUMP"] != nil {
            let ms = zip(changes, changes.dropFirst()).prefix(120).map { String(format: "%.1f", ($1 - $0) * 1000) }
            print("\(name) deltas ms: " + ms.joined(separator: " "))
        }
        let text = hist.keys.sorted().map { "\($0)x\(hist[$0]!)" }.joined(separator: " ")
        return String(format: "%@ %.0fHz: %d picture changes, refreshes held: %@ (pauses >30 refreshes: %d)",
                      name, hz, total, text, longGaps)
    }
}

@main
struct Probe {
    static func main() async throws {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
        let ours = content.windows.filter {
            $0.owningApplication?.applicationName == "FiguresWallpaper" || $0.title == "Figures Wallpaper"
        }
        guard !ours.isEmpty else {
            print("no wallpaper windows found")
            return
        }
        var streams: [SCStream] = []
        var recorders: [Recorder] = []
        for display in content.displays {
            let mine = ours.filter { display.frame.contains(CGPoint(x: $0.frame.midX, y: $0.frame.midY)) }
            guard !mine.isEmpty else { continue }
            let hz = CGDisplayCopyDisplayMode(display.displayID)?.refreshRate ?? 60
            let filter = SCContentFilter(display: display, including: mine)
            let config = SCStreamConfiguration()
            config.width = 640
            config.height = Int(640 * display.frame.height / display.frame.width)
            config.minimumFrameInterval = CMTime(value: 1, timescale: CMTimeScale(max(60, hz)))
            config.queueDepth = 8
            config.showsCursor = false
            config.pixelFormat = kCVPixelFormatType_32BGRA
            let name = CGDisplayIsBuiltin(display.displayID) != 0 ? "builtin" : "display\(display.displayID)"
            let recorder = Recorder(name: name, hz: hz > 1 ? hz : 60)
            let stream = SCStream(filter: filter, configuration: config, delegate: nil)
            try stream.addStreamOutput(recorder, type: .screen, sampleHandlerQueue: DispatchQueue(label: name))
            try await stream.startCapture()
            streams.append(stream)
            recorders.append(recorder)
        }
        try await Task.sleep(nanoseconds: UInt64(seconds * 1e9))
        for stream in streams { try? await stream.stopCapture() }
        for recorder in recorders { print(recorder.report()) }
    }
}
