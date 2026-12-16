using System;
using System.IO;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using UnityEngine;
using UnityEngine.UI;

// Compiled into an isolated test copy only. Use a separate inactive label to
// exercise the production layout code without changing any visible game text.
public static class TestCatalog {
    static bool started;
    public static void Run(Text visible) {
        if(started || visible.font==null || !visible.font.dynamic) return;
        started=true;
        try {
            var host=new GameObject("Catalog QA",typeof(RectTransform));
            host.SetActive(false);
            var label=host.AddComponent<Text>();
            label.font=visible.font;
            label.fontSize=28;
            label.supportRichText=true;
            label.horizontalOverflow=HorizontalWrapMode.Wrap;
            label.verticalOverflow=VerticalWrapMode.Overflow;
            label.rectTransform.sizeDelta=new Vector2(600,3000);
            var result=new List<string>();
            int count=0,wrapped=0;
            using(var gen=new TextGenerator()) {
                var settings=label.GetGenerationSettings(label.rectTransform.rect.size);
                settings.scaleFactor=1;
                foreach(string line in File.ReadAllLines(Path.Combine(Application.dataPath,"catalogQA.tsv"))) {
                    var fields=line.Split('\t');
                    label.text=fields[1].Replace("<br>","\n");
                    string rendered=NellyHebrew.Render(label);
                    if(rendered.Contains("\n")) wrapped++;
                    string plain=Regex.Replace(rendered,"</?[ib]>","");
                    if(Regex.IsMatch(plain,@"[\u0590-\u05ff]"))result.Add(fields[0]+" unshaped Hebrew");
                    foreach(char c in plain) if(!char.IsWhiteSpace(c)&&!label.font.HasCharacter(c))
                        result.Add(fields[0]+" missing U+"+((int)c).ToString("X4"));
                    if(!gen.Populate(rendered,settings)||gen.vertexCount<4)result.Add(fields[0]+" empty mesh");
                    count++;
                }
            }
            result.Insert(0,"font="+label.font.name+" rows="+count+" multiline="+wrapped+" issues="+result.Count);
            File.WriteAllLines(Path.Combine(Application.dataPath,"reportQA.txt"),result.ToArray());
            UnityEngine.Object.Destroy(host);
        } catch(Exception e) {Debug.LogException(e);}
    }
}
