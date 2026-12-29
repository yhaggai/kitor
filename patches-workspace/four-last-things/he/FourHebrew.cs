using System;
using System.Collections.Generic;
using System.IO;
using AC;
using System.Text.RegularExpressions;
using System.Runtime.CompilerServices;
using TMPro;
using UnityEngine;

public static partial class FourHebrew
{
    static partial void AfterRegistration();
    static TMP_FontAsset face;
    sealed class Original {
        public TMP_FontAsset Font;
        public Material Material;
        public bool Rtl;
        public float Spacing;
        public Vector4 Margin;
        public HorizontalAlignmentOptions Align;
    }
    static readonly ConditionalWeakTable<TMP_Text,Original> originals = new ConditionalWeakTable<TMP_Text,Original>();
    static readonly Regex Runs = new Regex(@"<[^>]+>|[A-Za-z0-9]+(?:[.:][0-9]+)*%?|[()]",RegexOptions.CultureInvariant);

    static string PrepareRun(Match m) {
        if (m.Value[0] == '<') return m.Value;
        if (m.Value == "(") return ")";
        if (m.Value == ")") return "(";
        var run=m.Value.ToCharArray();
        Array.Reverse(run);
        return new string(run);
    }

    public static void Register()
    {
        var refs = AdvGame.GetReferences();
        if (!refs || !refs.speechManager) return;
        var manager = refs.speechManager;
        if (manager.name != "Four Last Things 0.0.u_SpeechManager") return;
        var rows = new Dictionary<int,string>();
        var grid = CSVReader.SplitCsvGrid(File.ReadAllText(Path.Combine(Application.dataPath, "FourHebrew.csv")));
        for (int j = 1; j < grid.GetLength(1); j++)
        {
            if (string.IsNullOrEmpty(grid[0,j])) continue;
            rows.Add(int.Parse(grid[0,j]), grid[1,j].Replace("[break]", "\n"));
        }
        if (rows.Count != 2098 || manager.lines.Count != rows.Count)
            throw new InvalidDataException("Unexpected Four Last Things speech table");
        foreach (var row in manager.lines)
            if (!rows.ContainsKey(row.lineID) || row.translationText.Count != 7)
                throw new InvalidDataException("Unexpected speech row " + row.lineID);
        foreach (var row in manager.lines)
            row.translationText[0] = rows[row.lineID];
        FourArtwork.Enable();
        AfterRegistration();
        Debug.Log("FourHE registered " + rows.Count + " English slot 1");
    }

    static bool Hebrew(string s)
    {
        if (s != null)
            foreach (char c in s)
                if ((c >= 0x05d0 && c <= 0x05ea) || (c >= 0xe100 && c < 0xe400)) return true;
        return false;
    }

    public static void SetText(TMP_Text label, string text)
    {
        bool rtl = Hebrew(text);
        if (rtl)
        {
            if (!face)
            {
                face = TMP_FontAsset.CreateFontAsset(new Font(Path.Combine(Application.dataPath, "KitorFour.ttf")));
                face.name = "Kitor Four";
                Debug.Log("FourHE loaded font");
            }

            if (!originals.TryGetValue(label, out var previous))
                originals.Add(label,new Original{Font=label.font, Material=label.fontSharedMaterial, Rtl=label.isRightToLeftText, Spacing=label.lineSpacing, Align=label.horizontalAlignment, Margin=label.margin});
            if (label.font != face) label.font=face;
            label.fontSharedMaterial=face.material;
            label.lineSpacing=2;
            label.isRightToLeftText=true;
            // AD contains illustrated Latin capitals only. Keep the size tag on the Hebrew initial.
            if(text.StartsWith("<size=200%><font=\"AD\">"))
            {
                int at=text.IndexOf("</font>")-1;
                if (at>0 && text[at]>=0xe100 && text[at]<0xe400)
                    text=text.Substring(0,at)+(char)(text[at]+0x400)+text.Substring(at+1);
                text=text.Replace("<font=\"AD\">","").Replace("</font>","").Replace("<size=200%>","<size=120%>");
            }
            if (text.StartsWith("<size=120%>")) label.horizontalAlignment=HorizontalAlignmentOptions.Right;
            var original=originals.GetOrCreateValue(label);
            if(original.Font && original.Font.name=="PRbold Distressed SDF" && !text.StartsWith("<size="))
                label.margin=original.Margin+new Vector4(14,0,8,0);
            text=Runs.Replace(text,PrepareRun);
            if (Regex.IsMatch(text,@"[A-Za-z] [A-Za-z]") && label.isActiveAndEnabled)
            {
                label.text=text;
                label.ForceMeshUpdate();
                var info=label.textInfo;
                var chars=text.ToCharArray();
                for(int line=0;line<info.lineCount;line++) {
                    var l=info.lineInfo[line];
                    if(l.characterCount==0) continue;
                    int start=info.characterInfo[l.firstCharacterIndex].index;
                    int end=info.characterInfo[l.lastCharacterIndex].index+1;
                    if(end>text.Length || end<=start) continue;
                    string part=text.Substring(start,end-start);
                    foreach(Match run in Regex.Matches(part,@"<[^>]+>|[A-Za-z]+(?: [A-Za-z]+)+")) {
                        if (run.Value.StartsWith("<")) continue;
                        var words=run.Value.Split(' ');
                        Array.Reverse(words);
                        string.Join(" ",words).CopyTo(0,chars,start+run.Index,run.Length);
                    }
                }
                text=new string(chars);
            }
        }
        else if (originals.TryGetValue(label,out var old))
        {
            if (label.font==face) {
                label.font=old.Font;
                label.fontSharedMaterial=old.Material;
                label.lineSpacing=old.Spacing;
                label.margin=old.Margin;

            }
            label.horizontalAlignment=old.Align;
            label.isRightToLeftText=old.Rtl;
            originals.Remove(label);
        }
        if (!rtl && text!=null && text.StartsWith("<size=200%><font=\"AD\">"))
            label.horizontalAlignment=HorizontalAlignmentOptions.Left;
        label.text=text;
    }
}
