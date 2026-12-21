using System.Runtime.CompilerServices;
using TMPro;

// The Hebrew catalog is already in visual order. Keep TMP's layout intact and
// hide the unrevealed prefix of each line until the typewriter reaches it.
public sealed class HebrewReveal
{
    private static readonly ConditionalWeakTable<TMP_Text, HebrewReveal> States = new();
    private readonly TMP_Text label;
    private string content;
    private int count;

    private HebrewReveal(TMP_Text label) => this.label = label;

    private static bool IsHebrew(string text)
    {
        // The second range contains the patch's precomposed niqqud glyphs.
        foreach (char c in text)
            if ((c >= 0x590 && c <= 0x5ff) || (c >= 0xe200 && c <= 0xe32b))
                return true;
        return false;
    }

    public static void Show(TMP_Text label, int visible)
    {
        var text = label.text;
        States.TryGetValue(label, out var state);
        if (string.IsNullOrEmpty(text) || visible >= text.Length || !IsHebrew(text))
        {
            if (state != null)
            {
                label.OnPreRenderText -= state.Mask;
                States.Remove(label);
                label.SetVerticesDirty();
            }
            label.maxVisibleCharacters = visible;
            return;
        }

        if (state == null)
        {
            state = new HebrewReveal(label);
            States.Add(label, state);
            label.OnPreRenderText += state.Mask;
        }
        state.content = text;
        state.count = visible;
        label.maxVisibleCharacters = int.MaxValue;
        label.havePropertiesChanged = true;
        label.SetVerticesDirty();
    }

    private void Mask(TMP_TextInfo info)
    {
        if (label.text != content) return;
        for (int l = 0; l < info.lineCount; l++)
        {
            var line = info.lineInfo[l];
            int first = line.firstCharacterIndex;
            int last = System.Math.Min(line.lastCharacterIndex, info.characterCount - 1);
            while (last >= first && char.IsWhiteSpace(info.characterInfo[last].character))
                last--;
            int boundary = last + 1 - System.Math.Max(0, count - first);
            for (int i = first; i < boundary; i++)
            {
                var ch = info.characterInfo[i];
                if (!ch.isVisible) continue;
                var colors = info.meshInfo[ch.materialReferenceIndex].colors32;
                for (int j = 0; j < 4; j++)
                    colors[ch.vertexIndex + j].a = 0;
            }
        }
    }
}
