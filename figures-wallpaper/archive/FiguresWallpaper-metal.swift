import AppKit
import AVFoundation
import CoreMedia
import CoreVideo
import Metal
import MetalKit
import QuartzCore

/// Plays one file, unchanged, behind the desktop icons on every display.
///
/// Pacing follows Apple's frame-pacing guidance: each screen has its own
/// CAMetalLayer driven by its own CAMetalDisplayLink on its own thread, so one
/// screen can never make another miss a refresh. Every source frame is held
/// for a whole number of that screen's refreshes (5 at 120Hz, 3 at 75Hz).
/// The log reports real on-glass timing from each drawable's presentedTime.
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

// MARK: - GPU

final class GPU {
    static let shared = GPU()
    let device: MTLDevice
    let queue: MTLCommandQueue
    let pipeline: MTLRenderPipelineState
    let sampler: MTLSamplerState

    private static let source = """
    #include <metal_stdlib>
    using namespace metal;
    struct VOut { float4 pos [[position]]; float2 uv; };
    struct Mix { float4 video; float4 still; float alpha; };
    vertex VOut vmain(uint vid [[vertex_id]]) {
        float2 p = float2((vid << 1) & 2, vid & 2);
        VOut o;
        o.pos = float4(p * 2.0 - 1.0, 0.0, 1.0);
        o.uv = float2(p.x, 1.0 - p.y);
        return o;
    }
    fragment float4 fmain(VOut in [[stage_in]],
                          texture2d<float> video [[texture(0)]],
                          texture2d<float> still [[texture(1)]],
                          sampler s [[sampler(0)]],
                          constant Mix &m [[buffer(0)]]) {
        float3 v = video.sample(s, in.uv * m.video.xy + m.video.zw).rgb;
        if (m.alpha <= 0.0) { return float4(v, 1.0); }
        float3 st = still.sample(s, in.uv * m.still.xy + m.still.zw).rgb;
        return float4(mix(v, st, m.alpha), 1.0);
    }
    """

    private init() {
        guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue() else {
            log("no Metal device")
            exit(1)
        }
        self.device = device
        self.queue = queue
        do {
            let library = try device.makeLibrary(source: Self.source, options: nil)
            let desc = MTLRenderPipelineDescriptor()
            desc.vertexFunction = library.makeFunction(name: "vmain")
            desc.fragmentFunction = library.makeFunction(name: "fmain")
            desc.colorAttachments[0].pixelFormat = .bgra8Unorm
            pipeline = try device.makeRenderPipelineState(descriptor: desc)
        } catch {
            log("shader: \(error)")
            exit(1)
        }
        let sd = MTLSamplerDescriptor()
        sd.minFilter = .linear
        sd.magFilter = .linear
        sd.sAddressMode = .clampToEdge
        sd.tAddressMode = .clampToEdge
        sampler = device.makeSamplerState(descriptor: sd)!
    }
}

/// Scale and offset that crop a texture to fill the screen (aspect fill).
func fill(texture aspect: Double, screen screenAspect: Double) -> SIMD4<Float> {
    if aspect > screenAspect {
        let sx = screenAspect / aspect
        return SIMD4(Float(sx), 1, Float((1 - sx) / 2), 0)
    }
    let sy = aspect / screenAspect
    return SIMD4(1, Float(sy), 0, Float((1 - sy) / 2))
}

struct MixUniforms {
    var video: SIMD4<Float>
    var still: SIMD4<Float>
    var alpha: Float
}

// MARK: - Still matching

struct StillPlan {
    let texture: MTLTexture
    let aspect: Double
    let match: Int
    /// After the hold, start again from frame 0 instead of match + 1. Used when the
    /// match is near the end: the still then covers the clip's loop seam.
    let resumeAtStart: Bool
    let fadeIn: Int
    let fadeOut: Int
    let hold: Double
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
        var best = (index: -1, distance: Float.greatestFiniteMagnitude)
        var index = 0
        while let sample = output.copyNextSampleBuffer() {
            autoreleasepool {
                guard let pb = CMSampleBufferGetImageBuffer(sample), let img = image(pb) else { return }
                let t = thumb(img)
                var sum: Float = 0
                for i in 0..<t.count { sum += abs(t[i] - target[i]) }
                let d = sum / Float(t.count)
                if d < best.distance { best = (index, d) }
            }
            index += 1
        }
        guard best.index >= 0 else { return nil }
        return (best.index, best.distance, index, Double(track.nominalFrameRate))
    }
}

// MARK: - Frames

