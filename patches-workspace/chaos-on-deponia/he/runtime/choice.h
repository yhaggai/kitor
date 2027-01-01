#pragma once
#import <Cocoa/Cocoa.h>

// Invert the letterboxed 1920x1080 transform using view points, including
// on Retina displays. A boundary belongs only to the row below it.
static inline NSPoint gamePoint(NSRect bounds, BOOL flipped, NSPoint pointer) {
    CGFloat scale = MIN(NSWidth(bounds)/1920., NSHeight(bounds)/1080.);
    if (scale <= 0) return NSMakePoint(-1,-1);
    return NSMakePoint(960 + (pointer.x-NSMidX(bounds))/scale,
                       540 + (flipped ? 1 : -1)*(pointer.y-NSMidY(bounds))/scale);
}
static inline BOOL choiceContains(NSRect bounds, BOOL flipped, NSPoint pointer,
                                  CGFloat left, CGFloat top) {
    NSPoint p = gamePoint(bounds, flipped, pointer);
    p.x = round(p.x*1e9)/1e9;
    p.y = round(p.y*1e9)/1e9;
    return p.x >= left && p.x < left+927 && p.y >= top && p.y < top+45;
}
