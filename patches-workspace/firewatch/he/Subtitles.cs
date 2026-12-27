using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;

namespace FirewatchHebrew {
    public static class Subtitles {
        static TextMeshProUGUI body, speaker;
        static TextAlignmentOptions bodyAlignment, speakerAlignment;
        static bool mirrored, originalWrapping;

        // The background is sibling zero. Swap the two outside labels and
        // leave the colon between them in the horizontal layout group.
        static void Layout(bool rtl) {
            if (mirrored == rtl) return;
            if (body && speaker && body.transform.parent == speaker.transform.parent) {
                int captionIndex = body.transform.GetSiblingIndex();
                int nameIndex = speaker.transform.GetSiblingIndex();
                body.transform.SetSiblingIndex(nameIndex);
                speaker.transform.SetSiblingIndex(captionIndex);
                if (!rtl) body.enableWordWrapping = originalWrapping;
                body.alignment = rtl ? TextAlignmentOptions.TopRight : bodyAlignment;
                speaker.alignment = rtl ? TextAlignmentOptions.TopLeft : speakerAlignment;
            }
            mirrored = rtl;
        }

        // One atlas slot is one displayed character. Measure a single visual
        // run, then choose complete words from its right edge first.
        static string Wrap(TextMeshProUGUI label, string paragraph, float width) {
            if (paragraph.Length == 0 || width <= 0) return paragraph;
            label.text = paragraph;
            label.ForceMeshUpdate();
            var info = label.textInfo;
            if (info == null || info.characterCount != paragraph.Length) return paragraph;
            float limit = width * .95f;
            var advance = new float[paragraph.Length + 1];
            for (int i = 0; i < paragraph.Length; ++i)
                advance[i + 1] = info.characterInfo[i].xAdvance;
            if (advance[paragraph.Length] <= width) return paragraph;
            var lines = new List<string>();
            int end = paragraph.Length;
            while (end > 0) {
                float total = advance[end];
                float target = total / Math.Max(1, (int)Math.Ceiling(total / limit));
                int start = end;
                while (start > 0) {
                    int next = paragraph.LastIndexOf(' ', start - 1) + 1;
                    float candidate = total - advance[next];
                    if (start != end && (candidate > limit ||
                        (candidate > target && total - advance[start] >= target * .85f &&
                         advance[start] <= limit * (Math.Ceiling(total / limit) - 1)))) break;
                    start = next;
                    if (start == 0) break;
                    --start;
                }
                lines.Add(paragraph.Substring(start, end - start).Trim(' '));
                end = start;
            }
            return string.Join("\n", lines.ToArray());
        }

        public static void Apply(object text, object name) {
            var label = (TextMeshProUGUI)text;
            var who = (TextMeshProUGUI)name;
            if (!label || !who) return;
            string original = label.text;
            try {
                if (body != label || speaker != who) {
                    Layout(false);
                    body = label;
                    speaker = who;
                    bodyAlignment = body.alignment;
                    originalWrapping = body.enableWordWrapping;
                    speakerAlignment = speaker.alignment;
                }
                bool rtl = !string.IsNullOrEmpty(original) && Array.Exists(original.ToCharArray(),
                    ch => ch >= 0xe000 && ch <= 0xf8ff);
                Layout(rtl);
                if (!rtl) return;
                label.enableWordWrapping = originalWrapping;
                if (original.IndexOf('<') >= 0) return;
                UnityEngine.UI.LayoutRebuilder.ForceRebuildLayoutImmediate((RectTransform)label.transform.parent);
                float width = label.rectTransform.rect.width - label.margin.x - label.margin.z;
                label.enableWordWrapping = false;
                var paragraphs = original.Replace("\r\n","\n").Replace('\r','\n').Split('\n');
                for (int i = 0; i < paragraphs.Length; ++i) paragraphs[i] = Wrap(label, paragraphs[i], width);
                label.text = string.Join("\n", paragraphs);
            } catch (Exception error) {
                label.enableWordWrapping = originalWrapping;
                label.text = original;
                Debug.LogException(error);
            }
        }
    }
}
