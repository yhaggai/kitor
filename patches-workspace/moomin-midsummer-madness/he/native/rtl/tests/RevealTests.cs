using System;
using TMPro;
namespace TMPro
{
    public class TMP_Text
    {
        public string text;
        public event Action<TMP_TextInfo> OnPreRenderText;
        public int maxVisibleCharacters;
        public bool havePropertiesChanged;
        public void SetVerticesDirty() { }
        public void Draw(TMP_TextInfo i) => OnPreRenderText?.Invoke(i);
    }
    public struct Color { public byte a; }
    public struct Char { public char character; public bool isVisible; public int materialReferenceIndex, vertexIndex, origin; }
    public class TMP_TextInfo
    {
        public int lineCount = 2, characterCount = 7;
        public (int firstCharacterIndex, int lastCharacterIndex)[] lineInfo = { (0, 3), (4, 6) };
        public Char[] characterInfo = new Char[7];
        public Mesh[] meshInfo = { new Mesh() };
    }
    public class Mesh { public Color[] colors32 = new Color[28]; }
}
class RevealTests
{
    static void Main()
    {
        var t = new TMP_Text { text = "?ז\ue200\nאבג" };
        foreach (int n in new[] { 0, 1, 2, 3, 4, 5, 6, 7, 0, 99999 })
        {
            var info = new TMP_TextInfo();
            for (int j = 0; j < 7; j++) info.characterInfo[j] = new TMPro.Char { character = t.text[j], vertexIndex = j * 4, isVisible = j != 3 };
            Array.Fill(info.meshInfo[0].colors32, new Color { a = 255 });
            HebrewReveal.Show(t, n); t.Draw(info);
            int[] order = { 3, 2, 1, 0, 7, 6, 5 };
            for (int j = 0; j < 7; j++) if (j != 3 && (info.meshInfo[0].colors32[j * 4].a != 0) != (n >= order[j])) throw new Exception($"{n} {j}");
        }
        t.text = "English"; HebrewReveal.Show(t, 2); if (t.maxVisibleCharacters != 2) throw new Exception();
        Console.WriteLine("RTL, niqqud glyph, second line, skip, English passed");
    }
}
