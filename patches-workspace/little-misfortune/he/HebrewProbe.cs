using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using TMPro;
using UnityEngine;

public static class LittleMisfortuneHebrewMenu
{
    public static int Index = -1;
    public static int PlainIndex = -1;
    private static int activeLanguage = -1;
    private static readonly Dictionary<char, char> plainGlyphs = new Dictionary<char, char>();
    private static TMP_FontAsset font;

    public static bool IsHebrew(int language)
    {
        return Index >= 0 && (language == Index || language == PlainIndex);
    }

    private static string Plain(string text)
    {
        var chars = text.ToCharArray();
        for (int i = 0; i < chars.Length; i++)
        {
            char replacement;
            if (plainGlyphs.TryGetValue(chars[i], out replacement)) chars[i] = replacement;
        }
        return new string(chars);
    }
    private static string[] samples;
    private static readonly Dictionary<string, string> menuLabels =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    private static readonly Dictionary<TextMeshProUGUI, string> changedLabels =
        new Dictionary<TextMeshProUGUI, string>();
    private static readonly Dictionary<Sprite, Sprite> localizedSprites = new Dictionary<Sprite, Sprite>();
    private static readonly Dictionary<UnityEngine.UI.Image, Sprite> changedImages =
        new Dictionary<UnityEngine.UI.Image, Sprite>();
    private static readonly Dictionary<SpriteRenderer, Sprite> changedRenderers =
        new Dictionary<SpriteRenderer, Sprite>();
    private static HashSet<string> artworkNames;

    private static Sprite LocalizeSprite(Sprite original)
    {
        if (original == null) return null;
        if (artworkNames == null)
        {
            artworkNames = new HashSet<string>(StringComparer.Ordinal);
            var directory = Path.Combine(AssetDirectory, "art");
            if (Directory.Exists(directory))
                foreach (var file in Directory.GetFiles(directory, "*.png"))
                    artworkNames.Add(Path.GetFileNameWithoutExtension(file));
        }
        var artworkName = original.name + "@" + (int)original.rect.width + "x" + (int)original.rect.height;
        if (!artworkNames.Contains(artworkName)) artworkName = original.name;
        if (!artworkNames.Contains(artworkName)) return original;
        Sprite translated;
        if (localizedSprites.TryGetValue(original, out translated)) return translated;
        var path = Path.Combine(AssetDirectory, "art", artworkName + ".png");
        var texture = new Texture2D(2, 2, TextureFormat.RGBA32, false);
        if (!ImageConversion.LoadImage(texture, File.ReadAllBytes(path)) ||
            texture.width != (int)original.rect.width || texture.height != (int)original.rect.height)
        {
            UnityEngine.Object.Destroy(texture);
            Debug.LogWarning("Kitor artwork has incorrect dimensions: " + original.name);
            return original;
        }
        texture.wrapMode = TextureWrapMode.Clamp;
        var pivot = new Vector2(original.pivot.x / original.rect.width, original.pivot.y / original.rect.height);
        translated = Sprite.Create(texture, new Rect(0, 0, texture.width, texture.height),
            pivot, original.pixelsPerUnit, 0, SpriteMeshType.FullRect, original.border);
        translated.name = original.name + " (Hebrew)";
        localizedSprites.Add(original, translated);
        Debug.Log("Kitor Hebrew artwork: " + original.name);
        return translated;
    }

    // The game's ImageTranslator dictionary only contains the original languages.
    // Supply the Hebrew sprite whenever present, with the original English image as fallback.
    public static bool TranslateImage(UnityEngine.UI.Image target, Dictionary<string, Sprite> images, int language)
    {
        if (!IsHebrew(language)) return false;
        if (target == null) return true;
        foreach (var entry in images)
        {
            if (!string.Equals(entry.Key, "English", StringComparison.OrdinalIgnoreCase)) continue;
            target.sprite = LocalizeSprite(entry.Value);
            return true;
        }
        return true;
    }

    private static void RefreshArtwork()
    {
        foreach (var image in UnityEngine.Object.FindObjectsOfType<UnityEngine.UI.Image>())
        {
            var original = image.sprite;
            var replacement = LocalizeSprite(original);
            if (replacement == original) continue;
            changedImages[image] = original;
            image.sprite = replacement;
        }
        foreach (var renderer in UnityEngine.Object.FindObjectsOfType<SpriteRenderer>())
        {
            var original = renderer.sprite;
            var replacement = LocalizeSprite(original);
            if (replacement == original) continue;
            changedRenderers[renderer] = original;
            renderer.sprite = replacement;
        }
    }
    private static readonly Dictionary<int, string> lineMarkers = new Dictionary<int, string>();
    private static readonly Dictionary<string, string> lineSamples = new Dictionary<string, string>();
    private static readonly Dictionary<string, string> lineFallbacks = new Dictionary<string, string>();
    private static bool loadedText;
    private static string AssetDirectory {
        get { return Path.Combine(Path.GetDirectoryName(typeof(LittleMisfortuneHebrewMenu).Assembly.Location), "KitorHebrewProbe"); }
    }
    private static float nextMenuRefresh;
    private static bool autoSelected;
    private static bool attemptedFont;

