import AppKit
import PDFKit
let original=CGPDFDocument(URL(fileURLWithPath:CommandLine.arguments[1]) as CFURL)!
var box=CGRect(x:0,y:0,width:720,height:504)
let url=URL(fileURLWithPath:"Fallen-he.pdf")
let ctx=CGContext(url as CFURL,mediaBox:&box,nil)!
var pages=["הנופלים\nסיפור מעולמה של פרימורדיה\nמארק יוהלם\nאיורים מאת תמאש סאטמארי וויקטור פלוג","״הקיצו, קומו, או היו נפולים לנצח.״\nג׳ון מילטון, גן העדן האבוד","א\nהקיצו"]
for s in try String(contentsOfFile:"fallen-he.txt",encoding:.utf8).split(separator:"@"){
 let body=s.split(separator:"\n",maxSplits:1)
 precondition(Int(body[0])==pages.count-2)
 pages.append(String(body[1]).trimmingCharacters(in:.whitespacesAndNewlines).replacingOccurrences(of:"\n*\n",with:"\n      ⁂\n"))
}
precondition(pages.count==48)
for (i,text) in pages.enumerated(){
 ctx.beginPDFPage(nil)
 ctx.drawPDFPage(original.page(at:i+1)!)
 ctx.setFillColor(CGColor(red:0.975,green:0.95,blue:0.89,alpha:1));ctx.fill(CGRect(x:360,y:0,width:360,height:504))
 NSGraphicsContext.current=NSGraphicsContext(cgContext:ctx,flipped:false)
 let title=[0,1,2,16,28,44].contains(i)
 func label(_ t:String,_ size:CGFloat,_ center:Bool)->NSAttributedString{
 let p=NSMutableParagraphStyle();p.alignment=center ? .center : .right;p.baseWritingDirection = .rightToLeft;p.lineSpacing=size*0.21;p.paragraphSpacing=size*0.46
 return NSAttributedString(string:t,attributes:[.font:NSFont(name:"ArialHebrew",size:size) ?? NSFont.systemFont(ofSize:size),.paragraphStyle:p,.foregroundColor:NSColor(red:0.18,green:0.13,blue:0.09,alpha:1)])
 }
 var size:CGFloat=title ? 20:13
 let opt:NSString.DrawingOptions=[.usesLineFragmentOrigin,.usesFontLeading]
 while true {
 let a=label(text,size,title)
 let h=ceil(a.boundingRect(with:CGSize(width:300,height:2000),options:opt).height)
 if h<420 {a.draw(with:CGRect(x:390,y:title ? (504-h)/2:455-h,width:300,height:h+2),options:opt);break}
 size-=0.25;precondition(size>7)
 }
 label("פרימורדיה     /     הנופלים",9,true).draw(in:CGRect(x:390,y:467,width:300,height:17))
 if i>=3 && i<=44 {label(String(i-2),10,true).draw(in:CGRect(x:390,y:11,width:300,height:18))}
 NSGraphicsContext.current=nil
 ctx.endPDFPage()
}
ctx.closePDF()
let pdf=PDFDocument(url:url)!
for i in [0,3,30,46] {let img=pdf.page(at:i)!.thumbnail(of:CGSize(width:900,height:630),for:.mediaBox);try NSBitmapImageRep(data:img.tiffRepresentation!)!.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"samples/fallen-\(i).png"))}
