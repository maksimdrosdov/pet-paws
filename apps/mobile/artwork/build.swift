// Build-time Soft 3D scene renderer for Pet Paws. Run from apps/mobile with Swift on macOS.
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let source = root.appendingPathComponent("../../docs/assets").standardizedFileURL
let output = root.appendingPathComponent("assets/soft-3d")
let preview = FileManager.default.fileExists(atPath: source.path)
  ? source.appendingPathComponent("m2") : root.appendingPathComponent("artwork/preview")
let colors = CGColorSpace(name: CGColorSpace.sRGB)!
let rgba = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
let coats = ["ginger", "gray", "tuxedo"]
let lights = ["morning", "day", "evening", "night"]
// Order matches the 4 × 2 source sheets.
let poses = ["sit", "wave", "stretch", "sleep", "eat", "play", "wash", "look"]
let sizes = ["medium", "small"]
let fileManager = FileManager.default

func load(_ url: URL) -> CGImage {
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
    let image = CGImageSourceCreateImageAtIndex(
      src, 0,
      [kCGImageSourceShouldCacheImmediately: true] as CFDictionary),
    CGImageSourceGetStatusAtIndex(src, 0) == .statusComplete
  else {
    fatalError("Cannot decode \(url.path)")
  }
  return image
}

func save(_ image: CGImage, _ url: URL, quality: Double = 0.9) throws {
  let png = url.pathExtension == "png"
  let type = png ? UTType.png : UTType.jpeg
  try fileManager.createDirectory(
    at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
  let bytes = NSMutableData()
  let destination = CGImageDestinationCreateWithData(bytes, type.identifier as CFString, 1, nil)!
  let options = png ? nil : [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary
  CGImageDestinationAddImage(destination, image, options)
  precondition(CGImageDestinationFinalize(destination))
  if (try? Data(contentsOf: url)) != bytes as Data {
    try (bytes as Data).write(to: url, options: .atomic)
  }
}

func canvas(_ width: Int, _ height: Int) -> CGContext {
  let ctx = CGContext(
    data: nil, width: width, height: height, bitsPerComponent: 8,
    bytesPerRow: width * 4, space: colors, bitmapInfo: rgba)!
  ctx.interpolationQuality = .high
  return ctx
}

func cell(_ sheet: CGImage, _ index: Int, columns: Int, inset: Int) -> CGImage {
  // Match half-pixel divisions in the 1774 × 887 source without borrowing adjacent pixels.
  let col = index % columns
  let row = index / columns
  let x = col * sheet.width / columns
  let y = row * sheet.height / 2
  let w = (col + 1) * sheet.width / columns - x
  let h = (row + 1) * sheet.height / 2 - y
  return sheet.cropping(
    to: CGRect(x: x + inset, y: y + inset, width: w - 2 * inset, height: h - 2 * inset))!
}

func sprite(_ cell: CGImage) -> CGImage {
  // Alpha test at the atlas boundaries. Recover the antialiased edge from the premultiplied data.
  let w = cell.width
  let h = cell.height
  let context = canvas(w, h)
  context.draw(cell, in: CGRect(x: 0, y: 0, width: w, height: h))
  let bytes = context.data!.assumingMemoryBound(to: UInt8.self)
  var x0 = w
  var y0 = h
  var x1 = 0
  var y1 = 0
  for p in 0..<(w * h) {
    let a = Int(bytes[p * 4 + 3])
    let coverage = min(255, max(0, (a - 30) * 255 / 218))
    for c in 0..<3 {
      bytes[p * 4 + c] = UInt8(
        min(coverage, (Int(bytes[p * 4 + c]) * coverage + a / 2) / max(1, a)))
    }
    bytes[p * 4 + 3] = UInt8(coverage)
    if coverage > 25 {
      x0 = min(x0, p % w)
      x1 = max(x1, p % w)
      y0 = min(y0, p / w)
      y1 = max(y1, p / w)
    }
  }
  precondition(x1 - x0 > w / 2 && y1 - y0 > h / 2, "Incomplete pose")
  let rect = CGRect(x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1).insetBy(dx: -4, dy: -4)
  return context.makeImage()!.cropping(
    to: rect.intersection(CGRect(x: 0, y: 0, width: w, height: h)))!
}

// Contact is at the same cushion seam, in normalized image coordinates.
// Quartz has a lower-left origin. A square uses its own framing and optical scale.
func frame(_ bg: CGImage, _ cat: CGImage, _ pose: String, _ light: String, _ small: Bool) -> CGImage
{
  let h: CGFloat = 448
  let w: CGFloat = small ? h : 2 * h
  let ctx = canvas(Int(w), Int(h))
  let bgWidth = h * CGFloat(bg.width) / CGFloat(bg.height)
  ctx.draw(bg, in: CGRect(x: (w - bgWidth) / 2, y: 0, width: bgWidth, height: h))
  let ratio = CGFloat(cat.width) / CGFloat(cat.height)
  let scale: CGFloat = small ? 1.12 : 1
  let heights: [String: CGFloat] = [
    "sit": 0.73, "wave": 0.75, "stretch": 0.74, "sleep": 0.61,
    "eat": 0.71, "play": 0.73, "wash": 0.74, "look": 0.76,
  ]
  let height = min(heights[pose]! * h * scale, w * 0.88 / ratio)
  let width = height * ratio
  let offset: CGFloat = pose == "look" ? -0.035 : pose == "wave" ? -0.016 : 0
  let baseline: CGFloat = (small ? 0.096 : 0.145) + (pose == "sleep" ? 0.012 : 0)
  let bounds = CGRect(
    x: (w - width) / 2 + offset * h, y: h * baseline, width: width, height: height)
  precondition(bounds.minX > 0 && bounds.maxX < w && bounds.maxY < h)
  ctx.saveGState()
  ctx.translateBy(x: bounds.midX, y: bounds.minY + height * 0.036)
  ctx.scaleBy(x: width * 0.55, y: h * 0.064)
  let shade = CGGradient(
    colorSpace: colors, colorComponents: [0.13, 0.07, 0.04, 0.72, 0.13, 0.07, 0.04, 0],
    locations: [0, 1], count: 2)!
  ctx.drawRadialGradient(
    shade, startCenter: .zero, startRadius: 0.23, endCenter: .zero, endRadius: 1,
    options: .drawsBeforeStartLocation)
  ctx.restoreGState()
  ctx.setShadow(offset: CGSize(width: 0, height: -3), blur: 6, color: CGColor(gray: 0, alpha: 0.32))
  ctx.draw(cat, in: bounds)
  ctx.setShadow(offset: .zero, blur: 0, color: nil)
  // Ambient light follows the scene, with warmer light on the lamp side at night.
  if light != "day" {
    ctx.saveGState()
    ctx.clip(to: bounds, mask: cat)
    ctx.setBlendMode(.multiply)
    let tint: [CGFloat]
    switch light {
    case "night": tint = [0.59, 0.65, 0.87, 1, 1, 0.82, 0.68, 1]
    case "evening": tint = [0.91, 0.72, 0.78, 1, 1, 0.88, 0.68, 1]
    default: tint = [1, 0.91, 0.80, 1, 0.98, 0.94, 0.96, 1]
    }
    let gradient = CGGradient(
      colorSpace: colors, colorComponents: tint, locations: [0, 1], count: 2)!
    ctx.drawLinearGradient(
      gradient, start: CGPoint(x: bounds.minX, y: 0),
      end: CGPoint(x: bounds.maxX, y: 0), options: [])
    ctx.restoreGState()
  }
  return ctx.makeImage()!
}

// Atlas import is optional. The app repository includes the extracted PNG layers.
func importAtlases() throws {
  let room = load(source.appendingPathComponent("soft-3d-window-day-cycle.png"))
  for (i, light) in lights.enumerated() {
    let bg = cell(room, i, columns: 2, inset: 4)
    try save(bg, output.appendingPathComponent("rooms/window/\(light).png"))
  }
  for coat in coats {
    let sheet = load(source.appendingPathComponent("soft-3d-\(coat)-poses.png"))
    for (i, pose) in poses.enumerated() {
      let cat = sprite(cell(sheet, i, columns: 4, inset: 0))
      try save(cat, output.appendingPathComponent("pets/\(coat)/\(pose).png"))
    }
  }
}

func render() throws {
  let backgrounds = lights.map { load(output.appendingPathComponent("rooms/window/\($0).png")) }
  var index = [
    "// Generated by artwork/build.swift. Keep literal requires for Metro.",
    "export const frames = {",
  ]
  for coat in coats {
    for pose in poses {
      let cat = load(output.appendingPathComponent("pets/\(coat)/\(pose).png"))
      for (j, light) in lights.enumerated() {
        for size in sizes {
          let key = "window-\(coat)-\(pose)-\(light)-\(size)"
          let image = frame(backgrounds[j], cat, pose, light, size == "small")
          try save(image, output.appendingPathComponent("frames/\(key).jpg"))
          index.append("  '\(key)': require('./frames/\(key).jpg'),")
        }
      }
    }
  }
  index.append("} as const;\n\nexport type FrameKey = keyof typeof frames;\n")
  try index.joined(separator: "\n").write(
    to: output.appendingPathComponent("index.ts"), atomically: true, encoding: .utf8)
}

switch Array(CommandLine.arguments.dropFirst()) {
case ["--check"]: break
case ["--import"]:
  try importAtlases()
  try render()
case []: try render()
default: fatalError("Usage: swift artwork/build.swift [--import | --check]")
}

// Decode the actual exported files, not a second render. Each sheet has one row per pose,
// and a pair of M/S previews for each lighting condition from morning to night.
func check() throws {
  let dir = output.appendingPathComponent("frames")
  let index = try String(contentsOf: output.appendingPathComponent("index.ts"), encoding: .utf8)
  var expected = Set<String>()
  var total = 0
  var thumbnails = Set<Data>()
  let selection = canvas(3 * 480, 4 * 166)
  selection.setFillColor(red: 0.98, green: 0.95, blue: 0.91, alpha: 1)
  selection.fill(CGRect(x: 0, y: 0, width: 3 * 480, height: 4 * 166))
  let examples = ["stretch", "wave", "look", "sleep"]
  for light in lights {
    let room = load(output.appendingPathComponent("rooms/window/\(light).png"))
    precondition(room.width >= 870 && room.height >= 430)
  }
  for (c, coat) in coats.enumerated() {
    let sheet = canvas(4 * 380, 8 * 130)
    sheet.setFillColor(red: 0.98, green: 0.95, blue: 0.91, alpha: 1)
    sheet.fill(CGRect(x: 0, y: 0, width: 4 * 380, height: 8 * 130))
    for (i, pose) in poses.enumerated() {
      let pet = load(output.appendingPathComponent("pets/\(coat)/\(pose).png"))
      precondition(pet.width > 250 && pet.height > 250 && pet.alphaInfo != .none)
      for (j, light) in lights.enumerated() {
        for size in sizes {
          let key = "window-\(coat)-\(pose)-\(light)-\(size)"
          let filename = key + ".jpg"
          precondition(expected.insert(filename).inserted)
          precondition(
            index.contains("'\(key)': require('./frames/\(filename)')"), "Bad Metro entry \(key)")
          let file = dir.appendingPathComponent(filename)
          let image = load(file)
          let small = size == "small"
          precondition(image.width == (small ? 448 : 896) && image.height == 448)
          let data = try Data(contentsOf: file)
          precondition(data.count > 5000 && data.suffix(2) == Data([255, 217]), "Truncated \(key)")
          total += data.count
          let thumb = canvas(32, 32)
          thumb.draw(image, in: CGRect(x: 0, y: 0, width: 32, height: 32))
          precondition(
            thumbnails.insert(Data(bytes: thumb.data!, count: 32 * 32 * 4)).inserted,
            "Duplicate \(key)")
          sheet.draw(
            image,
            in: CGRect(
              x: j * 380 + (small ? 247 : 5), y: (7 - i) * 130 + 5, width: small ? 120 : 240,
              height: 120))
          if examples[j] == pose {
            selection.draw(
              image,
              in: CGRect(
                x: c * 480 + (small ? 322 : 0), y: (3 - j) * 166, width: small ? 158 : 316,
                height: 158))
          }
        }
      }
    }
    try save(sheet.makeImage()!, preview.appendingPathComponent("\(coat).jpg"))
  }
  let files = try fileManager.contentsOfDirectory(atPath: dir.path).filter { $0.hasSuffix(".jpg") }
  precondition(Set(files) == expected, "Missing or stale asset files")
  precondition(index.components(separatedBy: "require(").count == expected.count + 1)
  try save(selection.makeImage()!, preview.appendingPathComponent("overview.jpg"))
  print(
    "OK: 24 sprites, 4 backgrounds, \(expected.count) unique frames and Metro entries, \(total) JPEG bytes."
  )
}

try check()
