using System;
using System.IO;
using UnityEngine;
namespace FirewatchHebrew {
    public sealed class ArtworkTests : MonoBehaviour {
        System.Collections.IEnumerator Start() {
            string dir = Environment.GetEnvironmentVariable("FIREWATCH_ART_TEST");
            var artwork = FindObjectOfType<Artwork>();
            foreach (var name in typeof(Artwork).Assembly.GetManifestResourceNames()) {
                try {
                    var material = new Material(Shader.Find("UI/Default"));
                    var texture = new Texture2D(2,2);
                    if (!texture.LoadImage(File.ReadAllBytes(Path.Combine(dir,name+".png")),true)) throw new IOException(name);
                    texture.name = name;
                    material.mainTexture = texture;
                    var testObject = new GameObject("Sprite test");
                    var renderer = testObject.AddComponent<SpriteRenderer>();
                    var sprite = Sprite.Create(texture,new Rect(0,0,texture.width,texture.height),new Vector2(.5f,.5f));
                    sprite.name = name; renderer.sprite = sprite;
                    Artwork.SetLanguage(4);
                    artwork.SendMessage("Update");
                    var painted = material.mainTexture;
                    if (renderer.sprite.texture != painted || renderer.sprite == sprite) throw new Exception("sprite "+name);
                    if (painted == texture || painted.name != name+".he") throw new Exception("missing "+name);
                    var target = RenderTexture.GetTemporary(440,440,0,RenderTextureFormat.ARGB32,RenderTextureReadWrite.sRGB);
                    var previous = RenderTexture.active;
                    bool saved = GL.sRGBWrite; GL.sRGBWrite = QualitySettings.activeColorSpace == ColorSpace.Linear;
                    Graphics.Blit(painted,target);
                    RenderTexture.active = target;
                    var copy = new Texture2D(440,440);
                    copy.ReadPixels(new Rect(0,0,440,440),0,0);
                    copy.Apply();
                    File.WriteAllBytes(Path.Combine(dir,name+"-unity.png"),copy.EncodeToPNG());
                    RenderTexture.active = previous;
                    GL.sRGBWrite = saved;
                    RenderTexture.ReleaseTemporary(target);
                    Artwork.SetLanguage(0);
                    if (material.mainTexture != texture) throw new Exception("restore "+name);
                    if (renderer.sprite != sprite) throw new Exception("restore sprite "+name);
                    Destroy(testObject); Destroy(sprite);
                    Debug.Log("PASS restored "+name);
                    Destroy(material);
                    Destroy(texture);
                    Destroy(copy);
                } catch (Exception e) { Debug.LogException(e); }
                yield return null;
            }
            Application.Quit();
        }
    }
}
