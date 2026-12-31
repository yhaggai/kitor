// Visionaire suspends its Lua frame callback during movies. AppKit still
// services timers. Observe only movie paths opened by this game process.
#import <fcntl.h>
#import <sys/param.h>

@interface MemoriaCaption : NSTextField
@end
@implementation MemoriaCaption
- (NSView *)hitTest:(NSPoint)point { return nil; }
@end

static NSTimer *movieTimer;
static MemoriaCaption *caption;
static NSString *playing;
static NSTimeInterval opened;
static NSDictionary *timeline;
static int movieFD=-1;

static NSString *movieDirectory(NSString *path) {
    char resolved[PATH_MAX];
    if (!realpath(path.fileSystemRepresentation,resolved)) return nil;
    return [NSFileManager.defaultManager stringWithFileSystemRepresentation:resolved length:strlen(resolved)];
}

static NSString *trackForFD(int fd, NSString *directory) {
    char path[MAXPATHLEN];
    if (fcntl(fd,F_GETPATH,path)!=0) return nil;
    NSString *file=[NSString stringWithUTF8String:path];
    NSString *name=file.lastPathComponent;
    if (!name || !timeline[name] || ![file.stringByDeletingLastPathComponent isEqual:directory]) return nil;
    return name;
}

static void clearCaption(void) {
    [caption removeFromSuperview];
    caption=nil;
}

static void updateMovie(NSString *directory) {
    NSString *name=movieFD>=0 ? trackForFD(movieFD,directory) : nil;
    if (!name) {
        movieFD=-1;
        for (int fd=3;fd<128;fd++) {
            name=trackForFD(fd,directory);
            if (name) {movieFD=fd; break;}
        }
    }
    NSTimeInterval now=NSProcessInfo.processInfo.systemUptime;
    if (name!=playing && ![playing isEqual:name]) {
        clearCaption();
        playing=name;
        opened=now;
    }
    if (!name) return;
    NSTimeInterval elapsed=now-opened;
    NSMutableArray *lines=[NSMutableArray array];
    for (NSDictionary *cue in timeline[name]) {
        if (elapsed>=[cue[@"start"] doubleValue] && elapsed<[cue[@"end"] doubleValue])
            [lines addObject:cue[@"text"]];
    }
    if (!lines.count) { clearCaption(); return; }
    NSView *view=nil;
    for (NSWindow *window in NSApp.windows)
        if (window.isVisible && window.contentView.bounds.size.width>view.bounds.size.width)
            view=window.contentView;
    if (!view) {clearCaption(); return;}
    NSString *line=[lines componentsJoinedByString:@"\n"];
    NSRect bounds=view.bounds;
    CGFloat scale=MIN(bounds.size.width/1920.,bounds.size.height/1080.);
    if (scale<=0) return;
    if (!caption || caption.superview!=view) {
        clearCaption();
        caption=[[MemoriaCaption alloc] initWithFrame:NSZeroRect];
        caption.editable=NO;
        caption.selectable=NO;
        caption.bordered=NO;
        caption.drawsBackground=NO;
        caption.wantsLayer=YES;
        caption.lineBreakMode=NSLineBreakByWordWrapping;
        [view addSubview:caption positioned:NSWindowAbove relativeTo:nil];
    }
    CGFloat width=1560*scale;
    if ([line isEqual:caption.stringValue] && caption.frame.size.width==width) return;
    NSMutableParagraphStyle *style=[NSMutableParagraphStyle new];
    style.alignment=NSTextAlignmentCenter;
    style.baseWritingDirection=NSWritingDirectionRightToLeft;
    style.lineSpacing=5*scale;
    NSShadow *shadow=[NSShadow new];
    shadow.shadowColor=NSColor.blackColor;
    shadow.shadowBlurRadius=3*scale;
    shadow.shadowOffset=NSMakeSize(0,-scale);
    caption.attributedStringValue=[[NSAttributedString alloc] initWithString:line attributes:@{
        NSFontAttributeName:[NSFont fontWithName:@"Times New Roman" size:38*scale] ?: [NSFont systemFontOfSize:38*scale],
        NSForegroundColorAttributeName:NSColor.whiteColor, NSShadowAttributeName:shadow,
        NSParagraphStyleAttributeName:style
    }];
    CGFloat height=ceil([caption.cell cellSizeForBounds:NSMakeRect(0,0,width,1080*scale)].height)+8*scale;
    caption.frame=NSMakeRect(NSMidX(bounds)-width/2,NSMidY(bounds)-465*scale,width,height);
    caption.needsDisplay=YES;
}

int memoria_movies_off(lua_State *state) {
    [movieTimer invalidate];
    movieTimer=nil;
    playing=nil;
    movieFD=-1;
    clearCaption();
    return 0;
}

int memoria_movies_on(lua_State *state) {
    if (movieTimer) return 0;
    NSString *root=NSBundle.mainBundle.resourcePath;
    NSData *data=[NSData dataWithContentsOfFile:[root stringByAppendingPathComponent:@"memoria-he/hebrew-movies.json"]];
    if (!data) return 0;
    timeline=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    if (![timeline isKindOfClass:NSDictionary.class]) return 0;
    NSString *directory=movieDirectory([root stringByAppendingPathComponent:@"videos"]);
    if (!directory) return 0;
    movieTimer=[NSTimer scheduledTimerWithTimeInterval:0.05 repeats:YES block:^(NSTimer *timer){
        updateMovie(directory);
    }];
    return 0;
}
