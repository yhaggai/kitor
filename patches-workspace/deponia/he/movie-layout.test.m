#import "movie-layer.m"

@interface FlippedView : NSView
@end
@implementation FlippedView
- (BOOL)isFlipped { return YES; }
@end

static void checkTracks(NSDictionary *movies) {
    assert(validTracks(movies));
    NSMutableDictionary *candidate = [movies mutableCopy];
    NSString *name = movies.allKeys.firstObject;
    [candidate removeObjectForKey:name];
    assert(!validTracks(candidate));

    NSMutableArray *cues = [movies[name] mutableCopy];
    candidate[name] = cues;
    NSDictionary *first = cues.firstObject;
    cues[0] = @{@"start": first[@"start"], @"end": first[@"end"], @"sprite": @"old.png"};
    assert(!validTracks(candidate));
    cues[0] = @{@"start": first[@"start"], @"end": first[@"start"], @"text": first[@"text"]};
    assert(!validTracks(candidate));
}

static void checkLifecycle(void) {
    NSView *view = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 1920, 1080)];
    tracks = @{
        @"first": @[
            @{@"start": @125, @"end": @250, @"text": @"א"},
            @{@"start": @500, @"end": @750, @"text": @"ב"}
        ],
        @"second": @[@{@"start": @0, @"end": @500, @"text": @"ג"}]
    };
    displayAt(view, @"first", 10);
    displayAt(view, @"first", 10.124);
    assert(!label);
    displayAt(view, @"first", 10.125);
    assert([label.line.string isEqualToString:@"א"]);
    displayAt(view, @"first", 10.249);
    assert(label);
    displayAt(view, @"first", 10.25);
    assert(!label && !view.subviews.count);
    displayAt(view, @"first", 10.5);
    assert([label.line.string isEqualToString:@"ב"]);
    displayAt(view, nil, 10.625);
    assert(!label && !view.subviews.count);
    displayAt(view, @"first", 20);
    displayAt(view, @"first", 20.125);
    assert([label.line.string isEqualToString:@"א"]);
    displayAt(view, @"second", 20.25);
    assert([label.line.string isEqualToString:@"ג"]);
    displayAt(view, @"first", 20.375);
    assert(!label && !view.subviews.count);
    displayAt(view, @"first", 20.5);
    assert(label);
    deponia_captions_off(NULL);
    assert(!label && !movie && !view.subviews.count);
}

int main(void) {
    @autoreleasepool {
        NSString *pointed = @"״רוּפוּס־גּוֹל!״ כֵּן׃ 42?";
        assert([displayText(pointed, NO) isEqualToString:pointed]);
        assert([displayText(pointed, YES) isEqualToString:@"״רופוס־גול!״ כן׃ 42?"]);
        checkLifecycle();
        NSData *data = [NSFileHandle.fileHandleWithStandardInput readDataToEndOfFile];
        NSDictionary *movies = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
        checkTracks(movies);
        for (Class type in @[NSView.class, FlippedView.class]) {
            NSView *view = [[type alloc] initWithFrame:NSZeroRect];
            for (NSArray *cues in movies.allValues) {
                for (NSDictionary *cue in cues) {
                    @autoreleasepool {
                        for (NSValue *size in @[[NSValue valueWithSize:NSMakeSize(1920,1080)],
                                                [NSValue valueWithSize:NSMakeSize(1280,800)],
                                                [NSValue valueWithSize:NSMakeSize(1600,720)]]) {
                            view.frameSize = size.sizeValue;
                            displayCaption(view, cue[@"text"]);
                            assert(label.superview == view);
                            assert([label.line.string isEqualToString:cue[@"text"]]);
                            NSRect bounds = view.bounds, frame = label.frame;
                            CGFloat scale = MIN(NSWidth(bounds)/1920, NSHeight(bounds)/1080);
                            CGFloat bottom = view.isFlipped ? NSMaxY(frame) : NSMinY(frame);
                            assert(fabs(bottom - NSMidY(bounds) - (view.isFlipped ? 468 : -468)*scale) < 0.01);
                            assert(fabs(NSMidX(frame) - NSMidX(bounds)) < 0.01);
                            assert(NSContainsRect(bounds, frame));
                            assert(NSHeight(frame) < 270*scale);
                            assert(NSContainsRect(label.bounds, label.textRect));
                            assert(fabs(NSWidth(label.textRect) - 1040*1.38*scale) < 0.01);
                            NSFont *font = [label.line attribute:NSFontAttributeName atIndex:0 effectiveRange:nil];
                            assert(fabs(font.pointSize - 32*1.38*scale) < 0.01);
                            NSRect measured = [label.line boundingRectWithSize:NSMakeSize(NSWidth(label.textRect), CGFLOAT_MAX)
                                                                      options:options];
                            assert(NSHeight(measured) <= NSHeight(label.textRect));
                            assert([label hitTest:NSMakePoint(NSMidX(frame), NSMidY(frame))] == nil);
                        }
                    }
                }
            }
            clearCaption();
            assert(!view.subviews.count);
        }
    }
    return 0;
}