final class FrameBuffer: @unchecked Sendable {
    private let cond = NSCondition()
    private var frames: [(CVPixelBuffer, Int)] = []
    // Half a second of decoded frames covers the reader restarting at the loop.
    private let limit = 12
    private(set) var generation = 0

    func reset() -> Int {
        cond.lock()
        generation += 1
        frames.removeAll()
        cond.broadcast()
        let generation = generation
        cond.unlock()
        return generation
    }

    func push(_ frame: CVPixelBuffer, index: Int, generation: Int) -> Bool {
        cond.lock()
        defer { cond.unlock() }
        while frames.count >= limit && self.generation == generation {
            cond.wait()
        }
        guard self.generation == generation else { return false }
        frames.append((frame, index))
        cond.signal()
        return true
    }

    func pop() -> (CVPixelBuffer, Int)? {
        cond.lock()
        defer { cond.unlock() }
        guard !frames.isEmpty else { return nil }
        let frame = frames.removeFirst()
        cond.signal()
        return frame
    }
}

// MARK: - One screen

final class WallpaperWindow: NSWindow {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

final class FrameTiming {
    let lead: Double
    var gpuDoneBeforeTarget = Double.nan
    init(lead: Double) { self.lead = lead }
}

final class RenderControl {
    var runLoop: CFRunLoop?
    var stop = false
}

final class ScreenPlayer: NSObject, CAMetalDisplayLinkDelegate {
    let window: WallpaperWindow
    let layer: CAMetalLayer
    private let screen: NSScreen
    private let hz: Double
    private let screenAspect: Double
    private let buffer = FrameBuffer()
    private let decodeQueue = DispatchQueue(label: "figures-wallpaper.decode", qos: .userInteractive)
    private var textureCache: CVMetalTextureCache?
    private var control: RenderControl?

    // Render-thread state.
    private var holds = 5
    private var plan: StillPlan?
    private var link: CAMetalDisplayLink?
    private var lastTarget = -1.0
    private var refreshes = 0
    private var nextDue = 0
    private var holdUntil = -1.0
    private var fadeOutLeft = 0
    private var gapPending = false
    private var lastPixels: CVPixelBuffer?
    private var asset: AVURLAsset?
    private var track: AVAssetTrack?
    private var holdLogged = false

    // On-glass timing, written from presented handlers.
    private let statsLock = NSLock()
    private var lastPresented = -1.0
    private var deltas = 0
    private var histogram: [Int: Int] = [:]
    private var minMs = Double.greatestFiniteMagnitude
    private var maxMs = 0.0
    private var dropped = 0
    private var starved = 0
    private var reported = false

    init(screen: NSScreen) {
        self.screen = screen
        hz = Self.refreshRate(of: screen)
        screenAspect = screen.frame.width / max(1, screen.frame.height)
        let window = WallpaperWindow(
            contentRect: screen.frame,
            styleMask: [.borderless],
            backing: .buffered,
            defer: false,
            screen: screen
        )
        // Just under the icons. The desktop level itself is refreshed unevenly.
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
        if window.responds(to: Selector(("setIgnoreOcclusion:"))) {
            window.setValue(true, forKey: "ignoreOcclusion")
        }
        let gpu = GPU.shared
        let layer = CAMetalLayer()
        layer.device = gpu.device
        layer.pixelFormat = .bgra8Unorm
        layer.framebufferOnly = true
        layer.isOpaque = true
        layer.colorspace = CGColorSpace(name: CGColorSpace.sRGB)
        layer.contentsScale = screen.backingScaleFactor
        layer.drawableSize = CGSize(
            width: screen.frame.width * screen.backingScaleFactor,
            height: screen.frame.height * screen.backingScaleFactor
        )
        layer.maximumDrawableCount = 3
        layer.displaySyncEnabled = true
        let view = NSView(frame: screen.frame)
        view.layer = layer
        view.wantsLayer = true
        window.contentView = view
        window.setFrame(screen.frame, display: true)
        window.orderFrontRegardless()
        self.window = window
        self.layer = layer
        super.init()
        CVMetalTextureCacheCreate(nil, nil, gpu.device, nil, &textureCache)
    }

