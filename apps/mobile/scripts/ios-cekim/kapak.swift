// A poster (JPEG, second 3.5) next to every video: swift kapak.swift <folder>
import AVFoundation
import ImageIO
import UniformTypeIdentifiers
let root = URL(fileURLWithPath: CommandLine.arguments[1])
for case let f as URL in FileManager.default.enumerator(at: root, includingPropertiesForKeys: nil)! where f.pathExtension == "mp4" {
  let g = AVAssetImageGenerator(asset: AVURLAsset(url: f)); g.appliesPreferredTrackTransform = true; g.requestedTimeToleranceBefore = .zero; g.requestedTimeToleranceAfter = .zero // the exact moment, not the nearest key frame (often a fade)
  g.maximumSize = CGSize(width: 720, height: 1280)
  let done = DispatchSemaphore(value: 0)
  g.generateCGImageAsynchronously(for: CMTime(seconds: 3.5, preferredTimescale: 600)) { image, _, error in
    if let image, let d = CGImageDestinationCreateWithURL(f.deletingPathExtension().appendingPathExtension("jpg") as CFURL, UTType.jpeg.identifier as CFString, 1, nil) {
      CGImageDestinationAddImage(d, image, nil); CGImageDestinationFinalize(d)
    } else { print("no poster", f.lastPathComponent, error as Any) }
    done.signal()
  }
  done.wait()
}
