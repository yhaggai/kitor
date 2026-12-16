using System;
using System.Collections.Generic;
using System.Text;
using System.Text.RegularExpressions;

// Each private-use character is already a shaped cluster. Unity supplies logical
// wrap points, so only the contents of each individual line change direction.
public sealed class VisualOrder {
    static readonly Regex atoms = new Regex(@"</?[bi]>|[a-zA-Z0-9]+(?:[!.:/ -][a-zA-Z0-9]+)*[°%]?|.");
    static readonly Regex pointed = new Regex(@"[\ue000-\uefff]");
    readonly List<char> styles = new List<char>();

    public string Line(string text) {
        if(styles.Count==0 && !pointed.IsMatch(text) && !text.Contains("<")) return text;
        var parts = new List<string>();
        var result = new StringBuilder();
        foreach(char c in styles) parts.Add("<"+c+">");
        foreach(Match match in atoms.Matches(text.TrimEnd())) {
            string token=match.Value;
            if(token=="<b>" || token=="<i>") styles.Add(token[1]);
            if(token=="</b>" || token=="</i>") styles.Remove(token[2]);
            parts.Add(token);
        }
        for(int i=styles.Count-1;i>=0;i--) parts.Add("</"+styles[i]+">");
        for(int i=parts.Count-1;i>=0;i--) {
            string token=parts[i];
            switch(token) {
                case "(": token=")";break;
                case ")": token="(";break;
                case "[": token="]";break;
                case "]": token="[";break;
                case "<b>":token="</b>";break;
                case "</b>":token="<b>";break;
                case "<i>":token="</i>";break;
                case "</i>":token="<i>";break;
            }
            result.Append(token);
        }
        return result.ToString();
    }
}
