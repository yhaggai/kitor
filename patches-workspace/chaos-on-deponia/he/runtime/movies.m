// Gameplay callbacks pause during video. Track only known captioned movies
// opened by this process in the bundle's own videos directory.
#import <fcntl.h>
#import <sys/param.h>
static NSTimer *timer;
static NSString *playing;
static NSInteger cue = -1;
static ChaosSpeech *caption;
static int movieFD = -1;
static NSTimeInterval started;

static NSString *movieAt(int fd, NSString *directory) {
    char path[MAXPATHLEN];
    if (fcntl(fd,F_GETPATH,path)) return nil;
    NSString *file = [NSString stringWithUTF8String:path];
    if (![file.stringByDeletingLastPathComponent isEqual:directory]) return nil;
    return lines[@"movies"][file.lastPathComponent] ? file.lastPathComponent : nil;
}

static void clearMovie(void) {
    [caption removeFromSuperview];
    caption = nil;
    cue = -1;
}
static void updateMovie(NSString *directory) {
    NSString *name = movieFD >= 0 ? movieAt(movieFD,directory) : nil;
    if (!name) {
        movieFD = -1;
        for (int fd=3; fd<128; ++fd) {
            name = movieAt(fd,directory);
            if (name) { movieFD=fd; break; }
        }
    }
    NSTimeInterval now = NSProcessInfo.processInfo.systemUptime;
    if (name!=playing && ![name isEqual:playing]) {
        clearMovie();
        playing=name;
        started=now;
    }
    if (!name) return;
    NSTimeInterval t = now-started;
    NSArray *track=lines[@"movies"][name];
    NSMutableArray *text=[NSMutableArray array];
    NSInteger index=-1;
    for (NSUInteger i=0;i<track.count;i++) {
        NSArray *row=track[i];
        if (t >= [row[0] doubleValue] && t < [row[1] doubleValue]) {
            [text addObject:row[partial ? 2 : 3]];
            index=i;
        }
    }
    if (!text.count) { if (caption) clearMovie(); return; }
    if (caption && index==cue) return;
    if (!caption) {
        NSView *canvas=gameCanvas();
        if (!canvas) return;
        caption=newLabel(canvas);
    }
    cue=index;
    NSString *s=[text componentsJoinedByString:@"\n"];
    layout(caption,@[s,@1520,@38,@"#ffffff",@360,@"",@"",s]);
    caption.origin=NSMakePoint(960-caption.measured.width/2,1000-caption.measured.height);
    caption.needsDisplay=YES;
}

int chaos_movies_off(void *L) {
    [timer invalidate];
    timer=nil;
    clearMovie();
    playing=nil;
    movieFD=-1;
    return 0;
}
int chaos_movies_on(void *L) {
    if (timer || !NSThread.isMainThread) return 0;
    loadLines();
    NSString *dir=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"videos"].stringByResolvingSymlinksInPath;
    timer=[NSTimer scheduledTimerWithTimeInterval:0.05 repeats:YES block:^(NSTimer *unused) {
        updateMovie(dir);
    }];
    return 0;
}
