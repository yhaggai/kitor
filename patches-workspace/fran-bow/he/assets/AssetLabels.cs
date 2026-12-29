using System;
using System.IO;
using System.Collections.Generic;
using AC;
using UnityEngine;
using UnityEngine.UI;

public static partial class FranHebrew
{
    // Called after the game's own language handler. Non-Hebrew sprites stay native.
    static readonly Dictionary<string, Sprite> AssetSprites = new Dictionary<string, Sprite>();
    const string AssetChild = "__FranReadingLayer";

    public static void ApplyAsset(TranslateableSprite slot)
    {
        if (!slot || !slot.translations) return;
        var old = slot.transform.Find(AssetChild);
        if (old) old.gameObject.SetActive(false);
        if (Options.GetLanguage() != Hebrew) return;

        var key = slot.translations.name;
        if (string.IsNullOrEmpty(key) || Path.GetFileName(key) != key) return;
        var pairs = slot.translations.languageSprites;
        if (pairs.Count == 0 || !pairs[0].sprite) return;
        var source = pairs[0].sprite;
        var directory = Path.Combine(Application.dataPath, "FranLabels");
        var layerPath = Path.Combine(directory, key + ".layer.png");
        bool layer = File.Exists(layerPath);
        var path = layer ? layerPath : Path.Combine(directory, key + ".png");
        if (!File.Exists(path)) return;
        Sprite label;
        if (!AssetSprites.TryGetValue(key, out label) || !label)
        {
            var tex = new Texture2D(2, 2, TextureFormat.RGBA32, false);
            if (!ImageConversion.LoadImage(tex, File.ReadAllBytes(path), true))
            {
                UnityEngine.Object.Destroy(tex);
                Debug.LogWarning("FranHE unreadable label " + key);
                return;
            }
            tex.wrapMode = TextureWrapMode.Clamp;
            tex.filterMode = FilterMode.Bilinear;
            float ratio = tex.width / source.rect.width;
            if (Mathf.Abs(tex.height / source.rect.height - ratio) > .01f)
            {
                UnityEngine.Object.Destroy(tex);
                Debug.LogWarning("FranHE mismatched label " + key);
                return;
            }
            var pivot = new Vector2(source.pivot.x / source.rect.width, source.pivot.y / source.rect.height);
            label = Sprite.Create(tex, new Rect(0, 0, tex.width, tex.height), pivot,
                source.pixelsPerUnit * ratio, 0, SpriteMeshType.FullRect);
            label.name = source.name + "_he";
            AssetSprites[key] = label;
        }
        var renderer = slot.GetComponent<SpriteRenderer>();
        var image = slot.GetComponent<Image>();
        var raw = slot.GetComponent<RawImage>();
        if (renderer)
        {
            if (!layer) renderer.sprite = label;
            else
            {
                var child = old ? old.GetComponent<SpriteRenderer>() :
                    new GameObject(AssetChild, typeof(SpriteRenderer)).GetComponent<SpriteRenderer>();
                child.gameObject.layer = slot.gameObject.layer;
                child.transform.SetParent(slot.transform, false);
                child.transform.localPosition = new Vector3(0, 0, -.001f);
                child.sprite = label;
                child.flipX = renderer.flipX;
                child.flipY = renderer.flipY;
                child.color = renderer.color;
                child.sortingLayerID = renderer.sortingLayerID;
                child.sortingOrder = renderer.sortingOrder + 1;
                child.maskInteraction = renderer.maskInteraction;
                child.gameObject.SetActive(true);
            }
        }
        else if (image || raw)
        {
            if (layer)
            {
                var child = old ? old.GetComponent<Image>() :
                    new GameObject(AssetChild, typeof(RectTransform), typeof(CanvasRenderer), typeof(Image)).GetComponent<Image>();
                child.gameObject.layer = slot.gameObject.layer;
                var rect = child.rectTransform;
                rect.SetParent(slot.transform, false);
                rect.anchorMin = Vector2.zero;
                rect.anchorMax = Vector2.one;
                rect.offsetMin = rect.offsetMax = Vector2.zero;
                child.raycastTarget = false;
                child.preserveAspect = image && image.preserveAspect;
                child.sprite = label;
                child.color = image ? image.color : raw.color;
                child.gameObject.SetActive(true);
            }
            else if (image) image.sprite = label;
            else raw.texture = label.texture;
        }
    }
}
