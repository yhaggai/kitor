#import "font.m"

static NSDictionary *args;
static NSMutableArray *results;

const char *lua_tolstring(void *state, int index, size_t *length) {
    assert(index == 1);
    NSString *text = args[@"text"];
    *length = [text lengthOfBytesUsingEncoding:NSUTF8StringEncoding];
    return text.UTF8String;
}

double lua_tonumber(void *state, int index) {
    NSArray *names = @[@"text", @"width", @"color", @"plain", @"size"];
    return [args[names[index - 1]] doubleValue];
}

void lua_pushlstring(void *state, const char *bytes, size_t length) {
    NSData *data = [NSData dataWithBytes:bytes length:length];
    [results addObject:[data base64EncodedStringWithOptions:0]];
}

void lua_pushinteger(void *state, long long value) {
    [results addObject:@(value)];
}

int main(void) {
    @autoreleasepool {
        NSData *input = [NSFileHandle.fileHandleWithStandardInput readDataToEndOfFile];
        NSArray *samples = [NSJSONSerialization JSONObjectWithData:input options:0 error:nil];
        NSMutableArray *output = [NSMutableArray array];
        for (NSDictionary *sample in samples) {
            args = sample;
            results = [NSMutableArray array];
            assert(deponia_font(NULL) == 3 && results.count == 3);
            [output addObject:results];
        }
        NSData *json = [NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
        [NSFileHandle.fileHandleWithStandardOutput writeData:json];
    }
    return 0;
}