    func play(_ url: URL, plan: StillPlan?) {
        stopRendering()
        self.plan = plan
        holds = max(1, Int((hz / 24.0).rounded()))
        lastTarget = -1
        refreshes = 0
        nextDue = 0
        holdUntil = -1
        fadeOutLeft = 0
        gapPending = false
        statsLock.lock()
        lastPresented = -1
        deltas = 0
        histogram.removeAll()
        minMs = .greatestFiniteMagnitude
        maxMs = 0
        dropped = 0
        starved = 0
        reported = false
        statsLock.unlock()

        let asset = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
        guard let track = asset.tracks(withMediaType: .video).first else {
            log("no video track")
            return
        }
        let fps = max(1, Double(track.nominalFrameRate))
        holds = max(1, Int((hz / fps).rounded()))
        log(String(format: "screen %.0fHz source %.3ffps hold %d", hz, fps, holds))
        self.asset = asset
        self.track = track
        let generation = buffer.reset()
        decodeQueue.async { [weak self] in
            self?.decode(asset: asset, track: track, generation: generation)
        }
        startRendering()
    }

    func stop() {
        stopRendering()
        _ = buffer.reset()
        window.orderOut(nil)
    }

    // MARK: Render thread

    private func startRendering() {
        let control = RenderControl()
        self.control = control
        let ready = DispatchSemaphore(value: 0)
        // Ask for the panel's full refresh rate. A low rate lets ProMotion drop its
        // refresh, and variable refresh is where macOS 27 paces unevenly.
        let rate = Float(hz)
        let thread = Thread { [self] in
            let link = CAMetalDisplayLink(metalLayer: layer)
            link.delegate = self
            link.preferredFrameRateRange = CAFrameRateRange(minimum: rate, maximum: rate, preferred: rate)
            link.preferredFrameLatency = 2
            self.link = link
            control.runLoop = CFRunLoopGetCurrent()
            link.add(to: .current, forMode: .default)
            ready.signal()
            while !control.stop {
                CFRunLoopRun()
            }
        }
        thread.name = "figures-wallpaper.render"
        thread.qualityOfService = .userInteractive
        thread.start()
        ready.wait()
    }

    private func stopRendering() {
        _ = buffer.reset()
        guard let control, let runLoop = control.runLoop else { return }
        let done = DispatchSemaphore(value: 0)
        CFRunLoopPerformBlock(runLoop, CFRunLoopMode.defaultMode.rawValue) { [self] in
            link?.invalidate()
            link = nil
            control.stop = true
            CFRunLoopStop(runLoop)
            done.signal()
        }
        CFRunLoopWakeUp(runLoop)
        done.wait()
        self.control = nil
    }

    func metalDisplayLink(_ link: CAMetalDisplayLink, needsUpdate update: CAMetalDisplayLink.Update) {
        // Count whole refreshes from the vsync-quantized target time, never
        // from elapsed time, so a late callback cannot move a frame boundary.
        let target = update.targetPresentationTimestamp
        let lead = target - CACurrentMediaTime()
        if lastTarget >= 0 {
            refreshes += max(1, Int(((target - lastTarget) * hz).rounded()))
        }
        lastTarget = target

        guard refreshes >= nextDue else { return }

        // During the hold keep presenting the still on the same beat, so the
        // pipeline never goes idle (frames after an idle stretch get dropped).
        if holdUntil >= 0 {
            if target < holdUntil {
                if let pixels = lastPixels {
                    render(pixels, index: -1, alpha: 1, lead: lead, target: target, drawable: update.drawable)
                }
                nextDue = refreshes + holds
                return
            }
            holdUntil = -1
            fadeOutLeft = plan?.fadeOut ?? 0
            if !holdLogged { holdLogged = true; log(String(format: "%.0fHz hold ended, fading back in", hz)) }
        }

        // Never skip a frame: if none is decoded yet, the current one stays up.
        guard let (pixels, index) = buffer.pop() else {
            statsLock.lock()
            if lastPresented >= 0 { starved += 1 }
            statsLock.unlock()
            return
        }

        var alpha: Float = 0
        var startHold = false
        if let plan {
            if fadeOutLeft > 0 {
                fadeOutLeft -= 1
                alpha = Float(fadeOutLeft) / Float(plan.fadeOut)
            } else if index > plan.match - plan.fadeIn, index <= plan.match {
                alpha = Float(index - (plan.match - plan.fadeIn)) / Float(plan.fadeIn)
                startHold = index == plan.match
            }
        }

        render(pixels, index: index, alpha: alpha, lead: lead, target: target, drawable: update.drawable)
        lastPixels = pixels
        nextDue = refreshes + holds
        if startHold, let plan {
            holdUntil = target + plan.hold
            if plan.resumeAtStart { restartDecodeAtStart() }
            if !holdLogged { log(String(format: "%.0fHz faded into still at frame %d, holding %.0fs", hz, index, plan.hold)) }
        }
    }

