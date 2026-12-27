using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace FirewatchHebrew {
    public sealed partial class Artwork {
        readonly Dictionary<SpriteRenderer,Sprite> rendererSources = new Dictionary<SpriteRenderer,Sprite>();
        readonly Dictionary<Image,Sprite> imageSources = new Dictionary<Image,Sprite>();
        readonly Dictionary<Sprite,Sprite> copies = new Dictionary<Sprite,Sprite>();
        Sprite Replacement(Sprite original) {
            if (!original || !names.Contains(original.name) || !original.texture ||
                original.name != original.texture.name) return null;
            Sprite copy;
            if (copies.TryGetValue(original, out copy)) return copy;
            Rect rect = original.rect;
            Vector2 pivot = original.pivot;
            var texture = Localize(original.texture);
            copy = Sprite.Create(texture, rect, new Vector2(pivot.x / rect.width, pivot.y / rect.height),
                original.pixelsPerUnit, 0, SpriteMeshType.FullRect, original.border);
            copy.name = original.name + ".he";
            copies.Add(original, copy);
            return copy;
        }
        void UpdateSprites() {
            foreach (var renderer in Resources.FindObjectsOfTypeAll<SpriteRenderer>()) {
                if (!renderer) continue;
                var copy = Replacement(renderer.sprite);
                if (!copy) continue;
                rendererSources[renderer] = renderer.sprite;
                renderer.sprite = copy;
            }
            foreach (var image in Resources.FindObjectsOfTypeAll<Image>()) {
                if (!image) continue;
                var copy = Replacement(image.sprite);
                if (!copy) continue;
                imageSources[image] = image.sprite;
                image.sprite = copy;
            }
        }
        void RestoreSprites() {
            foreach (var p in rendererSources)
                if (p.Key && p.Key.sprite == copies[p.Value]) p.Key.sprite = p.Value;
            foreach (var p in imageSources)
                if (p.Key && p.Key.sprite == copies[p.Value]) p.Key.sprite = p.Value;
            rendererSources.Clear();
            imageSources.Clear();
            foreach (var s in copies.Values) Destroy(s);
            copies.Clear();
        }
        Texture2D Localize(Texture2D source) {
            Texture2D result;
            if (!localized.TryGetValue(source, out result)) {
                result = Paint(source);
                localized.Add(source, result);
                Debug.Log("Firewatch Hebrew painted " + source.name);
            }
            return result;
        }
    }
}
