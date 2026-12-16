using System;
using System.IO;
using TMPro;
using UnityEngine;

public static class OpenRoadsHebrew
{
    private static TMP_FontAsset fallback;
    private static bool attempted;

    // TMP normally discards the rightmost glyphs of a partially revealed
    // line. Keep the complete geometry until the Hebrew subtitle mask runs.
    public static int GeometryLimit(TMP_Text label)
    {
        int limit = label.maxVisibleCharacters;
        string text = label.text;
        if (limit <= 0 || string.IsNullOrEmpty(text) || limit >= text.Length || !fallback)
            return limit;
        foreach (char c in text)
            if ((c >= 'א' && c <= 'ת') || (c >= '\uE100' && c < '\uF000'))
                return label.name == "DialogueText" ? int.MaxValue : limit;
        return limit;
    }

    private static void RevealSubtitle(TMP_TextInfo info)
    {
        var label = info.textComponent;
        if (!label || label.maxVisibleCharacters >= info.characterCount ||
            GeometryLimit(label) != int.MaxValue) return;
        int start = 0;
        while (start < info.characterCount)
        {
            int end = start;
            while (end < info.characterCount && info.characterInfo[end].character != '\n') ++end;
            int hidden = end - System.Math.Max(start, label.maxVisibleCharacters);
            for (int i = start; i < start + hidden; ++i)
            {
                var glyph = info.characterInfo[i];
                if (!glyph.isVisible) continue;
                var colors = info.meshInfo[glyph.materialReferenceIndex].colors32;
                for (int j = 0; j < 4; ++j)
                    colors[glyph.vertexIndex + j].a = 0;
            }
            start = end + 1;
        }
    }

    // The build emits visual-order glyphs per explicit paragraph. TMP then
    // lays out the last words first. Exchange baselines after its width
    // calculation, leaving glyph order, materials and explicit breaks intact.
    private static void ArrangeLines(TMP_TextInfo info)
    {
        RevealSubtitle(info);
        if (info.lineCount < 2 || info.pageCount > 1 || !fallback) return;
        int first = 0;
        bool hebrew = false;
        for (int last = 0; last < info.lineCount; ++last)
        {
            var line = info.lineInfo[last];
            if (line.characterCount == 0) { first = last + 1; hebrew = false; continue; }
            for (int i = line.firstCharacterIndex; i <= line.lastCharacterIndex && !hebrew; ++i)
                hebrew = info.characterInfo[i].fontAsset == fallback;
            char end = info.characterInfo[line.lastCharacterIndex].character;
            if (last + 1 < info.lineCount && end != '\n' && end != '\r' && end != '\u2028' && end != '\u2029')
                continue;
            if (hebrew)
            {
                for (int n = first; n <= last; ++n)
                {
                    var row = info.lineInfo[n];
                    float dy = info.lineInfo[first + last - n].baseline - row.baseline;
                    if (dy == 0) continue;
                    for (int i = row.firstCharacterIndex; i <= row.lastCharacterIndex; ++i)
                    {
                        var glyph = info.characterInfo[i];
                        if (!glyph.isVisible) continue;
                        var vertices = info.meshInfo[glyph.materialReferenceIndex].vertices;
                        for (int j = 0; j < 4; ++j)
                            vertices[glyph.vertexIndex + j].y += dy;
                    }
                }
            }
            first = last + 1;
            hebrew = false;
        }
    }

    public static void Register(TMP_Text label)
    {
        label.OnPreRenderText -= ArrangeLines;
        label.OnPreRenderText += ArrangeLines;
        if (attempted) return;
        attempted = true;
#if RENDER_TEST
        RenderingTests.Begin();
#endif
        try
        {
            var list = TMP_Settings.fallbackFontAssets;
            if (list == null) throw new InvalidOperationException("Missing TMP fallback list");
            var source = new Font(Path.Combine(Application.dataPath, "KitorHebrew.ttf"));
            fallback = TMP_FontAsset.CreateFontAsset(source);
            if (!fallback) throw new InvalidOperationException("Cannot create Hebrew atlas");
            fallback.name = "Kitor Hebrew";
            const string baseChars = "אבגדהוזחטיךכלםמןנסעףפץצקרשתְֱֲֳִֵֶַָֹֻּׁׂ־״׳";
            var coverage = File.ReadAllText(Path.Combine(Application.dataPath, "KitorClusters.txt"));
            if (!coverage.StartsWith(baseChars, StringComparison.Ordinal)) throw new InvalidOperationException("Missing base glyphs");
            if (!fallback.TryAddCharacters(coverage, out string missing, true))
                throw new InvalidOperationException("Missing glyphs " + missing);
            // Only serve the preloaded Hebrew characters, never unrelated fallback text.
            fallback.atlasPopulationMode = AtlasPopulationMode.Static;
            UnityEngine.Object.DontDestroyOnLoad(source);
            UnityEngine.Object.DontDestroyOnLoad(fallback);
            list.Insert(0, fallback);
            Debug.Log("[Open Roads Hebrew] Registered " + coverage.Length + " glyphs");
        }
        catch (Exception error)
        {
            Debug.LogError("[Open Roads Hebrew] " + error);
        }
    }
}
