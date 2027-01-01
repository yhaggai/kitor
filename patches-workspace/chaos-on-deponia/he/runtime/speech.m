#import <Cocoa/Cocoa.h>
#import <dlfcn.h>
#import "choice.h"

// Visionaire closes Lua before SDL destroys its window. Cocoa still needs
// the registered NSView class when it walks the window's subviews at exit.
static void retainRenderer(void) {
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        Dl_info info;
        if (dladdr((const void *)&retainRenderer, &info)) {
            // Keep one reference for the lifetime of the process.
            (void)dlopen(info.dli_fname, RTLD_LAZY | RTLD_LOCAL);
        }
    });
}

static const NSStringDrawingOptions options =
    NSStringDrawingUsesLineFragmentOrigin | NSStringDrawingUsesFontLeading;

@interface ChaosSpeech : NSView
@property(nonatomic) NSInteger key;
@property(nonatomic,strong) NSAttributedString *line;
@property(nonatomic,strong) NSAttributedString *outline;
@property(nonatomic) NSSize measured;
@property(nonatomic) NSPoint origin;
@property(nonatomic) NSPoint cursor;
@end

@implementation ChaosSpeech
- (NSView *)hitTest:(NSPoint)point { return nil; }
- (BOOL)isOpaque { return NO; }
- (void)drawRect:(NSRect)dirty {
    NSRect b = self.bounds;
    CGFloat scale = MIN(b.size.width / 1920., b.size.height / 1080.);
    CGFloat x = NSMidX(b) + (self.origin.x - 960) * scale;
    CGFloat y = NSMidY(b) + (540 - self.origin.y - self.measured.height) * scale;
    [NSGraphicsContext saveGraphicsState];
    NSAffineTransform *transform = [NSAffineTransform transform];
    [transform translateXBy:round(x) yBy:round(y)];
    [transform scaleBy:scale];
    [transform concat];
    NSRect box = (NSRect){NSZeroPoint,self.measured};
    if (self.cursor.x >= 0) {
        // SDL draws the original animated pointer below our transparent views.
        // Exclude each cog separately so the overlapping edges stay clear.
        CGFloat cx = self.cursor.x-self.origin.x;
        CGFloat cy = self.origin.y+self.measured.height-self.cursor.y;
        NSRect bounds = NSInsetRect(box,-8,-8);
        for (NSValue *shape in @[
                [NSValue valueWithRect:NSMakeRect(cx+3,cy-51,44,44)],
                [NSValue valueWithRect:NSMakeRect(cx+29,cy-18,23,23)]]) {
            NSBezierPath *clip = [NSBezierPath bezierPathWithRect:bounds];
            [clip appendBezierPathWithOvalInRect:shape.rectValue];
            clip.windingRule = NSWindingRuleEvenOdd;
            [clip addClip];
        }
    }
    [self.outline drawWithRect:box options:options];
    [self.line drawWithRect:box options:options];
    [NSGraphicsContext restoreGraphicsState];
}
@end

static NSMutableDictionary<NSNumber *,ChaosSpeech *> *visible;
static NSDictionary *lines;
static NSInteger number, slot, x, y;
static BOOL partial = YES;
static void setPartial(BOOL value) {
    if (partial == value) return;
    partial = value;
    for (ChaosSpeech *label in visible.allValues) label.key = -1;
}
int chaos_plain(void *L) { setPartial(NO); return 0; }
int chaos_selective(void *L) { setPartial(YES); return 0; }
#define DIGIT(n) int chaos_digit_##n(void *L) { number = (number % 100000000) * 10 + n; return 0; }
DIGIT(0) DIGIT(1) DIGIT(2) DIGIT(3) DIGIT(4)
DIGIT(5) DIGIT(6) DIGIT(7) DIGIT(8) DIGIT(9)
int chaos_reset(void *L) { number = 0; return 0; }
int chaos_slot(void *L) { slot = number; return 0; }
int chaos_horizontal(void *L) { x = number; return 0; }
int chaos_anchor(void *L) { y = number; return 0; }
int chaos_hide(void *L) {
    [visible[@(number)] removeFromSuperview];
    [visible removeObjectForKey:@(number)];
    return 0;
}