    private func render(_ pixels: CVPixelBuffer, index: Int, alpha: Float, lead: Double, target: Double, drawable: CAMetalDrawable) {
        guard let cache = textureCache else { return }
        let w = CVPixelBufferGetWidth(pixels)
        let h = CVPixelBufferGetHeight(pixels)
        var cvTexture: CVMetalTexture?
        CVMetalTextureCacheCreateTextureFromImage(nil, cache, pixels, nil, .bgra8Unorm, w, h, 0, &cvTexture)
        guard let cvTexture, let texture = CVMetalTextureGetTexture(cvTexture) else { return }
        let gpu = GPU.shared
        guard let commands = gpu.queue.makeCommandBuffer() else { return }
        let pass = MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture = drawable.texture
        pass.colorAttachments[0].loadAction = .dontCare
        pass.colorAttachments[0].storeAction = .store
        guard let encoder = commands.makeRenderCommandEncoder(descriptor: pass) else { return }
        encoder.setRenderPipelineState(gpu.pipeline)
        encoder.setFragmentTexture(texture, index: 0)
        encoder.setFragmentTexture(plan?.texture ?? texture, index: 1)
        encoder.setFragmentSamplerState(gpu.sampler, index: 0)
        var uniforms = MixUniforms(
            video: fill(texture: Double(w) / Double(max(1, h)), screen: screenAspect),
            still: fill(texture: plan?.aspect ?? 1, screen: screenAspect),
            alpha: alpha
        )
        encoder.setFragmentBytes(&uniforms, length: MemoryLayout<MixUniforms>.stride, index: 0)
        encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        encoder.endEncoding()

        let afterGap = gapPending
        gapPending = false
        let timing = FrameTiming(lead: lead)
        drawable.addPresentedHandler { [weak self] presented in
            self?.recordPresented(presented.presentedTime, afterGap: afterGap, index: index, timing: timing)
        }
        commands.addCompletedHandler { _ in
            timing.gpuDoneBeforeTarget = target - CACurrentMediaTime()
            _ = cvTexture
            _ = pixels
        }
        commands.present(drawable)
        commands.commit()
    }

    private var anomalies: [String] = []

    private func recordPresented(_ time: CFTimeInterval, afterGap: Bool, index: Int, timing: FrameTiming) {
        let detail = String(format: "(cb %.1fms gpu %.1fms ahead)", timing.lead * 1000, timing.gpuDoneBeforeTarget * 1000)
        statsLock.lock()
        defer { statsLock.unlock() }
        guard time > 0 else {
            dropped += 1
            if !reported, dropped == 60 {
                log(String(format: "%.0fHz: 60 frames not shown (window covered, or the compositor discarded them)", hz))
            }
            if anomalies.count < 30 { anomalies.append("f\(index):dropped\(detail)") }
            return
        }
        if lastPresented > 0, !afterGap {
            deltas += 1
            // Skip the first second while decoding warms up.
            if deltas > 24 {
                let delta = time - lastPresented
                let r = Int((delta * hz).rounded())
                if r != holds, anomalies.count < 30 { anomalies.append("f\(index):\(r)\(detail)") }
                histogram[r, default: 0] += 1
                minMs = min(minMs, delta * 1000)
                maxMs = max(maxMs, delta * 1000)
            }
        }
        lastPresented = time
        if !reported, deltas == 24 + 240 {
            reported = true
            let holdsText = histogram.keys.sorted().map { "\($0)x\(histogram[$0]!)" }.joined(separator: " ")
            log(String(format: "on-screen %.0fHz target %d refreshes: %@ (%.2f-%.2fms) dropped %d starved %d",
                       hz, holds, holdsText, minMs, maxMs, dropped, starved))
            log("  anomalies: " + anomalies.joined(separator: "\n    "))
        }
    }

    // MARK: Decode

    /// Drops the frames queued after the match and decodes again from frame 0.
    /// Runs during the hold, so the queue is full again before motion resumes.
    private func restartDecodeAtStart() {
        guard let asset, let track else { return }
        let generation = buffer.reset()
        decodeQueue.async { [weak self] in
            self?.decode(asset: asset, track: track, generation: generation)
        }
    }

