// macOS adapter. The main Lua callback pauses while Visionaire plays a movie.
#import "display-text.h"
#import <Cocoa/Cocoa.h>
#import <fcntl.h>
#import <sys/param.h>
#import <dlfcn.h>

@interface KitorDeponiaCaption : NSView
@property(nonatomic,strong) NSAttributedString *line;
@property(nonatomic) NSRect viewport;
@property(nonatomic) BOOL parentFlipped;
@property(nonatomic) NSRect textRect;
@end
static const NSStringDrawingOptions options = NSStringDrawingUsesLineFragmentOrigin | NSStringDrawingUsesFontLeading;
@implementation KitorDeponiaCaption
- (NSView *)hitTest:(NSPoint)p { return nil; }
- (void)drawRect:(NSRect)dirty {
    [self.line drawWithRect:self.textRect options:options];
}
@end

static NSTimer *timer;
static BOOL plainCaptions;
static KitorDeponiaCaption *label;
static NSString *movie;
static NSDictionary *tracks;
static NSString *videos;
static double began;
static int descriptor=-1;

static NSString *trackFor(int fd) {
    char path[MAXPATHLEN];
    if (fcntl(fd,F_GETPATH,path)!=0) return nil;
    NSString *file=[NSString stringWithUTF8String:path];
    if(![file.lastPathComponent hasPrefix:@"video.vv"])return nil;
    if (![file.stringByDeletingLastPathComponent.stringByResolvingSymlinksInPath isEqualToString:videos]) return nil;
    return tracks[file.lastPathComponent] ? file.lastPathComponent : nil;
}
static void clearCaption(void) {
    [label removeFromSuperview];
    label=nil;
}
static void displayCaption(NSView *view, NSString *text) {
    NSRect bounds=view.bounds;
    CGFloat scale=MIN(bounds.size.width/1920.,bounds.size.height/1080.);
    if(!view || scale<=0){clearCaption();return;}
    if(!label || label.superview!=view){
        clearCaption();
        label=[[KitorDeponiaCaption alloc] initWithFrame:NSZeroRect];
        label.wantsLayer=YES;
        [view addSubview:label positioned:NSWindowAbove relativeTo:nil];
    }
    if([label.line.string isEqualToString:text] && NSEqualRects(bounds,label.viewport)
       && label.parentFlipped==view.isFlipped) return;
    label.viewport=bounds;
    label.parentFlipped=view.isFlipped;
    CGFloat unit=1.38*scale, width=1040*unit, pad=ceil(5*unit);
    NSMutableParagraphStyle *style=[NSMutableParagraphStyle new];
    style.baseWritingDirection=NSWritingDirectionRightToLeft;
    style.alignment=NSTextAlignmentCenter;
    style.lineSpacing=4*unit;
    style.lineBreakMode=NSLineBreakByWordWrapping;
    label.line=[[NSAttributedString alloc] initWithString:text attributes:@{
        NSFontAttributeName:[NSFont fontWithName:@"Arial-BoldMT" size:32*unit] ?: [NSFont boldSystemFontOfSize:32*unit],
        NSForegroundColorAttributeName:NSColor.whiteColor,
        NSStrokeColorAttributeName:NSColor.blackColor,
        NSStrokeWidthAttributeName:@(-4),
        NSParagraphStyleAttributeName:style
    }];
    CGFloat height=ceil([label.line boundingRectWithSize:NSMakeSize(width,CGFLOAT_MAX) options:options].size.height);
    label.textRect=NSMakeRect(pad,pad,width,height);
    height+=2*pad;
    CGFloat bottom=NSMidY(bounds)+(view.isFlipped?468:-468)*scale;
    label.frame=NSMakeRect(NSMidX(bounds)-width/2-pad,view.isFlipped?bottom-height:bottom,width+2*pad,height);
    label.needsDisplay=YES;
}
static void displayAt(NSView *view, NSString *file, double now) {
    if(!file){clearCaption();movie=nil;return;}
    if(![file isEqualToString:movie]) {
        movie=file;
        began=now;
        clearCaption();
    }
    double ms=1000*(now-began);
    NSString *text=nil;
    for(NSDictionary *cue in tracks[file]) {
        if(ms>=[cue[@"start"] doubleValue] && ms<[cue[@"end"] doubleValue]) {
            text=cue[@"text"];
            break;
        }
    }
    if(![text isKindOfClass:NSString.class] || !text.length){clearCaption();return;}
    displayCaption(view,displayText(text,plainCaptions));
}
static void update(void) {
    NSString *file=descriptor>=0 ? trackFor(descriptor) : nil;
    if (!file) {
        descriptor=-1;
        for(int fd=3;fd<128;fd++) {
            file=trackFor(fd);
            if(file){descriptor=fd;break;}
        }
    }
    NSView *view=nil;
    if(file) {
        for(NSWindow *w in NSApp.windows) {
            if(w.isVisible && w.contentView.bounds.size.width>view.bounds.size.width) view=w.contentView;
        }
    }
    displayAt(view,file,NSProcessInfo.processInfo.systemUptime);
}
int deponia_captions_off(void *state){
    [timer invalidate]; timer=nil; movie=nil; descriptor=-1;
    clearCaption();
    return 0;
}
static BOOL validTracks(NSDictionary *candidate) {
    if (![candidate isKindOfClass:NSDictionary.class] || candidate.count!=24) return NO;
    // English ASS event counts by Steam movie number, including both resolutions.
    static const unsigned char expected[] = {
        10,0,0,17,17,10,2,2,4,4,0,0,0,0,22,22,8,8,8,8,16,16,0,0,17,17,28,28,0,0,2,2,1,1
    };
    for (unsigned i=0; i<sizeof(expected); i++) {
        if (!expected[i]) continue;
        NSString *name=[NSString stringWithFormat:@"video.vv%03u",i];
        NSArray *cues=candidate[name];
        if (![cues isKindOfClass:NSArray.class] || cues.count!=expected[i]) return NO;
        double previous=0;
        for (NSDictionary *cue in cues) {
            if (![cue isKindOfClass:NSDictionary.class] ||
                ![cue[@"text"] isKindOfClass:NSString.class] || ![cue[@"text"] length] ||
                ![cue[@"start"] isKindOfClass:NSNumber.class] || ![cue[@"end"] isKindOfClass:NSNumber.class]) return NO;
            double start=[cue[@"start"] doubleValue], end=[cue[@"end"] doubleValue];
            if (start<previous || end<=start) return NO;
            previous=end;
        }
    }
    return YES;
}
int deponia_captions_on(void *state){
    // Only let Lua suppress native subtitles once the complete timeline is ready.
    void (*pushBoolean)(void *,int)=dlsym(RTLD_DEFAULT,"lua_pushboolean");
    if(!pushBoolean || !state || ![NSThread isMainThread])return 0;
    double (*number)(void *,int)=dlsym(RTLD_DEFAULT,"lua_tonumber");
    if(!number)return 0;
    plainCaptions=number(state,1)==1;
    if(timer){pushBoolean(state,1);return 1;}
    NSString *resources=NSBundle.mainBundle.resourcePath.stringByResolvingSymlinksInPath;
    videos=[resources stringByAppendingPathComponent:@"videos"];
    NSData *data=[NSData dataWithContentsOfFile:[resources stringByAppendingPathComponent:@"kitor-movie/cues.json"]];
    if(!data)return 0;
    tracks=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    if(!validTracks(tracks))return 0;
    timer=[NSTimer timerWithTimeInterval:1.0/30 repeats:YES block:^(NSTimer *t){update();}];
    [NSRunLoop.mainRunLoop addTimer:timer forMode:NSRunLoopCommonModes];
    pushBoolean(state,1);
    return 1;
}
