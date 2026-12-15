import AppKit
import AVFoundation
import CoreMedia
import CoreVideo
import QuartzCore

/// Plays one file, unchanged, behind the desktop icons on every display.
///
/// Playback goes through AVPlayer and AVPlayerLayer: the same pipeline QuickTime
/// uses, and what working Mac live-wallpaper apps use (LivePaper, wallpaperd).
/// One shared player feeds a video layer on each screen. The system decodes,
/// paces and composites the frames; this program draws nothing itself.
/// (An earlier Metal renderer is kept in archive/ for reference.)
///
/// If video/still.jpg exists, the player finds the frame that matches it,
/// fades into the still there, holds it, then fades back into the motion.

let videoURL: URL = {
    if CommandLine.arguments.count > 1 {
        return URL(fileURLWithPath: CommandLine.arguments[1])
    }
    let exe = URL(fileURLWithPath: CommandLine.arguments[0]).resolvingSymlinksInPath()
    return exe.deletingLastPathComponent().appendingPathComponent("video/loop.mp4")
}()
let stillURL = videoURL.deletingLastPathComponent().appendingPathComponent("still.jpg")
let holdSeconds = Double(ProcessInfo.processInfo.environment["FIGURES_HOLD_SECONDS"] ?? "") ?? 30
let fadeSeconds = 0.5

func log(_ text: String) {
    fputs(text + "\n", stderr)
    fflush(stderr)
}

// MARK: - Still matching

struct StillPlan {
    let image: CGImage
    /// When to start fading into the still, and when the still is fully up.
    let fadeStart: CMTime
    let matchTime: CMTime
    let hold: Double
    /// After the hold, start again from 0 instead of continuing. Used when the
    /// match is near the end: the still then covers the clip's loop seam.
    let resumeAtStart: Bool
}

enum StillMatcher {
    static let tw = 64, th = 36

    static func thumb(_ image: CGImage) -> [Float] {
        var px = [UInt8](repeating: 0, count: tw * th * 4)
        px.withUnsafeMutableBytes { raw in
            guard let ctx = CGContext(
                data: raw.baseAddress, width: tw, height: th, bitsPerComponent: 8, bytesPerRow: tw * 4,
                space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return }
            ctx.interpolationQuality = .high
            ctx.draw(image, in: CGRect(x: 0, y: 0, width: tw, height: th))
        }
        return (0..<(tw * th)).map { i in
            0.299 * Float(px[i * 4]) + 0.587 * Float(px[i * 4 + 1]) + 0.114 * Float(px[i * 4 + 2])
        }
    }

    static func image(_ pb: CVPixelBuffer) -> CGImage? {
        CVPixelBufferLockBaseAddress(pb, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(pb) else { return nil }
        return CGContext(
            data: base,
            width: CVPixelBufferGetWidth(pb), height: CVPixelBufferGetHeight(pb),
            bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pb),
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        )?.makeImage()
    }

    /// Decodes the clip once and returns the frame that looks most like the still.
    static func match(video: URL, still: CGImage) -> (index: Int, distance: Float, frames: Int, fps: Double)? {
        let asset = AVURLAsset(url: video)
        guard let track = asset.tracks(withMediaType: .video).first,
              let reader = try? AVAssetReader(asset: asset) else { return nil }
        let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        ])
        guard reader.canAdd(output) else { return nil }
        reader.add(output)
        guard reader.startReading() else { return nil }
        let target = thumb(still)
        var distances: [Float] = []
        var index = 0
        while let sample = output.copyNextSampleBuffer() {
            autoreleasepool {
                guard let pb = CMSampleBufferGetImageBuffer(sample), let img = image(pb) else { return }
                let t = thumb(img)
                var sum: Float = 0
                for i in 0..<t.count { sum += abs(t[i] - target[i]) }
                let d = sum / Float(t.count)
                distances.append(d)
            }
            index += 1
        }
        guard let best = distances.min() else { return nil }
        // Use the first frame where the scene arrives at the still's pose, not the
        // single closest one: AI clips keep twitching after they settle, and that
        // tail reads as jitter. Within 3% of the best match counts as arrived.
        let arrived = distances.firstIndex { $0 <= best * 1.03 } ?? 0
        return (arrived, distances[arrived], index, Double(track.nominalFrameRate))
    }
}

