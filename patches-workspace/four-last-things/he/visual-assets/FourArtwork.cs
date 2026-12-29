using AC;
using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

using UnityEngine.UI;

// Only exchange references on active game objects. Never rewrite a shared texture in place.
public sealed class FourArtwork : MonoBehaviour
{
    static FourArtwork instance;
    readonly Dictionary<Texture, Texture2D> textures = new Dictionary<Texture, Texture2D>();
    readonly Dictionary<Sprite, Sprite> sprites = new Dictionary<Sprite, Sprite>();
    readonly Dictionary<string, string> files = new Dictionary<string, string>();
    readonly List<System.Action> restore = new List<System.Action>();
    readonly List<SpriteRenderer> animated = new List<SpriteRenderer>();
    int scene = -1;
    float nextScan;

    public static void Enable()
    {
        if (instance) return;
        var path = Path.Combine(Application.dataPath, "FourArt");
        if (!Directory.Exists(path)) return;
        var obj = new GameObject("FourArtwork");
        DontDestroyOnLoad(obj);
        instance = obj.AddComponent<FourArtwork>();
        foreach (var file in Directory.GetFiles(path, "*.png"))
            instance.files[Path.GetFileNameWithoutExtension(file)] = file;
    }

    Texture2D Local(Texture source)
    {
        if (!source) return null;
        Texture2D result;
        if (textures.TryGetValue(source, out result)) return result;
        string file;
        if (!files.TryGetValue(source.name, out file)) return null;
        result = new Texture2D(2, 2, TextureFormat.RGBA32, false);
        try
        {
            if (!ImageConversion.LoadImage(result, File.ReadAllBytes(file), true) ||
                result.width != source.width || result.height != source.height)
                throw new InvalidDataException(file);
            result.name = source.name + " (he)";
            result.wrapMode = source.wrapMode;
            result.filterMode = source.filterMode;
            Debug.Log("FourArtwork loaded " + source.name);
        }
        catch (Exception e)
        {
            Debug.LogWarning("FourArtwork " + e.Message);
            Destroy(result);
            result = null;
        }
        return textures[source] = result;
    }

    Sprite Local(Sprite source)
    {
        if (!source) return null;
        Sprite result;
        if (sprites.TryGetValue(source, out result)) return result;
        var tex = Local(source.texture);
        if (!tex) return null;
        var r = source.rect;
        var p = source.pivot;
        result = Sprite.Create(tex, r, new Vector2(p.x/r.width, p.y/r.height),
            source.pixelsPerUnit, 0, SpriteMeshType.FullRect, source.border);
        result.name = source.name + " (he)";
        return sprites[source] = result;
    }

    void Swap(Texture value, Func<Texture> read, Action<Texture2D> write)
    {
        var alt = Local(value);
        if (!alt || !(value is Texture2D)) return;
        write(alt);
        restore.Add(() => { if (read() == alt) write((Texture2D)value); });
    }

    void Scan()
    {
        animated.Clear();
        foreach (var sr in FindObjectsByType<SpriteRenderer>(FindObjectsInactive.Include, FindObjectsSortMode.None))
        {
            if (sr.gameObject.scene.buildIndex != scene) continue;
            if (scene == 5 || scene == 6 || scene == 13 || scene == 21)
                if (sr.sprite && (sprites.ContainsValue(sr.sprite) ||
                    files.ContainsKey(sr.sprite.texture.name) || sr.sprite.texture.name.StartsWith("bannerexit")))
                    animated.Add(sr);
        }
        foreach (var img in FindObjectsByType<Image>(FindObjectsInactive.Include, FindObjectsSortMode.None))
        {
            var original = img.sprite;
            var alt = Local(original);
            if (!alt) continue;
            img.sprite = alt;
            restore.Add(() => { if (img && img.sprite == alt) img.sprite = original; });
        }
        foreach (var raw in FindObjectsByType<RawImage>(FindObjectsInactive.Include, FindObjectsSortMode.None))
            if (raw.texture && files.ContainsKey(raw.texture.name))
                Swap(raw.texture, () => raw ? raw.texture : null, v => raw.texture = v);
        if (KickStarter.playerMenus)
        {
            foreach (var m in PlayerMenus.GetMenus())
            {
                if (m.backgroundTexture && m.backgroundTexture.name == "Credits3")
                    Swap(m.backgroundTexture, () => m.backgroundTexture, v => m.backgroundTexture = v);
                foreach (var element in m.elements)
                {
                    var g = element as MenuGraphic;
                    if (g != null && g.graphic != null && g.graphic.texture && g.graphic.texture.name == "Loading copy")
                        Swap(g.graphic.texture, () => g.graphic.texture, v => g.graphic.texture = v);
                }
            }
        }
        var inv = KickStarter.inventoryManager;
        if (inv && inv.name == "Four Last Things 0.0.u_InventoryManager")
            foreach (var item in inv.items)
            {
                if (item.tex && files.ContainsKey(item.tex.name))
                    Swap(item.tex, () => item.tex, v => item.tex = v);
                if (item.activeTex && files.ContainsKey(item.activeTex.name))
                    Swap(item.activeTex, () => item.activeTex, v => item.activeTex = v);
                if (item.selectedTex && files.ContainsKey(item.selectedTex.name))
                    Swap(item.selectedTex, () => item.selectedTex, v => item.selectedTex = v);
            }
    }

    void OnDisable()
    {
        foreach (var sr in animated)
            if (sr)
                foreach (var pair in sprites)
                    if (pair.Value == sr.sprite) { sr.sprite = pair.Key; break; }
        animated.Clear();
        foreach (var undo in restore) undo();
        restore.Clear();
        foreach (var s in sprites.Values) if (s) Destroy(s);
        foreach (var t in textures.Values) if (t) Destroy(t);
        sprites.Clear();
        textures.Clear();
        scene = -1;
    }

    void LateUpdate()
    {
        int level = UnityEngine.SceneManagement.SceneManager.GetActiveScene().buildIndex;
        bool active = level >= 2 && level <= 26 && Options.GetLanguage() == 1;
        if (active)
        {
            var refs = AdvGame.GetReferences();
            active = refs && refs.speechManager && refs.speechManager.name == "Four Last Things 0.0.u_SpeechManager";
        }
        if (scene >= 0 && (!active || scene != level)) OnDisable();
        if (!active) return;
        if (scene != level || Time.unscaledTime >= nextScan)
        {
            scene = level;
            nextScan = Time.unscaledTime + .5f;
            Scan();
        }
        // Animation clips replace the frame each Update, including two original blank exit frames.
        foreach (var sr in animated)
            if (sr)
            {
                var frame = Local(sr.sprite);
                if (frame) sr.sprite = frame;
            }
    }
}