    private func decode(asset: AVURLAsset, track: AVAssetTrack, generation: Int) {
        let settings: [String: Any] = [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
            kCVPixelBufferIOSurfacePropertiesKey as String: [:] as [String: Any],
            kCVPixelBufferMetalCompatibilityKey as String: true,
        ]
        while generation == buffer.generation {
            let step = autoreleasepool { () -> Int in
                // 0 = play the file again, 1 = file wasn't ready, 2 = stop
                guard let reader = try? AVAssetReader(asset: asset) else { return 2 }
                let output = AVAssetReaderTrackOutput(track: track, outputSettings: settings)
                output.alwaysCopiesSampleData = false
                guard reader.canAdd(output) else { return 2 }
                reader.add(output)
                guard reader.startReading() else { return 1 }
                var index = 0
                while generation == buffer.generation, let sample = output.copyNextSampleBuffer() {
                    guard let image = CMSampleBufferGetImageBuffer(sample) else { continue }
                    if !buffer.push(image, index: index, generation: generation) { return 2 }
                    index += 1
                }
                return generation == buffer.generation ? 0 : 2
            }
            if step == 2 { return }
            if step == 1 { Thread.sleep(forTimeInterval: 0.2) }
        }
    }

    private static func refreshRate(of screen: NSScreen) -> Double {
        let key = NSDeviceDescriptionKey("NSScreenNumber")
        guard let number = screen.deviceDescription[key] as? NSNumber else { return 60 }
        let displayID = CGDirectDisplayID(number.uint32Value)
        let hz = CGDisplayCopyDisplayMode(displayID)?.refreshRate ?? 0
        return hz > 1 ? hz : 60
    }
}

// MARK: - App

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

struct Sources: Equatable {
    let video: FileIdentity
    let still: FileIdentity?
}

final class App: NSObject, NSApplicationDelegate {
    private var players: [ScreenPlayer] = []
    private var sources: Sources?
    private var plan: StillPlan?
    private var loading = false
    private var watchSource: DispatchSourceFileSystemObject?
    private var watchFD: Int32 = -1
    private var reloadWork: DispatchWorkItem?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        _ = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "figures wallpaper")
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
        if sources != nil, !loading {
            for player in players { player.play(videoURL, plan: plan) }
        }
    }

    private func rebuild() {
        players.forEach { $0.stop() }
        players = NSScreen.screens.map { ScreenPlayer(screen: $0) }
        log("screens \(players.count)")
    }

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
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4, execute: work)
    }

    private func reloadIfChanged() {
        guard let video = FileIdentity(url: videoURL) else {
            log("waiting for \(videoURL.path)")
            return
        }
        let next = Sources(video: video, still: FileIdentity(url: stillURL))
        guard next != sources, !loading else { return }
        sources = next
        loading = true
        log("load \(video.size) bytes" + (next.still != nil ? " with still" : ""))
        DispatchQueue.global(qos: .userInitiated).async {
            let plan = Self.makePlan()
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                self.plan = plan
                self.loading = false
                for player in self.players { player.play(videoURL, plan: plan) }
                // A file may have changed again while we were matching.
                self.scheduleReload()
            }
        }
    }

    private static func makePlan() -> StillPlan? {
        guard FileIdentity(url: stillURL) != nil,
              let source = CGImageSourceCreateWithURL(stillURL as CFURL, nil),
              let still = CGImageSourceCreateImageAtIndex(source, 0, nil) else { return nil }
        guard let found = StillMatcher.match(video: videoURL, still: still) else {
            log("still: could not match a frame")
            return nil
        }
        let loader = MTKTextureLoader(device: GPU.shared.device)
        guard let texture = try? loader.newTexture(cgImage: still, options: [
            .SRGB: false,
            .textureUsage: MTLTextureUsage.shaderRead.rawValue,
            .textureStorageMode: MTLStorageMode.private.rawValue,
        ]) else {
            log("still: could not load texture")
            return nil
        }
        let fade = max(1, Int((fadeSeconds * found.fps).rounded()))
        log(String(format: "still matches frame %d of %d (%.2fs), distance %.2f; fade %d frames, hold %.0fs, then %@",
                   found.index, found.frames, Double(found.index) / found.fps, found.distance, fade, holdSeconds,
                   found.index >= found.frames * 3 / 4 ? "restart at frame 0" : "continue"))
        return StillPlan(
            texture: texture,
            aspect: Double(still.width) / Double(max(1, still.height)),
            match: found.index,
            resumeAtStart: found.index >= found.frames * 3 / 4,
            fadeIn: fade,
            fadeOut: fade,
            hold: holdSeconds
        )
    }
}

let app = NSApplication.shared
let delegate = App()
app.delegate = delegate
app.run()
