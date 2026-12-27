using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace FirewatchHebrew {
    public sealed partial class Artwork : MonoBehaviour {
        static Artwork instance;
        readonly Dictionary<Material, Texture> originals = new Dictionary<Material, Texture>();
        readonly Dictionary<Texture, Texture2D> localized = new Dictionary<Texture, Texture2D>();
        readonly HashSet<string> names = new HashSet<string>(typeof(Artwork).Assembly.GetManifestResourceNames());
        float nextScan;

        public static void SetLanguage(int language) {
            try {
                if (language == 4 && !instance) {
                    instance = new GameObject("Firewatch Hebrew artwork").AddComponent<Artwork>();
                    DontDestroyOnLoad(instance.gameObject);
#if FIREWATCH_CAPTION_TEST
                    instance.gameObject.AddComponent<SubtitleTests>();
#endif
#if FIREWATCH_ART_TEST
                    instance.gameObject.AddComponent<ArtworkTests>();
#endif
                }
                if (instance) {
                    instance.enabled = language == 4;
                    instance.nextScan = 0;
                    if (!instance.enabled) instance.Restore();
                    Debug.Log("Firewatch artwork language " + language);
                }
            } catch (Exception error) { Debug.LogException(error); }
        }

        void Restore() {
            RestoreSprites();
            foreach (var pair in originals) {
                Texture2D replacement;
                if (pair.Key && localized.TryGetValue(pair.Value, out replacement) &&
                    pair.Key.mainTexture == replacement) pair.Key.mainTexture = pair.Value;
            }
            originals.Clear();
            foreach (var texture in localized.Values) Destroy(texture);
            localized.Clear();
        }

        void Update() {
            if (Time.realtimeSinceStartup < nextScan) return;
            nextScan = Time.realtimeSinceStartup + 2;
            try {
                UpdateSprites();
                foreach (var material in Resources.FindObjectsOfTypeAll<Material>()) {
                    if (!material || !material.HasProperty("_MainTex")) continue;
                    var source = material.mainTexture as Texture2D;
                    if (!source || !names.Contains(source.name)) continue;
                    var result = Localize(source);
                    originals[material] = source;
                    material.mainTexture = result;
                }
            } catch (Exception error) {
                enabled = false;
                Restore();
                Debug.LogException(error);
            }
        }

        static Texture2D Paint(Texture2D original) {
            var previous = RenderTexture.active;
            bool previousWrite = GL.sRGBWrite;
            var surface = RenderTexture.GetTemporary(original.width, original.height, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
            var ink = new Texture2D(2, 2);
            var result = new Texture2D(original.width, original.height, TextureFormat.RGBA32, true);
            try {
                using (var stream = typeof(Artwork).Assembly.GetManifestResourceStream(original.name))
                using (var reader = new BinaryReader(stream)) {
                    if (!ink.LoadImage(reader.ReadBytes((int)stream.Length), true) ||
                        ink.width != original.width || ink.height != original.height)
                        throw new IOException(original.name);
                }
                GL.sRGBWrite = QualitySettings.activeColorSpace == ColorSpace.Linear;
                if (original.name.StartsWith("doc_delilahdrawing_", StringComparison.OrdinalIgnoreCase)) {
                    RenderTexture.active = surface;
                    GL.Clear(true, true, Color.clear);
                } else Graphics.Blit(original, surface);
                RenderTexture.active = surface;
                var rect = new Rect(0, 0, original.width, original.height);
                GL.PushMatrix();
                try {
                    GL.LoadPixelMatrix(0, original.width, original.height, 0);
                    Graphics.DrawTexture(rect, ink);
                } finally { GL.PopMatrix(); }
                result.ReadPixels(rect, 0, 0, false);
                result.name = original.name + ".he";
                result.filterMode = original.filterMode;
                result.wrapMode = original.wrapMode;
                result.anisoLevel = original.anisoLevel;
                result.Apply(true, true);
                return result;
            } catch { Destroy(result); throw; }
            finally {
                RenderTexture.active = previous;
                GL.sRGBWrite = previousWrite;
                RenderTexture.ReleaseTemporary(surface);
                Destroy(ink);
            }
        }
    }
}