struct FileIdentity: Equatable {
    let inode: UInt64
    let size: UInt64
    let mtime: Int64

    init?(url: URL) {
        var info = stat()
        guard stat(url.path, &info) == 0, info.st_size > 0 else { return nil }
        inode = UInt64(info.st_ino)
        size = UInt64(info.st_size)
        mtime = Int64(info.st_mtimespec.tv_sec) * 1_000_000_000 + Int64(info.st_mtimespec.tv_nsec)
    }
}


// MARK: - One screen

final class WallpaperWindow: NSWindow {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

final class ScreenView {
    let window: WallpaperWindow
    let playerLayer: AVPlayerLayer
    let stillLayer: CALayer

    init(screen: NSScreen, player: AVPlayer) {
        let window = WallpaperWindow(
            contentRect: screen.frame,
            styleMask: [.borderless],
            backing: .buffered,
            defer: false,
            screen: screen
        )
        // Just under the icons, as the other wallpaper apps do.
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) - 1)
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        window.ignoresMouseEvents = true
        window.isOpaque = true
        window.hasShadow = false
        window.backgroundColor = .black
        window.isReleasedWhenClosed = false
        window.isMovable = false
        window.hidesOnDeactivate = false
        window.title = "Figures Wallpaper"

        let root = CALayer()
        root.backgroundColor = CGColor.black
        let playerLayer = AVPlayerLayer(player: player)
        playerLayer.videoGravity = .resizeAspectFill
        playerLayer.frame = CGRect(origin: .zero, size: screen.frame.size)
        let stillLayer = CALayer()
        stillLayer.contentsGravity = .resizeAspectFill
        stillLayer.frame = playerLayer.frame
        stillLayer.opacity = 0
        stillLayer.contentsScale = screen.backingScaleFactor
        root.addSublayer(playerLayer)
        root.addSublayer(stillLayer)

        let view = NSView(frame: CGRect(origin: .zero, size: screen.frame.size))
        view.layer = root
        view.wantsLayer = true
        window.contentView = view
        window.setFrame(screen.frame, display: true)
        window.orderFrontRegardless()
        self.window = window
        self.playerLayer = playerLayer
        self.stillLayer = stillLayer
    }

    func close() {
        playerLayer.player = nil
        window.orderOut(nil)
    }

    func fadeStill(to opacity: Float, image: CGImage?) {
        if let image { stillLayer.contents = image }
        let fade = CABasicAnimation(keyPath: "opacity")
        fade.fromValue = stillLayer.presentation()?.opacity ?? stillLayer.opacity
        fade.toValue = opacity
        fade.duration = fadeSeconds
        fade.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        stillLayer.opacity = opacity
        stillLayer.add(fade, forKey: "fade")
    }
}

// MARK: - App

struct Sources: Equatable {
    let video: FileIdentity
    let still: FileIdentity?
    let variants: [String]
}

func refreshRate(of screen: NSScreen) -> Int {
    let key = NSDeviceDescriptionKey("NSScreenNumber")
    guard let number = screen.deviceDescription[key] as? NSNumber else { return 60 }
    let hz = CGDisplayCopyDisplayMode(CGDirectDisplayID(number.uint32Value))?.refreshRate ?? 0
    return hz > 1 ? Int(hz.rounded()) : 60
}

