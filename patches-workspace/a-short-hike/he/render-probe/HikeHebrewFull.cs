using System;
using System.Collections;
using System.Text;
using System.Text.RegularExpressions;
using UnityEngine;
using UnityEngine.UI;
using TMPro;
using UnityEngine.TextCore.LowLevel;

// Staged runtime integration. Uses authored text; never generates niqqud.
public class HikeRenderProbe : MonoBehaviour {
    static bool booted;
    static TMP_FontAsset font;
    static Font unityFont;
    public static void Boot() {
        if(booted) return;
        booted=true;
        var go=new GameObject("Hebrew full catalog runtime");
        UnityEngine.Object.DontDestroyOnLoad(go);
        go.AddComponent<HikeRenderProbe>();
    }
    static void EnsureFont() {
        if(font!=null) return;
        unityFont=Resources.Load<Font>("Fonts/Pixellari");
        // Binary bitmap coverage plus nearest-neighbour sampling keeps pixel
        // glyphs sharp. TMP's default SDFAA atlas softened every enlarged edge.
        font=TMP_FontAsset.CreateFontAsset(unityFont,64,2,GlyphRenderMode.RASTER,2048,2048);
        foreach(var texture in font.atlasTextures) if(texture!=null) texture.filterMode=FilterMode.Point;
        font.name="Hike Hebrew full catalog";
        UnityEngine.Object.DontDestroyOnLoad(font);
    }
    IEnumerator Start() {
        yield return new WaitForSecondsRealtime(0.75f);
        EnsureFont();
        var path=System.IO.Path.Combine(Application.dataPath,"LANG_Hebrew.yarn_lines.csv");
        I18n.SetLanguage(new I18n.Language("Hebrew",path));
        Debug.Log("HIKE_HEBREW_FULL_CATALOG_LOADED: "+path);
    }
    static bool HasHebrew(string text) {
        if(text==null) return false;
        foreach(char c in text) if((c>='\u05d0'&&c<='\u05ea')||(c>='\ue000'&&c<='\uf8ff')) return true;
        return false;
    }
    public static void PrepareTMP(TMP_Text tmp, string text) {
        if(tmp==null||!HasHebrew(text)) return;
        EnsureFont();
        tmp.font=font;
        tmp.isRightToLeftText=true;
        foreach(var texture in font.atlasTextures) if(texture!=null) texture.filterMode=FilterMode.Point;
    }
    public static string PrepareDialogue(TextBoxContent box,string text) {
        PrepareTMP(box.textMesh,text);
        if(!HasHebrew(text)) return text;
        string prepared=PrepareLatinRuns(HikeProbeText.Encode(text));
        renderedTMP[box.textMesh.GetInstanceID()]=prepared;
        return prepared;
    }
    public static void ApplyMenu(TextTranslator translator) {
        var tmp=translator.GetComponent<TMP_Text>();
        if(tmp!=null) { ApplyTMP(tmp); return; }
        var ui=translator.GetComponent<Text>();
        if(ui!=null) ApplyUI(ui);
    }
    static void ApplyTMP(TMP_Text tmp) {
        string text=tmp.text;
        if(!HasHebrew(text)) return;
        PrepareTMP(tmp,text);
        string previous;
        if(renderedTMP.TryGetValue(tmp.GetInstanceID(),out previous)&&previous==text) return;
        string encoded=PrepareLatinRuns(HikeProbeText.Encode(text));
        renderedTMP[tmp.GetInstanceID()]=encoded;
        if(encoded!=text) tmp.text=encoded;
    }
    static System.Collections.Generic.Dictionary<int,string> renderedTMP=new System.Collections.Generic.Dictionary<int,string>();
    public static string PrepareLatinRuns(string text) {
        // TMP's native RTL reverses Latin letters too (observed LEFT ARROW).
        // Keep markup, sprites, placeholders intact. Numeric reversal was also observed (35 displayed as 53).
        var spans=Regex.Split(text,@"(<[^>]*>|\{\{[^{}]*\}\})");
        for(int n=0;n<spans.Length;n+=2)
            spans[n]=Regex.Replace(spans[n],@"[A-Za-z]+(?:[ _-][A-Za-z]+)*|[0-9]+(?:[.,:/][0-9]+)*",delegate(Match m) {
                var run=m.Value.ToCharArray(); Array.Reverse(run); return new string(run);
            });
        return string.Concat(spans);
    }
    static System.Collections.Generic.Dictionary<int,string> renderedUI=new System.Collections.Generic.Dictionary<int,string>();
    static void ApplyUI(Text ui) {
        string text=ui.text;
        if(!HasHebrew(text)) return;
        string previous;
        if(renderedUI.TryGetValue(ui.GetInstanceID(),out previous)&&previous==text) return;
        EnsureFont(); ui.font=unityFont;
        // Unity UI lacks TMP's RTL switch. Preserve markup and LTR runs in simple labels.
        string visual=VisualLabel(HikeProbeText.Encode(text));
        renderedUI[ui.GetInstanceID()]=visual;
        ui.text=visual;
    }
    static string VisualLabel(string text) {
        var lines=text.Split('\n');
        for(int n=0;n<lines.Length;n++) {
            // Do not damage rich-text spans. Complex UI labels await the full bidi adapter.
            if(lines[n].IndexOf('<')>=0) continue;
            var chars=lines[n].ToCharArray(); Array.Reverse(chars);
            lines[n]=Regex.Replace(new string(chars),@"[A-Za-z0-9][A-Za-z0-9 .:/_-]*",delegate(Match m) {var run=m.Value.ToCharArray();Array.Reverse(run);return new string(run);});
        }
        return string.Join("\n",lines);
    }
    void LateUpdate() {
        foreach(var tmp in UnityEngine.Object.FindObjectsOfType<TMP_Text>()) ApplyTMP(tmp);
        foreach(var ui in UnityEngine.Object.FindObjectsOfType<Text>()) ApplyUI(ui);
    }
}
