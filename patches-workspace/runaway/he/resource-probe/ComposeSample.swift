import Foundation
import CoreText
import CoreGraphics

let phrase = CommandLine.arguments[1]
let font = CTFontCreateWithName("Arial-BoldMT" as CFString, 16, nil)
let vowels = Set((0x5b0...0x5bb).map { UInt32($0) } + [0x5c7])
let clusters = phrase.filter { $0.isLetter }
var bases = Set<String>()
var marks = Set<String>()
for cluster in clusters {
    let scalars = cluster.unicodeScalars
    bases.insert(String(String.UnicodeScalarView(scalars.filter { !vowels.contains($0.value) })))
    let mark = String(String.UnicodeScalarView(scalars.filter { vowels.contains($0.value) }))
    if !mark.isEmpty { marks.insert(mark) }
}
func mask(_ text: String, width: Int, center: CGFloat) -> [UInt8] {
    let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [
        NSAttributedString.Key(kCTFontAttributeName as String): font,
        NSAttributedString.Key(kCTForegroundColorFromContextAttributeName as String): true
    ]))
    let advance = CTLineGetTypographicBounds(line, nil, nil, nil)
    let ctx = CGContext(data: nil, width: width, height: 28, bitsPerComponent: 8,
                        bytesPerRow: width, space: CGColorSpaceCreateDeviceGray(),
                        bitmapInfo: CGImageAlphaInfo.none.rawValue)!
    ctx.setFillColor(gray: 1, alpha: 1)
    ctx.translateBy(x: center, y: 0)
    ctx.scaleBy(x: 0.7, y: 1)
    ctx.textPosition = CGPoint(x: -advance/2, y: 8)
    CTLineDraw(line, ctx)
    return Array(UnsafeBufferPointer(start: ctx.data!.assumingMemoryBound(to: UInt8.self), count: width*28))
}
func glyph(_ key: String, _ mask: [UInt8], _ width: Int) -> [String: Any] {
    let rows = (0..<28).filter { r in mask[r*width..<(r+1)*width].contains(where: {$0>0}) }
    let top = rows.first!, bottom = rows.last!
    precondition(top > 0 && bottom < 27)
    let pixels = Data(mask[top*width..<(bottom+1)*width].map { $0==0 ? 255 : UInt8(max(1, Int($0)*16/255)) })
    return ["cluster":key,"width":width,"height":bottom-top+1,"top":top,"pixels":pixels.base64EncodedString()]
}
var result: [[String:Any]] = []
for base in bases.sorted() {
    // Fixed cell with space at left, and optical center five pixels from the right.
    result.append(glyph(base,mask(base,width:16,center:12),16))
}
for mark in marks.sorted() {
    // Extract the vowel coverage from the same reference letter, with the letter removed.
    let plain = mask("ב",width:24,center:12)
    let pointed = mask("ב"+mark,width:24,center:12)
    let delta = zip(plain,pointed).map { $1 > $0 ? $1-$0 : 0 }
    let rows = (0..<28).flatMap { y in (0..<8).map { x in delta[y*24+x+10] } }
    result.append(glyph(mark,rows,8))
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:result,options:[.prettyPrinted,.sortedKeys]))
