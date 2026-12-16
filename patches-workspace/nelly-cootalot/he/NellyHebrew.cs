using System;
using System.IO;

using System.Text.RegularExpressions;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

public static class NellyHebrew {
    static readonly Dictionary<string,char> map = new Dictionary<string,char>();
    static readonly Regex cluster = new Regex(@"[א-ת][\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]*|[־״׳]");
    static readonly Dictionary<string,string> labels = new Dictionary<string,string>();
    static Func<string> language;
    static NellyHebrew() {
        foreach(string pair in File.ReadAllLines(Path.Combine(Application.dataPath,"labels.tsv"))) {
            var fields=pair.Split('\t');
            labels[fields[0]]=fields[1];
        }
        foreach(string pair in File.ReadAllLines(Path.Combine(Application.dataPath,"clusters.tsv"))) {
            var fields=pair.Split('\t');
            map.Add(fields[0],fields[1][0]);
        }
    }
    static string Local(Text label) {
        string source=label.text, value;
        if(string.IsNullOrEmpty(source)||!labels.TryGetValue(source.Trim(),out value)) return source;
        if(label.GetComponentInParent<InputField>()!=null) return source;
        return IsHebrew() ? value : source;
    }
    public static byte[] Commentary(TextAsset asset) {
        if(!IsHebrew()) return asset.bytes;
        string name=asset.name;
        if(Path.GetFileName(name)!=name) return asset.bytes;
        string path=Path.Combine(Application.dataPath,"HebrewCommentary",name+".ass");
        return File.Exists(path) ? File.ReadAllBytes(path) : asset.bytes;
    }
    static bool IsHebrew() {
        if(language==null) {
            var persistent=Type.GetType("PersistentScript, Assembly-CSharp");
            if(persistent==null) return false;
            language=(Func<string>)Delegate.CreateDelegate(typeof(Func<string>),persistent.GetMethod("GetStaticSystemLanguage"));
        }
        return language()=="EN";
    }
    public static string Measure(Text label) {
        var text=Local(label);
        return string.IsNullOrEmpty(text) ? text : cluster.Replace(text,m=>map.ContainsKey(m.Value)?map[m.Value].ToString():m.Value);
    }
    public static string Render(Text label) {
        string text=Local(label);
        if(string.IsNullOrEmpty(text)||!cluster.IsMatch(text)) return text;
#if CATALOG_QA
        TestCatalog.Run(label);
#endif
        string logical=Measure(label);
        var settings=label.GetGenerationSettings(label.rectTransform.rect.size);
        settings.verticalOverflow=VerticalWrapMode.Overflow;
        var lines=new List<string>();
        var order=new VisualOrder();
        using(var gen=new TextGenerator()) {
            foreach(string paragraph in logical.Replace("<br>","\n").Split('\n')) {
                if(paragraph.Length==0){lines.Add("");continue;}
                gen.Populate(paragraph,settings);
                int start=0;
                for(int i=1;i<gen.lineCount;i++) {
                    int next=gen.lines[i].startCharIdx;
                    if(next<=start||next>=paragraph.Length)continue;
                    lines.Add(order.Line(paragraph.Substring(start,next-start)));
                    start=next;
                }
                lines.Add(order.Line(paragraph.Substring(start)));
            }
        }

        return string.Join("\n",lines.ToArray());
    }
}