    private const string MenuMarker = "\ueffe";
    private const string SpeechMarker = "\ueffd";
    private static string ReadField(string text)
    {
        return text.Replace("\\r", "\r").Replace("\\n", "\n").Replace("\\t", "\t");
    }

    // Tutorial panels are enabled by the game before the periodic menu update.
    // Translate their actual serialized TMP labels as soon as the English panel opens.
    public static void TranslateTutorial(GameObject panel, int language)
    {
        if (!IsHebrew(language) || panel == null) return;
        LoadText();
        foreach (var label in panel.GetComponentsInChildren<TextMeshProUGUI>(true))
            TranslateStaticLabel(label, language);
    }

    private static void TranslateStaticLabel(TextMeshProUGUI label, int language)
    {
        string original = label.text;
        if (string.IsNullOrEmpty(original)) return;
        string key = original.Trim();
        string translated;
        if (!menuLabels.TryGetValue(key, out translated) || !PrepareFont(label)) return;
        if (!changedLabels.ContainsKey(label))
            Debug.Log("Kitor Hebrew menu label: " + key.Replace("\n", " ") + " (" + label.name + ")");
        changedLabels[label] = original;
        label.text = language == PlainIndex ? Plain(translated) : translated;
    }

    public static void Register(List<string> names, List<bool> directions)
    {
        Index = names.Count;
        names.Add("Hebrew");
        directions.Add(false);
        PlainIndex = names.Count;
        names.Add("HebrewPlain");
        directions.Add(false);
        Debug.Log("Kitor Hebrew slots " + Index + " and " + PlainIndex);
    }

    public static string Translate(string english, int id, int language)
    {
        LoadText();
        string marker;
        if (lineMarkers.TryGetValue(id, out marker))
        {
            if (language == PlainIndex) marker = ((char)(marker[0] - 0xe00)).ToString();
            lineFallbacks[marker] = english;
            return new string(marker[0], lineSamples[marker].Length);
        }
        if (string.Equals(english, "Subtitles", StringComparison.OrdinalIgnoreCase)) return MenuMarker;
        if (string.Equals(english, "English", StringComparison.OrdinalIgnoreCase)) return language == PlainIndex ? "HebrewPlain" : "Hebrew";
        if (string.Equals(english, "Misfortune! Watch your language!", StringComparison.Ordinal))
            return SpeechMarker;
        return english;
    }

    public static int StartupLanguage()
    {
        return Array.IndexOf(Environment.GetCommandLineArgs(), "-kitorHebrewPlain") >= 0 ? PlainIndex : Index;
    }

    public static bool AutoSelect()
    {
        if (autoSelected || Index < 0 || (StartupLanguage() == Index && Array.IndexOf(Environment.GetCommandLineArgs(), "-kitorHebrew") < 0))
            return false;
        autoSelected = true;
        return true;
    }

    public static void RefreshMenu(int language)
    {
        if (language != activeLanguage)
        {
            foreach (var entry in changedImages)
                if (entry.Key != null && entry.Key.sprite == LocalizeSprite(entry.Value))
                    entry.Key.sprite = entry.Value;
            foreach (var entry in changedRenderers)
                if (entry.Key != null && entry.Key.sprite == LocalizeSprite(entry.Value))
                    entry.Key.sprite = entry.Value;
            changedImages.Clear();
            changedRenderers.Clear();
            foreach (var entry in changedLabels)
            {
                string translated;
                if (entry.Key != null && menuLabels.TryGetValue(entry.Value.Trim(), out translated) &&
                    entry.Key.text == (activeLanguage == PlainIndex ? Plain(translated) : translated))
                    entry.Key.text = entry.Value;
            }
            changedLabels.Clear();
            nextMenuRefresh = 0;
            activeLanguage = language;
        }
        if (!IsHebrew(language)) return;

        if (Time.unscaledTime < nextMenuRefresh) return;
        nextMenuRefresh = Time.unscaledTime + 0.25f;
        LoadText();
        RefreshArtwork();
        foreach (var label in UnityEngine.Object.FindObjectsOfType<TextMeshProUGUI>())
            TranslateStaticLabel(label, language);
    }

