// Keep the original executable name so Unity resolves The_Haunted_Island_Data.
// The timer runs on Unity's Win32 message thread, never on an audio worker.
#include <windows.h>
#include <mmsystem.h>
#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

struct Cue {
    int index;
    const wchar_t *speaker, *line;
    int part;
    unsigned offset, length;
};

static const Cue cues[] = {
#include "stage/windows/cues.inc"
};

static std::wstring normalize(const wchar_t *text, size_t length) {
    std::wstring result;
    bool tag = false;
    for (size_t i = 0; i < length; ++i) {
        wchar_t c = text[i];
        if (c == L'<') tag = true;
        if (c == L'>') tag = false;
        if (tag) continue;
        if (c >= L'A' && c <= L'Z') c += L'a' - L'A';
        if ((c >= L'a' && c <= L'z') || (c >= L'0' && c <= L'9') ||
            (c >= 0x05d0 && c <= 0x05ea) || (c >= 0xe000 && c <= 0xf8ff))
            result += c;
    }
    return result;
}

static const Cue *match(const std::vector<std::wstring>& texts, const Cue *previous, int prior) {
    const Cue *best = nullptr;
    int distance = INT_MAX;
    for (const auto &cue : cues) {
        bool speaker = false, line = false;
        for (const auto &text : texts) {
            if (text == cue.speaker) speaker = true;
            else if (text == cue.line) line = true;
        }
        if (!speaker || !line) continue;
        if (&cue == previous) return previous;
        int score = abs(cue.index - prior - 1);
        if (score < distance) {
            distance = score;
            best = &cue;
        }
    }
    return best;
}

static void play(const Cue *cue) {
    static std::vector<char> sound;
    PlaySoundW(nullptr, nullptr, 0);
    if (!cue || !cue->length) return;
    const wchar_t *path = cue->part ? L"FrogHebrew\\voices1.bin" : L"FrogHebrew\\voices0.bin";
    FILE *file = _wfopen(path, L"rb");
    if (!file) return;
    sound.resize(cue->length);
    bool ok = fseek(file, cue->offset, SEEK_SET) == 0 &&
              fread(sound.data(), 1, sound.size(), file) == sound.size();
    fclose(file);
    if (ok) PlaySoundW(reinterpret_cast<LPCWSTR>(sound.data()), nullptr,
                       SND_MEMORY | SND_ASYNC | SND_NODEFAULT);
}

using Ptr = void*;
struct Text {
    Ptr type, monitor;
    int32_t length;
    wchar_t value[1];
};
struct Array {
    Ptr type, monitor, bounds;
    size_t length;
    Ptr objects[1];
};

static void CALLBACK tick(HWND, UINT, UINT_PTR, DWORD) {
    HMODULE module = GetModuleHandleW(L"GameAssembly.dll");
    if (!module) return;
#define API(name, result, ...) \
    static auto name = reinterpret_cast<result (*)(__VA_ARGS__)>(GetProcAddress(module, "il2cpp_" #name)); \
    if (!name) return
    API(domain_get, Ptr);
    API(thread_current, Ptr);
    API(domain_get_assemblies, Ptr*, Ptr, size_t*);
    API(assembly_get_image, Ptr, Ptr);
    API(class_from_name, Ptr, Ptr, const char*, const char*);
    API(class_get_method_from_name, Ptr, Ptr, const char*, int);
    API(class_get_type, Ptr, Ptr);
    API(type_get_object, Ptr, Ptr);
    API(runtime_invoke, Ptr, Ptr, Ptr, Ptr*, Ptr*);
#undef API
    Ptr domain = domain_get();
    if (!domain || !thread_current()) return;
    static Ptr find, get, type;
    if (!type) {
        size_t count = 0;
        Ptr *assemblies = domain_get_assemblies(domain, &count);
        Ptr tmp = nullptr, object = nullptr;
        for (size_t i = 0; i < count; ++i) {
            Ptr image = assembly_get_image(assemblies[i]);
            if (!tmp) tmp = class_from_name(image, "TMPro", "TMP_Text");
            if (!object) object = class_from_name(image, "UnityEngine", "Object");
        }
        if (!tmp || !object) return;
        find = class_get_method_from_name(object, "FindObjectsOfType", 1);
        get = class_get_method_from_name(tmp, "get_text", 0);
        if (!find || !get) return;
        type = type_get_object(class_get_type(tmp));
        if (!type) return;
    }
    Ptr error = nullptr, args[] = {type};
    auto array = static_cast<Array*>(runtime_invoke(find, nullptr, args, &error));
    if (!array || error || array->length > 10000) return;
    std::vector<std::wstring> texts;
    for (size_t i = 0; i < array->length; ++i) {
        if (!array->objects[i]) continue;
        error = nullptr;
        auto text = static_cast<Text*>(runtime_invoke(get, array->objects[i], nullptr, &error));
        if (!error && text && text->length > 0 && text->length < 32768)
            texts.push_back(normalize(text->value, text->length));
    }
    static std::vector<std::wstring> last;
    static const Cue *previous = nullptr;
    static int prior = -1;
    if (texts == last) return;
    last = texts;
    const Cue *now = match(texts, previous, prior);
    if (now == previous) return;
    if (now) prior = now->index;
    previous = now;
    play(now);
}

int WINAPI WinMain(HINSTANCE instance, HINSTANCE, LPSTR, int show) {
    HMODULE player = LoadLibraryExW(L"UnityPlayer.dll", nullptr,
                                    LOAD_LIBRARY_SEARCH_APPLICATION_DIR | LOAD_LIBRARY_SEARCH_SYSTEM32);
    if (!player) return 1;
    using UnityMain = int (WINAPI *)(HINSTANCE, HINSTANCE, LPWSTR, int);
    auto run = reinterpret_cast<UnityMain>(GetProcAddress(player, "UnityMain"));
    if (!run) return 1;
    UINT_PTR timer = SetTimer(nullptr, 0, 65, tick);
    int result = run(instance, nullptr, GetCommandLineW(), show);
    if (timer) KillTimer(nullptr, timer);
    play(nullptr);
    return result;
}
