// Hebrew text shaping for the Steam Windows edition on macOS and Windows.
#ifndef HOLLYWOOD_RUNAWAY_HEBREW_RENDER_H
#define HOLLYWOOD_RUNAWAY_HEBREW_RENDER_H
#ifdef MACOSX
#include <CoreText/CoreText.h>
#include <CoreGraphics/CoreGraphics.h>
#endif
#include "common/array.h"

#include "common/ustr.h"
#include "graphics/surface.h"
#include "graphics/font.h"

namespace Hollywood {
inline bool hasHebrew(const Common::U32String &text) {
    for (uint i = 0; i < text.size(); ++i)
        if (text[i] >= 0x0590 && text[i] <= 0x05ff)
            return true;
    return false;
}

#ifdef _WIN32
int windowsHebrewLine(const char *, int, unsigned char *, int, int, int);
inline int hebrewWidth(const Common::U32String &text) {
    return windowsHebrewLine(text.encode().c_str(), 20, nullptr, 0, 0, 0);
}
#else
inline CTLineRef hebrewLine(const Common::U32String &text, int size = 20) {
    const Common::String utf8 = text.encode();
    CFStringRef str = CFStringCreateWithBytes(kCFAllocatorDefault,
        reinterpret_cast<const UInt8 *>(utf8.c_str()), utf8.size(), kCFStringEncodingUTF8, false);
    CTFontRef font = CTFontCreateWithName(CFSTR("Arial-BoldMT"), size, nullptr);
    CTWritingDirection direction = kCTWritingDirectionRightToLeft;
    CTParagraphStyleSetting setting = { kCTParagraphStyleSpecifierBaseWritingDirection, sizeof(direction), &direction };
    CTParagraphStyleRef paragraph = CTParagraphStyleCreate(&setting, 1);
    const void *keys[] = {kCTFontAttributeName, kCTParagraphStyleAttributeName, kCTForegroundColorFromContextAttributeName};
    const void *values[] = {font, paragraph, kCFBooleanTrue};
    CFDictionaryRef attrs = CFDictionaryCreate(nullptr, keys, values, 3, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
    CFAttributedStringRef attributed = CFAttributedStringCreate(nullptr, str, attrs);
    CTLineRef line = CTLineCreateWithAttributedString(attributed);
    CFRelease(attributed);
    CFRelease(attrs);
    CFRelease(paragraph);
    CFRelease(font);
    CFRelease(str);
    return line;
}

inline int hebrewWidth(const Common::U32String &text) {
    CTLineRef line = hebrewLine(text);
    int width = (int)(CTLineGetTypographicBounds(line, nullptr, nullptr, nullptr) + 1);
    CFRelease(line);
    return width;
}

#endif
inline void wrapHebrew(const Common::U32String &text, int width, Common::Array<Common::U32String> &lines) {
    Common::U32String line, word;
    for (uint i = 0; i <= text.size(); ++i) {
        const uint32 chr = i < text.size() ? text[i] : ' ';
        if (chr != ' ' && chr != '\n') {
            word += chr;
            continue;
        }
        if (!word.empty()) {
            Common::U32String candidate = line;
            if (!line.empty())
                candidate += ' ';
            candidate += word;
            if (!line.empty() && hebrewWidth(candidate) > width) {
                lines.push_back(line);
                line = word;
            } else {
                line = candidate;
            }
            word.clear();
        }
        if (chr == '\n') {
            lines.push_back(line);
            line.clear();
        }
    }
    if (!line.empty())
        lines.push_back(line);
}

inline void drawHebrewLine(Graphics::Surface *dst, const Common::U32String &text,
        int x, int y, int width, uint16 color, Graphics::TextAlign align, int size = 20) {
    if (width <= 0 || dst->format.bytesPerPixel != 2 || text.empty())
        return;
    const int left = x;
#ifndef _WIN32
    CTLineRef line = hebrewLine(text, size);
    int advance = (int)(CTLineGetTypographicBounds(line, nullptr, nullptr, nullptr) + 1);
    if (align == Graphics::kTextAlignCenter)
        x += (width - advance) / 2;
    else if (align == Graphics::kTextAlignRight)
        x += width - advance;
#endif
    const int height = size * 7 / 5;
    Common::Array<byte> mask;
    mask.resize(width * height);
    memset(mask.data(), 0, mask.size());
#ifdef _WIN32
    const int alignment = align == Graphics::kTextAlignCenter ? 1 : align == Graphics::kTextAlignRight ? 2 : 0;
    windowsHebrewLine(text.encode().c_str(), size, mask.data(), width, height, alignment);
    {
#else
    CGColorSpaceRef space = CGColorSpaceCreateDeviceGray();
    CGContextRef context = CGBitmapContextCreate(mask.data(), width, height, 8, width, space, kCGImageAlphaNone);
    CGColorSpaceRelease(space);
    if (context) {
        CGContextSetGrayFillColor(context, 1, 1);
        CGContextSetTextMatrix(context, CGAffineTransformIdentity);
        CGContextSetTextPosition(context, x - left, height - size);
        CTLineDraw(line, context);
        CGContextRelease(context);
#endif
        for (int row = 0; row < height; ++row) {
            if (y + row < 0 || y + row >= dst->h)
                continue;
            for (int column = 0; column < width; ++column) {
                const int dx = left + column;
                if (dx < 0 || dx >= dst->w)
                    continue;
                const uint alpha = mask[row * width + column];
                if (!alpha)
                    continue;
                uint16 &pixel = *static_cast<uint16 *>(dst->getBasePtr(dx, y + row));
                const uint inv = 255 - alpha;
                const uint r = (((color >> 11) * alpha + (pixel >> 11) * inv) / 255);
                const uint g = ((((color >> 5) & 63) * alpha + ((pixel >> 5) & 63) * inv) / 255);
                const uint b = (((color & 31) * alpha + (pixel & 31) * inv) / 255);
                pixel = (r << 11) | (g << 5) | b;
            }
        }
    }
#ifndef _WIN32
    CFRelease(line);
#endif
}

// The retail lettering is a separate patch centered at (380,220) in the viewport.
inline bool drawHebrewChapter(Graphics::Surface *dst, const Common::U32String &title, int top) {
    if (!hasHebrew(title) || dst->format.bytesPerPixel != 2)
        return false;
    Common::Array<Common::U32String> lines;
    wrapHebrew(title, 320, lines);
    if (lines.empty() || lines.size() > 2)
        return false;
    const int size = 30, height = 42, width = 500;
    int y = top + 220 - int(lines.size()) * height / 2;
    for (const auto &line : lines) {
        drawHebrewLine(dst, line, 380 - width / 2, y, width,
                       dst->format.RGBToColor(248, 234, 199), Graphics::kTextAlignCenter, size);
        y += height;
    }
    return true;
}
}
#endif
