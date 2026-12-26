import Foundation
import CoreText
import CoreGraphics

// Render a handful of independently shaped Hebrew clusters into the game's 28-pixel cell.
let clusters = Array(CommandLine.arguments[1].filter { $0.isLetter })
let unique = Array(Set(clusters)).sorted()
let font = CTFontCreateWithName("Arial-BoldMT" as CFString, CGFloat(Int(CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : "16")!), nil)
var glyphs: [[String: Any]] = []
for cluster in unique {
    let line = CTLineCreateWithAttributedString(NSAttributedString(string: String(cluster), attributes: [
        NSAttributedString.Key(kCTFontAttributeName as String): font,
        NSAttributedString.Key(kCTForegroundColorFromContextAttributeName as String): true
    ]))
    let advance = CTLineGetTypographicBounds(line, nil, nil, nil)
    let width = Int(ceil(advance)) + 4
    let height = 28
    let ctx = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                        bytesPerRow: width, space: CGColorSpaceCreateDeviceGray(),
                        bitmapInfo: CGImageAlphaInfo.none.rawValue)!
    ctx.setFillColor(gray: 1, alpha: 1)
    ctx.textPosition = CGPoint(x: 2, y: 8)
    CTLineDraw(line, ctx)
    let pixels = UnsafeBufferPointer(start: ctx.data!.assumingMemoryBound(to: UInt8.self), count: width * height)
    // 0–16 is foreground intensity and 255 is transparent.
    var top = height, bottom = -1
    for y in 0..<height where pixels[y*width..<(y+1)*width].contains(where: { $0 > 0 }) {
        top = min(top,y); bottom = max(bottom,y)
    }
    precondition(bottom >= top && top > 0 && bottom < height-1)
    let data = Data(pixels[top*width..<(bottom+1)*width].map { $0 == 0 ? 255 : UInt8(max(1, Int($0)*16/255)) })
    glyphs.append(["cluster": String(cluster), "width": width, "top": top, "height": bottom-top+1,
                   "pixels": data.base64EncodedString()])
}
let data = try JSONSerialization.data(withJSONObject: glyphs, options: [.prettyPrinted,.sortedKeys])
FileHandle.standardOutput.write(data)
