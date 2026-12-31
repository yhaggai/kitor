#import <Cocoa/Cocoa.h>
#import <objc/runtime.h>

typedef struct lua_State lua_State;
@interface MemoriaLabel : NSView
@property(nonatomic,strong) NSImage *image;
@property(nonatomic) CGFloat centerY, centerX;
@end
@implementation MemoriaLabel
- (NSView *)hitTest:(NSPoint)point { return nil; }
- (BOOL)isOpaque { return NO; }
- (void)drawRect:(NSRect)dirty {
    NSRect bounds=self.bounds;
    CGFloat scale=MIN(bounds.size.width/1920.,bounds.size.height/1080.);
    CGFloat w=scale*self.image.size.width, h=scale*self.image.size.height;
    NSRect dst=NSMakeRect(round(NSMidX(bounds)+(self.centerX-960)*scale-w/2),
        round(NSMidY(bounds)+(540-self.centerY)*scale-h/2),w,h);
    [self.image drawInRect:dst fromRect:NSZeroRect
        operation:NSCompositingOperationSourceOver fraction:1.0];
}
@end

// The embedded Lua host supplies no public C API symbols. Use no-argument
// module calls to pass a bounded numeric language-row ID on the main thread.
static NSMutableDictionary<NSNumber *,MemoriaLabel *> *visible;
static unsigned int rowID;
static void appendDigit(unsigned int digit) {
    if(NSThread.isMainThread && rowID<10000000) rowID=rowID*10+digit;
}
#define DIGIT(n) int memoria_digit_##n(lua_State *state) { appendDigit(n); return 0; }
DIGIT(0) DIGIT(1) DIGIT(2) DIGIT(3) DIGIT(4)
DIGIT(5) DIGIT(6) DIGIT(7) DIGIT(8) DIGIT(9)
int memoria_reset(lua_State *state) {
    if(NSThread.isMainThread) rowID=0;
    return 0;
}
int memoria_hide(lua_State *state) {
    if(NSThread.isMainThread){
        [visible[@(rowID)] removeFromSuperview];
        [visible removeObjectForKey:@(rowID)];
    }
    return 0;
}
static int placeItem(CGFloat y) {
    if(NSThread.isMainThread) {
        visible[@(rowID)].centerY=y;
        visible[@(rowID)].needsDisplay=YES;
    }
    return 0;
}
int memoria_target(lua_State *state) { return placeItem(1012); }
int memoria_held(lua_State *state) { return placeItem(68); }
int memoria_disabled(lua_State *state) {
    if(NSThread.isMainThread) visible[@(rowID)].alphaValue=0.5;
    return 0;
}
static unsigned int anchorY,anchorX;
int memoria_horizontal(lua_State *state) {
    if(NSThread.isMainThread) anchorX=MIN(rowID,1920u);
    return 0;
}
int memoria_panel(lua_State *state) {
    if(!NSThread.isMainThread) return 0;
    MemoriaLabel *label=visible[@(rowID)];
    CGFloat w=label.image.size.width/2, h=label.image.size.height/2;
    label.centerX=MAX(w+10,MIN(1910-w,anchorX));
    label.centerY=MAX(h+10,MIN(1070-h,anchorY+h));
    if(rowID==5958 || rowID==5965 || rowID==5972 || rowID==301592 || rowID==301599)
        label.centerX=MIN(1910-w,anchorX+130+w);
    if(rowID==5214) label.centerX=MIN(1910-w,anchorX+230+w);
    label.needsDisplay=YES;
    return 0;
}
int memoria_scroll(lua_State *state) {
    if(!NSThread.isMainThread) return 0;
    MemoriaLabel *label=visible[@371863];
    label.centerX=960;
    label.centerY=(CGFloat)rowID-20000+label.image.size.height/2;
    label.needsDisplay=YES;
    return 0;
}
int memoria_anchor(lua_State *state) {
    if(NSThread.isMainThread) anchorY=MIN(rowID,1080u);
    return 0;
}
int memoria_show(lua_State *state) {
    if(!NSThread.isMainThread || !rowID) return 0;
    @autoreleasepool {
        NSWindow *window=NSApp.keyWindow ?: NSApp.mainWindow;
        if(!window) {
            for(NSWindow *candidate in NSApp.windows)
                if(candidate.visible && [candidate.title isEqualToString:@"Memoria"]) { window=candidate; break; }
        }
        NSView *content=window.contentView;
        fprintf(stderr,"memoria row %u content %s\n",rowID,content ? class_getName(content.class) : "none");
        if(!content) return 0;
        static NSDictionary *images;
        if(!images){
            NSString *manifest=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"memoria-he/images.json"];
            NSData *data=[NSData dataWithContentsOfFile:manifest];
            if(!data)return 0;
            images=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
        }
        NSString *imageID=images[[NSString stringWithFormat:@"%u",rowID]];
        if(!imageID)return 0;
        static NSData *packed;
        static NSDictionary *ranges;
        if(!ranges) {
            NSString *base=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"memoria-he"];
            NSData *index=[NSData dataWithContentsOfFile:[base stringByAppendingPathComponent:@"ranges.json"]];
            if(index) {
                ranges=[NSJSONSerialization JSONObjectWithData:index options:0 error:nil];
                packed=[NSData dataWithContentsOfFile:[base stringByAppendingPathComponent:@"images.bin"] options:NSDataReadingMappedIfSafe error:nil];
            }
        }
        NSImage *image=nil;
        if(ranges) {
            NSArray *range=ranges[imageID];
            if(range.count!=2)return 0;
            NSUInteger offset=[range[0] unsignedIntegerValue],size=[range[1] unsignedIntegerValue];
            if(offset>packed.length || size>packed.length-offset)return 0;
            image=[[NSImage alloc] initWithData:[packed subdataWithRange:NSMakeRange(offset,size)]];
        } else {
        NSString *file=[NSString stringWithFormat:@"memoria-he/%@.png",imageID];
        NSString *path=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:file];
        image=[[NSImage alloc] initWithContentsOfFile:path];
        }
        if(!image) { fprintf(stderr,"missing image\n"); return 0; }
        if(!visible) visible=[NSMutableDictionary dictionary];
        [visible[@(rowID)] removeFromSuperview];
        MemoriaLabel *label=[[MemoriaLabel alloc] initWithFrame:content.bounds];
        label.image=image;
        label.centerX=960;
        label.centerY=890;
        if(rowID>=6000000 && rowID<6200000) {
            label.centerY=MIN(1060-image.size.height/2,anchorY+image.size.height/2);
            label.centerX=960;
        }
        if(rowID>=8000000 && rowID<8100000) {
            label.centerY=MIN(1050,anchorY+21);
            label.centerX=959;
        }
        switch(rowID) {
            case 9999901: label.centerX=1060; label.centerY=700; break;
            case 9999902: label.centerX=860; label.centerY=700; break;
            case 1635: label.centerY=790; break;
            case 1628: label.centerY=873; break;
            case 75259: label.centerX=1600; label.centerY=990; break;
            case 75273: label.centerX=1310; label.centerY=990; break;
            case 5165: label.centerX=285; label.centerY=360; break;
            case 5221: label.centerX=1160-image.size.width/2; label.centerY=414; break;
            case 5228: label.centerX=1160-image.size.width/2; label.centerY=495; break;
            case 5235: label.centerX=1160-image.size.width/2; label.centerY=581; break;
            case 75208: label.centerX=285; label.centerY=360; break;
            case 3596: label.centerY=400; break;
            case 3603: label.centerY=485; break;
            case 576040: label.centerY=570; break;
            case 3617: label.centerY=655; break;
            case 3624: label.centerY=740; break;
            case 3631: label.centerY=825; break;
        }
        if(label.centerY>=400 && label.centerY<=825 && rowID!=1635 && rowID<6000000 && label.centerX==960)
            label.centerX=1550-image.size.width/2;
        label.autoresizingMask=NSViewWidthSizable|NSViewHeightSizable;
        label.wantsLayer=YES;
        [content addSubview:label positioned:NSWindowAbove relativeTo:nil];
        visible[@(rowID)]=label;
        label.needsDisplay=YES;
    }
    return 0;
}

#import "movies.m"
