using System;
using System.IO;
using TMPro;
using UnityEngine;

public static class OpenRoadsHebrew
{
    private static TMP_FontAsset fallback;
    private static bool attempted;

    // The build emits visual-order glyphs per explicit paragraph. TMP then
    // lays out the last words first. Exchange baselines after its width
    // calculation, leaving glyph order, materials and explicit breaks intact.
    private static void ArrangeLines(TMP_TextInfo info)
    {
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
