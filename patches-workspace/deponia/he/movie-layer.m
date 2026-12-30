// macOS adapter. The main Lua callback pauses while Visionaire plays a movie.
#import <Cocoa/Cocoa.h>
#import <fcntl.h>
#import <sys/param.h>

@interface KitorDeponiaCaption : NSImageView
@end
@implementation KitorDeponiaCaption
- (NSView *)hitTest:(NSPoint)p { return nil; }
@end

static NSTimer *timer;
static KitorDeponiaCaption *label;
static NSString *movie;
static NSString *current;
static NSDictionary *tracks;
static NSString *assets;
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
    current=nil;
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
    if(!file){clearCaption();movie=nil;return;}
    double now=NSProcessInfo.processInfo.systemUptime;
    if(![file isEqualToString:movie]) {
        movie=file;
        began=now;
        clearCaption();
    }
    double ms=1000*(now-began);
    NSString *sprite=nil;
    NSDictionary *selected=nil;
    for(NSDictionary *cue in tracks[file]) {
        if(ms>=[cue[@"start"] doubleValue] && ms<[cue[@"end"] doubleValue]) {
            sprite=cue[@"sprite"];
            selected=cue;
            break;
        }
    }
    if(!sprite){clearCaption();return;}
    NSView *view=nil;
    for(NSWindow *w in NSApp.windows) {
        if(w.isVisible && w.contentView.bounds.size.width>view.bounds.size.width) view=w.contentView;
    }
    if(!view)return;
    if(!label || label.superview!=view){
        clearCaption();
        label=[[KitorDeponiaCaption alloc] initWithFrame:NSZeroRect];
        label.wantsLayer=YES;
        label.imageScaling=NSImageScaleProportionallyUpOrDown;
        [view addSubview:label positioned:NSWindowAbove relativeTo:nil];
    }
    if(![sprite isEqualToString:current]){
        if(sprite.length!=68 || ![sprite isEqualToString:sprite.lastPathComponent])return;
        NSData *archive=[NSData dataWithContentsOfFile:[assets stringByAppendingPathComponent:@"captions.bin"] options:NSDataReadingMappedIfSafe error:nil];
        NSUInteger start=[selected[@"offset"] unsignedIntegerValue];
        NSUInteger length=[selected[@"length"] unsignedIntegerValue];
        if(!archive || start>archive.length || length>archive.length-start || !length){clearCaption();return;}
        label.image=[[NSImage alloc] initWithData:[archive subdataWithRange:NSMakeRange(start,length)]];
        current=sprite;
    }
    NSSize size=view.bounds.size;
    CGFloat scale=MIN(size.width/1920.0,size.height/1080.0);
    CGFloat width=label.image.representations.firstObject.pixelsWide*scale*1.38;
    CGFloat height=label.image.representations.firstObject.pixelsHigh*scale*1.38;
    CGFloat y=(size.height-1080*scale)/2+72*scale;
    label.frame=NSMakeRect((size.width-width)/2,view.isFlipped?size.height-height-y:y,width,height);
    [label setNeedsDisplay:YES];
}
int deponia_captions_off(void *state){
    [timer invalidate]; timer=nil; movie=nil;
    clearCaption();
    return 0;
}
int deponia_captions_on(void *state){
    if(timer || ![NSThread isMainThread])return 0;
    NSString *resources=NSBundle.mainBundle.resourcePath.stringByResolvingSymlinksInPath;
    videos=[resources stringByAppendingPathComponent:@"videos"];
    assets=[resources stringByAppendingPathComponent:@"kitor-movie"];
    NSData *data=[NSData dataWithContentsOfFile:[assets stringByAppendingPathComponent:@"cues.json"]];
    if(!data)return 0;
    tracks=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    if(![tracks isKindOfClass:NSDictionary.class])return 0;
    timer=[NSTimer timerWithTimeInterval:1.0/30 repeats:YES block:^(NSTimer *t){update();}];
    [NSRunLoop.mainRunLoop addTimer:timer forMode:NSRunLoopCommonModes];
    return 0;
}
