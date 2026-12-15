using System;
using System.IO;
using TMPro;
using UnityEngine;

public static class OpenRoadsHebrew
{
    private static TMP_FontAsset fallback;
    private static bool attempted;

    public static void Register()
    {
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