static void layout(ChaosSpeech *label, NSArray *entry) {
    NSMutableParagraphStyle *style = [NSMutableParagraphStyle new];
    style.baseWritingDirection = NSWritingDirectionRightToLeft;
    style.alignment = NSTextAlignmentCenter;
    style.lineSpacing = 4;
    BOOL ui = [entry[6] isKindOfClass:NSNumber.class];
    BOOL roll = [entry[5] isEqual:@"roll"];
    if (ui) style.lineSpacing = roll ? 8 : 0;
    unsigned rgb = 0;
    [[NSScanner scannerWithString:[entry[3] substringFromIndex:1]] scanHexInt:&rgb];
    NSColor *color = [NSColor colorWithSRGBRed:(rgb>>16)/255.
        green:((rgb>>8)&255)/255. blue:(rgb&255)/255. alpha:1];
    NSShadow *shadow = [NSShadow new];
    shadow.shadowColor = NSColor.blackColor;
    shadow.shadowOffset = NSMakeSize(0,-1);
    CGFloat width = [entry[1] doubleValue], height = [entry[4] doubleValue] - (ui ? 0 : 8);
    for (CGFloat size = [entry[2] doubleValue]; size >= 12; size--) {
        NSFont *font = [NSFont fontWithName:@"Arial-BoldMT" size:size] ?: [NSFont boldSystemFontOfSize:size];
        NSAttributedString *line = [[NSAttributedString alloc] initWithString:entry[partial ? 0 : 7] attributes:@{
            NSFontAttributeName:font, NSForegroundColorAttributeName:color,
            NSParagraphStyleAttributeName:style
        }];
        NSRect rect = [line boundingRectWithSize:NSMakeSize(width,CGFLOAT_MAX) options:options];
        CGFloat measuredWidth = MIN(width,ceil(rect.size.width)+2);
        rect = [line boundingRectWithSize:NSMakeSize(measuredWidth,CGFLOAT_MAX) options:options];
        CGFloat h = ceil(rect.size.height)+2;
        if (h > height && size > 12) continue;
        // Keep the layout width identical during measurement and drawing.
        label.measured = NSMakeSize(measuredWidth,h);
        NSMutableAttributedString *outline = [line mutableCopy];
        [outline addAttributes:@{ NSShadowAttributeName:shadow,
            NSStrokeColorAttributeName:NSColor.blackColor, NSStrokeWidthAttributeName:@(400./size)
        } range:NSMakeRange(0,line.length)];
        label.outline = outline;
        label.line = line;
        label.key = number;
        break;
    }
}

static void loadLines(void) {
    if (!lines) {
        retainRenderer();
        NSString *path = [NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"chaos-he/strings.json"];
        NSData *data = [NSData dataWithContentsOfFile:path];
        if (!data) return;
        lines = [NSJSONSerialization JSONObjectWithData:data options:0 error:NULL];
        visible = [NSMutableDictionary dictionary];
    }
}
static NSView *gameCanvas(void) {
    NSView *canvas = nil;
    for (NSWindow *w in NSApp.windows) {
        if (![w.contentView isKindOfClass:NSClassFromString(@"SDLView")]) continue;
        canvas = w.contentView;
        if (w.isVisible) break;
    }
    return canvas;
}
static ChaosSpeech *newLabel(NSView *canvas) {
    ChaosSpeech *label = [[ChaosSpeech alloc] initWithFrame:canvas.bounds];
    label.cursor = NSMakePoint(-1,-1);
    label.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    label.wantsLayer = YES;
    [canvas addSubview:label positioned:NSWindowAbove relativeTo:nil];
    return label;
}
int chaos_show(void *L) {
    if (!NSThread.isMainThread) return 0;
    @autoreleasepool {
        loadLines();
        NSArray *entry = lines[@(number).stringValue];
        if (!entry) return 0;
        ChaosSpeech *label = visible[@(slot)];
        if (!label) {
            NSView *canvas=gameCanvas();
            if (!canvas) return 0;
            label=newLabel(canvas);
            visible[@(slot)] = label;
        }
        NSView *canvas = label.superview;
        NSWindow *window = canvas.window;
        NSPoint pointer = [canvas convertPoint:window.mouseLocationOutsideOfEventStream fromView:nil];
        BOOL choice = [entry[5] isEqual:@"choice"];
        if (choice && window.isKeyWindow && choiceContains(canvas.bounds,canvas.isFlipped,pointer,x,y)) {
            number = 2000000 + [entry[6] integerValue];
            entry = lines[@(number).stringValue];
        }
        BOOL changed = label.key != number;
        if (changed) layout(label,entry);
        CGFloat w = label.measured.width, h = label.measured.height;
        CGFloat top = [entry[4] integerValue] == 360 ? y+4 : y-h-4;
        NSPoint p = NSMakePoint(MAX(19,MIN(1901-w,x-w/2)),MAX(10,MIN(1070-h,top)));
        if (number >= 1000000) {
            CGFloat width = [entry[1] doubleValue], height = [entry[4] doubleValue];
            BOOL roll = [entry[5] isEqual:@"roll"];
            p.x = choice ? x+927-w : x+(width-w)/2;
            p.y = choice ? y+23-h/2 : roll ? y-100000 : y+(height-h)/2;
        }
        NSPoint cursor = gamePoint(canvas.bounds,canvas.isFlipped,pointer);
        if (!window.isKeyWindow || !NSIntersectsRect(NSMakeRect(cursor.x,cursor.y-5,52,56),
                NSInsetRect(NSMakeRect(p.x,p.y,w,h),-5,-5))) {
            cursor = NSMakePoint(-1,-1);
        }
        if (changed || !NSEqualPoints(label.origin,p) || !NSEqualPoints(label.cursor,cursor)) {
            label.cursor = cursor;
            label.origin = p;
            label.needsDisplay = YES;
        }
    }
    return 0;
}

#import "movies.m"
