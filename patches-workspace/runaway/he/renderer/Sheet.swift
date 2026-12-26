// Offline CoreText rendering companion for hebrew_render.h.
import AppKit
import CoreText
let size = Int(CommandLine.arguments[1])!
let path = CommandLine.arguments[2]
var glyphs: [String] = []
while let text = readLine() { glyphs.append(text) }
let cols = 16, cw = 92, ch = size * 7 / 5 + 23
let width = cols * cw, height = ((glyphs.count + cols - 1) / cols) * ch
let rgb = CGColorSpaceCreateDeviceRGB()
let out = CGContext(data:nil,width:width,height:height,bitsPerComponent:8,bytesPerRow:width*4,space:rgb,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
out.setFillColor(gray:1,alpha:1)
out.fill(CGRect(x:0,y:0,width:width,height:height))
let font = CTFontCreateWithName("Arial-BoldMT" as CFString,CGFloat(size),nil)
precondition(CTFontCopyPostScriptName(font) as String == "Arial-BoldMT")
let para = NSMutableParagraphStyle()
para.baseWritingDirection = .rightToLeft
func line(_ s:String) -> CTLine {
    CTLineCreateWithAttributedString(NSAttributedString(string:s,attributes:[.font:font,.paragraphStyle:para,NSAttributedString.Key(kCTForegroundColorFromContextAttributeName as String):true]))
}
let body = Int(CTLineGetBoundsWithOptions(line("ח"),.useGlyphPathBounds).maxY.rounded())
var csv = "cluster,codepoints,left,bottom,right,top\n"
var clipped = 0
for (i,s) in glyphs.enumerated() {
    let x = (i % cols)*cw, y = height-(i/cols+1)*ch
    let baseline = y+16+size*7/5-size
    let text = line(s)
    let advance = Int(CTLineGetTypographicBounds(text,nil,nil,nil)+1)
    let bounds = CTLineGetBoundsWithOptions(text,.useGlyphPathBounds)
    let codes = s.unicodeScalars.map { String(format:"%03X",$0.value) }.joined(separator:" ")
    csv += "\(s),\(codes),\(bounds.minX),\(bounds.minY),\(bounds.maxX),\(bounds.maxY)\n"
    if bounds.minY < CGFloat(size-size*7/5) || bounds.maxY > CGFloat(size) || bounds.isEmpty { clipped += 1; print(codes,bounds) }
    out.setFillColor(red:0.78,green:0.88,blue:0.96,alpha:1)
    for h in [baseline,baseline+body] { out.fill(CGRect(x:x+1,y:h,width:cw-2,height:1)) }
    out.setFillColor(gray:0,alpha:1)
    out.textPosition = CGPoint(x:x+(cw-advance)/2,y:baseline)
    CTLineDraw(text,out)
    let label = CTLineCreateWithAttributedString(NSAttributedString(string:codes,attributes:[.font:NSFont.monospacedSystemFont(ofSize:9,weight:.regular)]))
    out.textPosition = CGPoint(x:x+cw/2-Int(CTLineGetTypographicBounds(label,nil,nil,nil)/2),y:y+4)
    CTLineDraw(label,out)
}
try csv.write(toFile:path+".csv",atomically:true,encoding:.utf8)
try NSBitmapImageRep(cgImage:out.makeImage()!).representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:path+".png"))
print(size,glyphs.count,"vertical exceptions",clipped)
