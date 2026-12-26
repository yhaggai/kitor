// Keep Windows SDK macros out of the ScummVM graphics headers.
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <usp10.h>
#include <vector>

namespace Hollywood {
// The same shaped run supplies both wrapping metrics and the grayscale mask.
// The caller owns the mask. A null mask requests measurement only.
int windowsHebrewLine(const char *utf8, int size, unsigned char *mask, int width, int height, int alignment) {
    const int length = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, utf8, -1, nullptr, 0);
    if (length <= 1 || length > 65536)
        return 0;
    std::vector<WCHAR> text(length);
    if (!MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, utf8, -1, text.data(), length))
        return 0;
    HDC dc = CreateCompatibleDC(nullptr);
    if (!dc)
        return 0;
    HFONT font = CreateFontW(-size, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE, HEBREW_CHARSET,
        OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, ANTIALIASED_QUALITY, DEFAULT_PITCH, L"Arial");
    HGDIOBJ oldFont = font ? SelectObject(dc, font) : nullptr;
    SCRIPT_STRING_ANALYSIS run = nullptr;
    int advance = 0;
    if (oldFont && SUCCEEDED(ScriptStringAnalyse(dc, text.data(), length - 1, 2 * length + 16,
            -1, SSA_GLYPHS | SSA_FALLBACK | SSA_RTL, 0, nullptr, nullptr, nullptr, nullptr, nullptr, &run))) {
        const SIZE *extent = ScriptString_pSize(run);
        advance = extent ? extent->cx : 0;
        if (mask && advance && width > 0 && height > 0) {
            BITMAPINFO info = {};
            info.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
            info.bmiHeader.biWidth = width;
            info.bmiHeader.biHeight = -height;
            info.bmiHeader.biPlanes = 1;
            info.bmiHeader.biBitCount = 32;
            void *bits = nullptr;
            HBITMAP bitmap = CreateDIBSection(dc, &info, DIB_RGB_COLORS, &bits, nullptr, 0);
            HGDIOBJ oldBitmap = bitmap ? SelectObject(dc, bitmap) : nullptr;
            if (oldBitmap) {
                PatBlt(dc, 0, 0, width, height, BLACKNESS);
                SetTextColor(dc, RGB(255, 255, 255));
                SetBkMode(dc, TRANSPARENT);
                const int x = alignment == 1 ? (width - advance) / 2 : alignment == 2 ? width - advance : 0;
                if (SUCCEEDED(ScriptStringOut(run, x, (height - extent->cy) / 2, 0, nullptr, 0, 0, FALSE))) {
                    GdiFlush();
                    for (int i = 0; i < width * height; ++i)
                        mask[i] = static_cast<const unsigned char *>(bits)[i * 4];
                }
                SelectObject(dc, oldBitmap);
            }
            if (bitmap)
                DeleteObject(bitmap);
        }
        ScriptStringFree(&run);
    }
    if (oldFont)
        SelectObject(dc, oldFont);
    if (font)
        DeleteObject(font);
    DeleteDC(dc);
    return advance;
}
}
#endif