    public static void SetText(TMP_Text target, string text)
    {
        if (string.Equals(text, "Hebrew", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(text, "HebrewPlain", StringComparison.OrdinalIgnoreCase))
        {
            LoadText();
            if (PrepareFont(target)) text = menuLabels[text];
        }
        else if (!string.IsNullOrEmpty(text) && HasMarker(text))
        {
            bool ready = PrepareFont(target);
            var result = new System.Text.StringBuilder();
            for (int i = 0; i < text.Length;)
            {
                string key = text[i].ToString();
                string value;
                if (!lineSamples.TryGetValue(key, out value))
                {
                    result.Append(text[i++]);
                    continue;
                }
                int start = i++;
                while (i < text.Length && text[i] == text[start] && i - start < value.Length) i++;
                if (!ready) { result.Append(lineFallbacks[key]); continue; }
                int visible = i - start;
                if (visible == value.Length) { result.Append(value); continue; }
                // AC progressively returns a prefix. Reveal from the right of each row.
                foreach (string row in value.Split('\n'))
                {
                    if (visible <= 0) break;
                    result.Append(row.Substring(Math.Max(0, row.Length - visible)));
                    visible -= row.Length;
                    if (visible-- > 0) result.Append('\n');
                }
            }
            text = result.ToString();
        }
        else if (text == MenuMarker || text == SpeechMarker)
        {
            bool menu = text == MenuMarker;
            text = PrepareFont(target) ? samples[menu ? 0 : 1] :
                (menu ? "SUBTITLES" : "Misfortune! Watch your language!");
        }
        target.text = text;
    }

    private static bool HasMarker(string text)
    {
        foreach (char c in text) if ((c >= 0xf000 && c < 0xf000 + lineMarkers.Count) || (c >= 0xe200 && c < 0xe200 + lineMarkers.Count)) return true;
        return false;
    }

    private static bool PrepareFont(TMP_Text target)
    {
        var primary = target.font;
        if (primary == null) return false;
        if (!attemptedFont)
        {
            attemptedFont = true;
            try { LoadFont(primary); }
            catch (Exception exception) { Debug.LogException(exception); }
        }
        if (font == null) return false;
        if (primary.fallbackFontAssets == null)
            primary.fallbackFontAssets = new List<TMP_FontAsset>();
        if (!primary.fallbackFontAssets.Contains(font))
            primary.fallbackFontAssets.Add(font);
        return true;
    }

    private static void LoadText()
    {
        if (loadedText) return;
        loadedText = true;
        var directory = AssetDirectory;
        samples = File.ReadAllLines(Path.Combine(directory, "probe.txt"));
        menuLabels["Subtitles"] = samples[0];
        foreach (var line in File.ReadAllLines(Path.Combine(directory, "menu.tsv")))
        {
            var pair = line.Split('\t');
            menuLabels[ReadField(pair[0])] = ReadField(pair[1]);
        }
        foreach (var line in File.ReadAllLines(Path.Combine(directory, "plain.tsv")))
        {
            var pair = line.Split('\t');
            plainGlyphs.Add(pair[0][0], pair[1][0]);
        }
        menuLabels["HebrewPlain"] = Plain(menuLabels["Hebrew"]);
        var translations = Path.Combine(directory, "translations.tsv");
        if (!File.Exists(translations)) return;
        foreach (var line in File.ReadAllLines(translations))
        {
            var pair = line.Split('\t');
            if (lineMarkers.Count >= 0xdfd) throw new InvalidDataException("Marker capacity exceeded.");
            var marker = char.ConvertFromUtf32(0xf000 + lineMarkers.Count);
            lineMarkers.Add(int.Parse(pair[0], CultureInfo.InvariantCulture), marker);
            lineSamples.Add(marker, pair[1].Replace("\\r", "\r").Replace("\\n", "\n"));
            lineSamples.Add(((char)(marker[0] - 0xe00)).ToString(), Plain(lineSamples[marker]));
        }
    }

    private static void LoadFont(TMP_FontAsset original)
    {
        LoadText();
        var directory = AssetDirectory;
        var atlas = new Texture2D(2, 2, TextureFormat.RGBA32, false);
        if (!ImageConversion.LoadImage(atlas, File.ReadAllBytes(Path.Combine(directory, "atlas.png"))))
            throw new InvalidDataException("The Hebrew probe atlas is unreadable.");
        atlas.wrapMode = TextureWrapMode.Clamp;
        var material = new Material(original.material);
        material.SetTexture("_MainTex", atlas);
        material.SetFloat("_TextureWidth", atlas.width);
        material.SetFloat("_TextureHeight", atlas.height);
        material.SetFloat("_GradientScale", 5);
        var asset = ScriptableObject.CreateInstance<TMP_FontAsset>();
        asset.name = "Kitor Hebrew Probe";
        asset.atlas = atlas;
        asset.material = material;
        asset.AddFaceInfo(new FaceInfo {
            Name = asset.name, PointSize = 44, Scale = 1, Ascender = 37, Descender = -13,
            CapHeight = 31, LineHeight = 50, AtlasWidth = atlas.width, AtlasHeight = atlas.height, Padding = 4
        });
        var glyphs = new List<TMP_Glyph>();
        foreach (string line in File.ReadAllLines(Path.Combine(directory, "glyphs.tsv")))
        {
            string[] columns = line.Split('\t');
            var m = Array.ConvertAll(columns, v => float.Parse(v, CultureInfo.InvariantCulture));
            glyphs.Add(new TMP_Glyph {
                id = (int)m[0], x = m[1], y = m[2], width = m[3], height = m[4],
                xOffset = m[5], yOffset = m[6], xAdvance = m[7], scale = 1
            });
        }
        asset.AddGlyphInfo(glyphs.ToArray());
        asset.AddKerningInfo(new KerningTable());
        asset.ReadFontDefinition();
        font = asset;
    }
}
