#import <Foundation/Foundation.h>

// The packaged strings have already passed the editorial selective filter.
static NSString *displayText(NSString *text, BOOL plain) {
    if (!plain) return text;
    static NSCharacterSet *marks;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        NSMutableCharacterSet *set=[NSMutableCharacterSet characterSetWithRange:NSMakeRange(0x0591,0x05bd-0x0591+1)];
        [set addCharactersInString:@"\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\ufb1e"];
        marks=[set copy];
    });
    return [[text componentsSeparatedByCharactersInSet:marks] componentsJoinedByString:@""];
}