/// video/loop@<hz>.mp4 if it exists (a version made for that refresh rate,
/// e.g. 120fps for the built-in screen, 75fps for 75Hz panels), else loop.mp4.
func videoFile(forHz hz: Int) -> URL {
    let dir = videoURL.deletingLastPathComponent()
    let variant = dir.appendingPathComponent("loop@\(hz).mp4")
    return FileIdentity(url: variant) != nil ? variant : videoURL
}

func variantNames() -> [String] {
    let dir = videoURL.deletingLastPathComponent().path
    return ((try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? [])
        .filter { $0.hasPrefix("loop@") && $0.hasSuffix(".mp4") }.sorted()
}

/// One player for all screens that share a refresh rate.
final class PlayerGroup {
    let hz: Int
    let player = AVPlayer()
    var views: [ScreenView] = []
    private var boundaryObserver: Any?
    private var endObserver: NSObjectProtocol?
    private var holdWork: DispatchWorkItem?
    private var plan: StillPlan?

    init(hz: Int) {
        self.hz = hz
        player.isMuted = true
        player.preventsDisplaySleepDuringVideoPlayback = false
        player.actionAtItemEnd = .none
    }

    func stop() {
        if let boundaryObserver { player.removeTimeObserver(boundaryObserver) }
        boundaryObserver = nil
        if let endObserver { NotificationCenter.default.removeObserver(endObserver) }
        endObserver = nil
        holdWork?.cancel()
        player.pause()
        player.replaceCurrentItem(with: nil)
        views.forEach { $0.close() }
        views.removeAll()
    }

    func start(plan: StillPlan?) {
        if let boundaryObserver { player.removeTimeObserver(boundaryObserver) }
        boundaryObserver = nil
        if let endObserver { NotificationCenter.default.removeObserver(endObserver) }
        endObserver = nil
        holdWork?.cancel()
        self.plan = plan
        views.forEach { $0.stillLayer.removeAllAnimations(); $0.stillLayer.opacity = 0 }

        let url = videoFile(forHz: hz)
        let asset = AVURLAsset(url: url)
        let fps = asset.tracks(withMediaType: .video).first?.nominalFrameRate ?? 0
        log(String(format: "%dHz screens (%d): %@ at %.0ffps", hz, views.count, url.lastPathComponent, fps))
        let item = AVPlayerItem(asset: asset)
        player.replaceCurrentItem(with: item)
        endObserver = NotificationCenter.default.addObserver(
            forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main
        ) { [weak self] _ in
            self?.player.seek(to: .zero, toleranceBefore: .zero, toleranceAfter: .zero)
            self?.player.play()
        }
        if let plan {
            boundaryObserver = player.addBoundaryTimeObserver(
                forTimes: [NSValue(time: plan.fadeStart)], queue: .main
            ) { [weak self] in self?.beginHold() }
        }
        player.play()
    }

    private func beginHold() {
        guard let plan else { return }
        for view in views { view.fadeStill(to: 1, image: plan.image) }
        let pause = DispatchWorkItem { [weak self] in
            guard let self else { return }
            self.player.pause()
            if plan.resumeAtStart {
                self.player.seek(to: .zero, toleranceBefore: .zero, toleranceAfter: .zero)
            }
            let resume = DispatchWorkItem { [weak self] in self?.endHold() }
            self.holdWork = resume
            DispatchQueue.main.asyncAfter(deadline: .now() + plan.hold, execute: resume)
        }
        holdWork = pause
        DispatchQueue.main.asyncAfter(deadline: .now() + fadeSeconds, execute: pause)
    }

    private func endHold() {
        player.play()
        for view in views { view.fadeStill(to: 0, image: nil) }
    }
}

final class App: NSObject, NSApplicationDelegate {
    private var groups: [PlayerGroup] = []
    private var sources: Sources?
    private var plan: StillPlan?
    private var loading = false
    private var watchSource: DispatchSourceFileSystemObject?
    private var watchFD: Int32 = -1
    private var reloadWork: DispatchWorkItem?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        _ = ProcessInfo.processInfo.beginActivity(options: [.userInitiated], reason: "figures wallpaper")
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(screensChanged),
            name: NSApplication.didChangeScreenParametersNotification,
            object: nil
        )
        rebuild()
        reloadIfChanged()
        watchDirectory()
    }

    @objc private func screensChanged() {
        rebuild()
        if sources != nil, !loading { startAll() }
    }

    private func rebuild() {
        groups.forEach { $0.stop() }
        var byHz: [Int: PlayerGroup] = [:]
        for screen in NSScreen.screens {
            let hz = refreshRate(of: screen)
            let group = byHz[hz] ?? PlayerGroup(hz: hz)
            byHz[hz] = group
            group.views.append(ScreenView(screen: screen, player: group.player))
        }
        groups = byHz.keys.sorted().map { byHz[$0]! }
        log("screens \(NSScreen.screens.count), refresh rates \(byHz.keys.sorted())")
    }

    private func startAll() {
        for group in groups { group.start(plan: plan) }
    }

    // MARK: Files

    private func watchDirectory() {
        let dir = videoURL.deletingLastPathComponent().path
        let fd = open(dir, O_EVTONLY)
        guard fd >= 0 else { return }
        watchFD = fd
        let source = DispatchSource.makeFileSystemObjectSource(
            fileDescriptor: fd,
            eventMask: [.write, .rename, .delete, .attrib],
            queue: .main
        )
        source.setEventHandler { [weak self] in self?.scheduleReload() }
        source.setCancelHandler { [weak self] in
            if let fd = self?.watchFD, fd >= 0 { close(fd) }
        }
        source.resume()
        watchSource = source
    }

    private func scheduleReload() {
        reloadWork?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.reloadIfChanged() }
        reloadWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6, execute: work)
    }

    private func reloadIfChanged() {
        guard let video = FileIdentity(url: videoURL) else {
            log("waiting for \(videoURL.path)")
            return
        }
        let next = Sources(video: video, still: FileIdentity(url: stillURL), variants: variantNames())
        guard next != sources, !loading else { return }
        sources = next
        loading = true
        log("load \(video.size) bytes" + (next.still != nil ? " with still" : "")
            + (next.variants.isEmpty ? "" : ", versions: " + next.variants.joined(separator: " ")))
        DispatchQueue.global(qos: .userInitiated).async {
            let plan = Self.makePlan()
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                self.plan = plan
                self.loading = false
                self.startAll()
                self.scheduleReload()
            }
        }
    }

    /// Matched against loop.mp4 (the original). Times are in seconds, so they
    /// apply to every refresh-rate version of the same clip.
    private static func makePlan() -> StillPlan? {
        guard FileIdentity(url: stillURL) != nil,
              let source = CGImageSourceCreateWithURL(stillURL as CFURL, nil),
              let still = CGImageSourceCreateImageAtIndex(source, 0, nil) else { return nil }
        guard let found = StillMatcher.match(video: videoURL, still: still) else {
            log("still: could not match a frame")
            return nil
        }
        let fps = max(1, found.fps)
        let matchSeconds = Double(found.index) / fps
        let resumeAtStart = found.index >= found.frames * 3 / 4
        log(String(format: "still matches frame %d of %d (%.2fs), distance %.2f; fade %.1fs, hold %.0fs, then %@",
                   found.index, found.frames, matchSeconds, found.distance, fadeSeconds, holdSeconds,
                   resumeAtStart ? "restart at frame 0" : "continue"))
        return StillPlan(
            image: still,
            fadeStart: CMTime(seconds: max(0, matchSeconds - fadeSeconds), preferredTimescale: 600),
            matchTime: CMTime(seconds: matchSeconds, preferredTimescale: 600),
            hold: holdSeconds,
            resumeAtStart: resumeAtStart
        )
    }
}

let app = NSApplication.shared
let delegate = App()
app.delegate = delegate
app.run()
