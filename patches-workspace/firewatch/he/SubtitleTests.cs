using System;
using System.IO;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace FirewatchHebrew {
    public sealed class SubtitleTests : MonoBehaviour {
        System.Collections.IEnumerator Start() {
            yield return new WaitForSeconds(8);
            try {
                Check(File.ReadAllLines(Environment.GetEnvironmentVariable("FIREWATCH_CAPTION_TEST")));
            } catch (Exception error) { Debug.LogException(error); }
            Application.Quit();
        }

        static void Check(string[] lines) {
            var canvas = new GameObject("TestCanvas", typeof(Canvas)).GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var group = new GameObject("SubtitleGroup", typeof(RectTransform),
                typeof(HorizontalLayoutGroup)).GetComponent<HorizontalLayoutGroup>();
            group.transform.SetParent(canvas.transform, false);
            group.padding = new RectOffset(12, 12, 12, 4);
            group.spacing = 6;
            group.childAlignment = TextAnchor.UpperRight;
            group.childForceExpandWidth = false;
            var rect = (RectTransform)group.transform;
            rect.sizeDelta = new Vector2(1010, 220);
            TextMeshProUGUI who = null, label = null;
            foreach (string role in new[] {"Speaker Name", "Colon", "Subtitle"}) {
                var obj = new GameObject(role, typeof(RectTransform));
                obj.transform.SetParent(group.transform, false);
                obj.SetActive(false);
                var t = obj.AddComponent<TextMeshProUGUI>();
                foreach (var font in Resources.FindObjectsOfTypeAll<TextMeshProFont>())
                    if (font.name == "Verlag-Bold SDF") t.font = font;
                obj.SetActive(true);
                t.fontSize = 36;
                t.enableWordWrapping = true;
                t.alignment = TextAlignmentOptions.TopLeft;
                if (role == "Speaker Name") { who = t; t.text = lines[0]; }
                else if (role == "Colon") t.text = ":";
                else { label = t; t.text = lines[1]; }
            }
            Canvas.ForceUpdateCanvases();
            foreach (var w in new[] {1010, 810, 700, 1100, 1600, 2100}) {
                rect.sizeDelta = new Vector2(w, 220);
                label.text = lines[1];
                who.text = lines[0];
                Subtitles.Apply(label, who);
                Canvas.ForceUpdateCanvases();
                label.ForceMeshUpdate();
                var parts = label.text.Split('\n');
                Array.Reverse(parts);
                if (label.font.name != "Verlag-Bold SDF" || string.Join(" ", parts) != lines[1] ||
                    label.textInfo.lineCount != parts.Length || (w <= 1100 && parts.Length < 2) ||
                    label.preferredWidth > label.rectTransform.rect.width + 1 ||
                    who.transform.GetSiblingIndex() != 2 || label.transform.GetSiblingIndex() != 0)
                    throw new Exception("Subtitle regression at width " + w);
                Debug.Log("PASS subtitle width " + w);
            }
            label.text = "English";
            who.text = "Henry";
            Subtitles.Apply(label, who);
            if (who.transform.GetSiblingIndex() != 0 || label.transform.GetSiblingIndex() != 2 ||
                !label.enableWordWrapping || label.alignment != TextAlignmentOptions.TopLeft)
                throw new Exception("English layout not restored");
            Debug.Log("PASS subtitle restoration");
        }
    }
}
