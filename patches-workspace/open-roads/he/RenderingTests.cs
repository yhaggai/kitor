using System.Collections;
using System.Linq;
using TMPro;
using UnityEngine;

// Only compiled for isolated renderer runs.
public sealed class RenderingTests : MonoBehaviour
{
    public static void Begin()
    {
        Application.runInBackground = true;
        var probe = new GameObject("Hebrew renderer test");
        DontDestroyOnLoad(probe);
        probe.AddComponent<RenderingTests>();
    }
    IEnumerator Start()
    {
        string last = null;
        var samples = System.IO.Path.Combine(Application.dataPath, "../dialogue-probe.txt");
        var lines = System.IO.File.Exists(samples) ? System.IO.File.ReadAllLines(samples) : new string[0];
        TMP_Text[] labels = null;
        for (int i = 0; i < (lines.Length > 1 ? 20 + lines.Length * 3 : 100); ++i)
        {
            yield return new WaitForSecondsRealtime(1);
            if (i >= 20 && i < 20 + (lines.Length - 1) * 3)
            {
                if (labels == null || labels.Length == 0)
                    labels = FindObjectsOfType<TMP_Text>().Where(t => (t.name == lines[0] || t.text == lines[0]) && t.isActiveAndEnabled).ToArray();
                foreach (var label in labels)
                {
                    var sample = lines[1 + (i - 20) / 3].Split('\t');
                    label.text = sample[0];
                    if (sample.Length > 1) label.name = "DialogueText";
                    label.textWrappingMode = TextWrappingModes.Normal;
                    label.maxVisibleCharacters = sample.Length > 1 ? int.Parse(sample[1]) : int.MaxValue;
                    label.alpha = 1;
                    label.rectTransform.SetSizeWithCurrentAnchors(RectTransform.Axis.Horizontal, label.fontSize * 13);
                    label.canvasRenderer.SetAlpha(1);
                    label.overflowMode = TextOverflowModes.Overflow;
                    label.alignment = TextAlignmentOptions.Center;
                    label.ForceMeshUpdate();
                    Debug.Log("[Dialogue probe] " + label.name + " lines=" + label.textInfo.lineCount + " " + label.text);
                    foreach (var c in label.textInfo.characterInfo.Take(label.textInfo.characterCount).Where(c => c.isVisible).GroupBy(c => c.lineNumber))
                    {
                        var g = c.First();
                        Debug.Log("[Line] " + c.Key + " y=" + label.textInfo.meshInfo[g.materialReferenceIndex].vertices[g.vertexIndex].y + " " + new string(c.Select(t => t.character).ToArray()));
                    }
                }
                ScreenCapture.CaptureScreenshot(Application.dataPath + "/../sample-" + i + ".png");
            }
            string current = string.Join(" / ", FindObjectsOfType<TMP_Text>()
                .Where(t => t.isActiveAndEnabled && !string.IsNullOrEmpty(t.text))
                .Select(t => t.name + "=" + t.text).ToArray());
            if (current != last || i % 10 == 0)
            {
                Debug.Log("[Frame " + i + "] " + current);
                ScreenCapture.CaptureScreenshot(Application.dataPath + "/../frame-" + i + ".png");
                last = current;
            }
        }
        Application.Quit();
    }
}
