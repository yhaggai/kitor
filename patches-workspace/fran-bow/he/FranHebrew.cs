using System;
using System.IO;
using System.Collections.Generic;
using System.Runtime.CompilerServices;
using AC;
using UnityEngine;
using TMPro;

public static partial class FranHebrew
{
    static partial void AfterRegistration();
    const int English = 6;
    const int Hebrew = 7;

    public static void Register()
    {
        var refs = AdvGame.GetReferences();
        if (!refs || !refs.speechManager) return;
        var manager = refs.speechManager;
        if (manager.languages.Contains("Hebrew")) return;
        Debug.Log("FranHE languages " + string.Join(",", manager.languages.ToArray()));
        if (manager.languages.Count != Hebrew || manager.languageIsRightToLeft.Count != Hebrew)
            throw new InvalidDataException("Unexpected language table");
        var rows = new Dictionary<int,string>();
        foreach (var line in File.ReadAllLines(Path.Combine(Application.dataPath, "Hebrew.txt")))
        {
            if (line == "id|Hebrew") continue;
            int separator = line.IndexOf('|');
            rows.Add(int.Parse(line.Substring(0,separator)), line.Substring(separator+1).Replace("[break]", "\n"));
        }
        foreach (var line in manager.lines)
            if (!rows.ContainsKey(line.lineID) || line.translationText.Count != English)
                throw new InvalidDataException("Unexpected line " + line.lineID);
        foreach (var line in manager.lines)
            line.translationText.Add(rows[line.lineID]);
        manager.languageIsRightToLeft.Add(true);
        manager.languageAudioAssetBundles.Add("");
        manager.languageLipsyncAssetBundles.Add("");
        manager.languages.Add("Hebrew");
        SceneText.Clear();
        foreach(var record in File.ReadAllLines(Path.Combine(Application.dataPath,"FranScenes.txt")))
        {
            int split = record.IndexOf('|');
            SceneText.Add(record.Substring(0,split),record.Substring(split+1).Replace("[break]","\n"));
        }
        AfterRegistration();
        Debug.Log("FranHE registered " + manager.lines.Count);
    }

    static readonly Dictionary<string,string> SceneText = new Dictionary<string,string>();
    public static void TranslateScene(TranslationChoice choice)
    {
        if (Options.GetLanguage()!=Hebrew || !choice.English) return;
        string prefix = choice.gameObject.scene.name + "/";
        foreach(var label in choice.English.GetComponentsInChildren<TMP_Text>(true))
        {
            string value;
            if(SceneText.TryGetValue(prefix+label.name,out value)) SetLabel(label,value);
        }
    }

    static TMP_FontAsset font;

    static bool IsHebrew(string text)
    {
        bool rtl = false;
        if (text != null)
            foreach (char c in text)
                if ((c >= 0x05d0 && c <= 0x05ea) || (c >= 0xe000 && c <= 0xf8ff))
                {
                    rtl = true;
                    break;
                }
        return rtl;
    }

    public static bool NeedsWordProbe(char c, string text)
    {
        return char.IsWhiteSpace(c) && !IsHebrew(text);
    }

    // TMP advances RTL glyphs in input order. Keep numbers and codes visually LTR
    // without changing the logical string used by the typewriter.
    sealed class HebrewNumbers : ITextPreprocessor
    {
        public static readonly HebrewNumbers Instance = new HebrewNumbers();

        static bool AlphaNumeric(char c)
        {
            return c >= '0' && c <= '9' || c >= 'A' && c <= 'Z' || c >= 'a' && c <= 'z';
        }

        public string PreprocessText(string text)
        {
            if (!IsHebrew(text)) return text;
            char[] result = null;
            for (int i = 0; i < text.Length; i++)
            {
                if (text[i] == '<')
                {
                    int end = text.IndexOf('>', i);
                    if (end >= 0) { i = end; continue; }
                }
                if (!AlphaNumeric(text[i])) continue;
                int start = i;
                while (i + 1 < text.Length)
                {
                    if (AlphaNumeric(text[i + 1])) i++;
                    else if (i + 2 < text.Length && ":,./-".IndexOf(text[i + 1]) >= 0 &&
                             AlphaNumeric(text[i + 2])) i += 2;
                    else break;
                }
                if (i == start) continue;
                if (result == null) result = text.ToCharArray();
                Array.Reverse(result, start, i - start + 1);
            }
            return result == null ? text : new string(result);
        }
    }

    sealed class ThoughtAlignment
    {
        public readonly TextAlignmentOptions Original;
        public ThoughtAlignment(TMP_Text label) { Original = label.alignment; }
    }

    static readonly ConditionalWeakTable<TMP_Text, ThoughtAlignment> thoughtAlignments =
        new ConditionalWeakTable<TMP_Text, ThoughtAlignment>();

    public static void SetLabel(TMP_Text label, string text)
    {
        bool rtl = IsHebrew(text);
        if (rtl)
        {
            PrepareFont(label);
            if (label.textPreprocessor == null) label.textPreprocessor = HebrewNumbers.Instance;
            if (label.name == "Text_Thoughts")
            {
                thoughtAlignments.GetValue(label, item => new ThoughtAlignment(item));
                label.alignment = TextAlignmentOptions.Right;
            }
        }
        else
        {
            ThoughtAlignment saved;
            if (thoughtAlignments.TryGetValue(label, out saved))
            {
                label.alignment = saved.Original;
                thoughtAlignments.Remove(label);
            }
        }
        if (rtl || (font && label.font && label.font.fallbackFontAssetTable != null &&
                    label.font.fallbackFontAssetTable.Contains(font)))
            label.isRightToLeftText = rtl;
        label.text = text;
    }

    static void PrepareFont(TMP_Text label)
    {
        if (!font)
        {
            var path = Path.Combine(Application.dataPath, "FranHebrew.otf");
            font = TMP_FontAsset.CreateFontAsset(new Font(path));
            font.name = "Fran Hebrew David Libre";
        }
        if (label.font.fallbackFontAssetTable == null) label.font.fallbackFontAssetTable = new List<TMP_FontAsset>();
        if (!label.font.fallbackFontAssetTable.Contains(font))
            label.font.fallbackFontAssetTable.Add(font);

    }

    public static void AddChoice(OptionsMenu menu)
    {
        var picker = menu.languageDropdown;
        if (picker.options.Count == English) picker.AddOption("עברית");
        Debug.Log("FranHE choices " + picker.options.Count);
    }

    public static int ToChoice(int language)
    {
        return language == Hebrew ? English : language == English ? 0 : language;
    }

    public static int FromChoice(int choice)
    {
        return choice == English ? Hebrew : choice;
    }
}
