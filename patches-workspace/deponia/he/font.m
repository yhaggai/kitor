#import <Cocoa/Cocoa.h>
#import "display-text.h"
extern const char *lua_tolstring(void *,int,size_t *);
extern void lua_pushlstring(void *,const char *,size_t);
extern void lua_pushinteger(void *,long long);
extern double lua_tonumber(void *,int);
int deponia_font(void *L){
 @autoreleasepool {
    size_t len=0;
    const char *bytes=lua_tolstring(L,1,&len);
    if(!bytes || !len)return 0;
    NSString *s=[[NSString alloc] initWithBytes:bytes length:len encoding:NSUTF8StringEncoding];
    if(!s)return 0;
    s=displayText(s,lua_tonumber(L,4)==1);
    CGFloat size=lua_tonumber(L,5)==24 ? 24 : 32;
    CGFloat width=lua_tonumber(L,2);
    if(width<100 || width>1920)return 0;
    unsigned color=(unsigned)lua_tonumber(L,3);
    NSColor *ink=[NSColor colorWithSRGBRed:(color>>16)/255. green:((color>>8)&255)/255. blue:(color&255)/255. alpha:1];
    NSMutableParagraphStyle *style=[NSMutableParagraphStyle new];
    style.baseWritingDirection=NSWritingDirectionRightToLeft;
    style.alignment=NSTextAlignmentCenter;
    style.lineSpacing=4;
    style.lineBreakMode=NSLineBreakByWordWrapping;
    NSAttributedString *line=[[NSAttributedString alloc] initWithString:s attributes:@{
        NSFontAttributeName:[NSFont fontWithName:@"Arial-BoldMT" size:size] ?: [NSFont boldSystemFontOfSize:size],
        NSForegroundColorAttributeName:ink, NSStrokeColorAttributeName:NSColor.blackColor,
        NSStrokeWidthAttributeName:@(-4),NSParagraphStyleAttributeName:style
    }];
    NSStringDrawingOptions opts=NSStringDrawingUsesLineFragmentOrigin|NSStringDrawingUsesFontLeading;
    CGFloat natural=ceil(line.size.width)+2;
    width=MIN(natural,width);
    CGFloat height=ceil([line boundingRectWithSize:NSMakeSize(width,CGFLOAT_MAX) options:opts].size.height);
    if(height<=0 || height>1050)return 0;
    NSBitmapImageRep *bmp=[[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:width+10 pixelsHigh:height+10 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
    if(!bmp)return 0;
    [NSGraphicsContext saveGraphicsState];
    NSGraphicsContext.currentContext=[NSGraphicsContext graphicsContextWithBitmapImageRep:bmp];
    [line drawWithRect:NSMakeRect(5,5,width,height) options:opts];
    [NSGraphicsContext restoreGraphicsState];
    NSData *data=[bmp representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    if(!data.length)return 0;
    lua_pushlstring(L,data.bytes,data.length);
    lua_pushinteger(L,bmp.pixelsWide);
    lua_pushinteger(L,bmp.pixelsHigh);
    return 3;
 }
}
