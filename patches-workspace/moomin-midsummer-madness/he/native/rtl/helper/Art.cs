using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;
public static class KitorArt
{
    static readonly Dictionary<Sprite, Sprite> replacements = new Dictionary<Sprite, Sprite>();
    static readonly HashSet<int> examined = new HashSet<int>();
    static readonly Dictionary<string, Texture2D> textures = new Dictionary<string, Texture2D>();
    static byte[] ReadArtwork(string name)
    {
        using var stream = typeof(KitorArt).Assembly.GetManifestResourceStream("KitorArt." + name + ".png");
        if (stream == null) return null;
        using var buffer = new MemoryStream();
        stream.CopyTo(buffer);
        return buffer.ToArray();
    }
    static float next;
    static readonly HashSet<Texture2D> patchedAtlases = new HashSet<Texture2D>();
    public static void Tick()
    {
        if (Time.unscaledTime < next) return;
        next = Time.unscaledTime + 0.5f;
        try
        {
            foreach (var atlas in Resources.FindObjectsOfTypeAll<Texture2D>())
            {
                if (atlas.name != "game_logo" || patchedAtlases.Contains(atlas)) continue;
                var atlasBytes = ReadArtwork("game_logo");
                if (atlasBytes == null) continue;
                if (ImageConversion.LoadImage(atlas, atlasBytes))
                {
                    patchedAtlases.Add(atlas);
                    Debug.Log("Kitor artwork installed game_logo atlas");
                }
            }
            foreach (var sprite in Resources.FindObjectsOfTypeAll<Sprite>())
            {
                if (examined.Contains(sprite.GetInstanceID())) continue;
                examined.Add(sprite.GetInstanceID());
                string name = sprite.name;
                byte[] bytes = ReadArtwork(name);
                if (bytes == null)
                {
                    if (!sprite.texture) continue;
                    name = sprite.texture.name;
                    bytes = ReadArtwork(name);
                }
                if (bytes == null) continue;
                Texture2D replacement;
                if (!textures.TryGetValue(name, out replacement))
                {
                    replacement = new Texture2D(2, 2, TextureFormat.RGBA32, false);
                    if (!ImageConversion.LoadImage(replacement, bytes)) { UnityEngine.Object.Destroy(replacement); continue; }
                    textures[name] = replacement;
                }
                var rect = sprite.rect;
                if (Math.Abs(replacement.width - rect.width) > 1 || Math.Abs(replacement.height - rect.height) > 1) continue;
                var newSprite = Sprite.Create(replacement, new Rect(0, 0, replacement.width, replacement.height), new Vector2(sprite.pivot.x / rect.width, sprite.pivot.y / rect.height), sprite.pixelsPerUnit, 0, SpriteMeshType.FullRect, sprite.border);
                newSprite.name = sprite.name;
                examined.Add(newSprite.GetInstanceID());
                replacements[sprite] = newSprite;
                Debug.Log("Kitor artwork installed " + sprite.name);
            }
            Sprite value;
            foreach (var renderer in Resources.FindObjectsOfTypeAll<SpriteRenderer>()) if (renderer.sprite && replacements.TryGetValue(renderer.sprite, out value)) renderer.sprite = value;
            foreach (var ui in Resources.FindObjectsOfTypeAll<UnityEngine.UI.Image>()) if (ui.sprite && replacements.TryGetValue(ui.sprite, out value)) ui.sprite = value;
        }
        catch (Exception e) { Debug.LogWarning("Kitor artwork " + e); }
    }
}
