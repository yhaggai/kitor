using System;
using AC;
using UnityEngine;
using UnityEngine.Events;

public static partial class FranHebrew
{
    // This scene stores the index separately from MenuSideChoices. Extend both
    // arrow wrap points and the action list which commits each selection.
    public static void FirstLaunch(MenuSideChoices picker)
    {
        if (picker.name != "English" || picker.options.Count != 6 ||
            picker.options[0].globalIndex != 151 || picker.options[5].globalIndex != 153) return;
        var change = GameObject.Find("OnChange");
        var left = GameObject.Find("LeftSelect");
        var right = GameObject.Find("RightSelect");
        var flags = GameObject.Find("Languages");
        if (!change || !left || !right || !flags) return;
        var list = change.GetComponent<Interaction>();
        var previous = left.GetComponent<Interaction>();
        var next = right.GetComponent<Interaction>();
        if (!list || !previous || !next || list.actions.Count != 14) return;
        var popup = list.actions[1] as ActionVarPopup;
        var wrapLeft = previous.actions[6] as ActionVarSet;
        var wrapRight = next.actions[0] as ActionVarCheck;
        if (!popup || !wrapLeft || !wrapRight || popup.endings.Count != 6 ||
            wrapLeft.intValue != 5 || wrapRight.intValue != 5) return;
        var reference = flags.transform.Find("English");
        if (!reference) return;
        var local = GameObject.Find("GameEngine").GetComponent<LocalVariables>();
        var variable = LocalVariables.GetVariable(popup.variableID,local);
        if(variable == null || variable.popUps == null || variable.popUps.Length != 6) return;
        Array.Resize(ref variable.popUps,7);
        variable.popUps[6] = "Hebrew";
        var icon = MakeFlag(reference.GetComponent<SpriteRenderer>());
        var handler = flags.AddComponent<FranFlag>();
        handler.icon = icon;
        var select = ScriptableObject.CreateInstance<ActionEvent>();
        select.unityEvent = new UnityEvent();
        select.unityEvent.AddListener(handler.SelectHebrew);
        select.skipEvent = select.unityEvent;
        select.endAction = ResultAction.Stop;
        popup.endings.Add(new ActionEnd {resultAction=ResultAction.Skip, skipAction=list.actions.Count, skipActionActual=select});
        list.actions.Add(select);
        popup.numSockets = 7;
        wrapLeft.intValue = wrapRight.intValue = 6;
        picker.AddOption("עברית");
        Debug.Log("FranHE first launch ready");
    }

    static GameObject MakeFlag(SpriteRenderer source)
    {
        var obj = new GameObject("Hebrew");
        obj.SetActive(false);
        var origin = source.transform;
        obj.transform.SetParent(origin.parent,false);
        obj.transform.localPosition = origin.localPosition;
        obj.transform.localRotation = origin.localRotation;
        obj.transform.localScale = origin.localScale;
        obj.layer = source.gameObject.layer;
        var image = obj.AddComponent<SpriteRenderer>();
        image.sortingLayerID = source.sortingLayerID;
        image.sortingOrder = source.sortingOrder;
        const int width = 450, height = 300;
        var texture = new Texture2D(width,height,TextureFormat.RGBA32,false);
        var pixels = new Color32[width*height];
        var blue = new Color32(41,93,154,255);
        var ivory = new Color32(255,251,227,255);
        for (int y=0;y<height;y++)
        for (int x=0;x<width;x++)
        {
            float dx = Mathf.Abs(x-width/2f), dy = y-height/2f;
            bool stripe = Mathf.Abs(Mathf.Abs(dy)-115)<15;
            float a=Mathf.Max(-dy,dy*0.5f+dx*0.8660254f);
            float b=Mathf.Max(dy,-dy*0.5f+dx*0.8660254f);
            var color = stripe || Mathf.Abs(a-40)<5 || Mathf.Abs(b-40)<5 ? blue : ivory;
            // A narrow uneven edge matches the printed cards in the selector.
            float edge = Mathf.Min(width/2f-dx,height/2f-Mathf.Abs(dy));
            float grain = Mathf.PerlinNoise(x*0.32f,y*0.32f);
            color.a=(byte)(255*Mathf.Clamp01((edge+3*grain-2)*0.55f));
            pixels[y*width+x] = color;
        }
        texture.SetPixels32(pixels);
        texture.Apply();
        var size = source.sprite.bounds.size;
        image.sprite = Sprite.Create(texture,new Rect(0,0,width,height),new Vector2(0.5f,0.5f),width/size.x);
        obj.transform.position=origin.TransformPoint(source.sprite.bounds.center);
        obj.transform.localScale=Vector3.Scale(origin.localScale,new Vector3(0.88f,0.84f*size.y*width/(size.x*height),1));
        return obj;
    }
}

public class FranFlag : MonoBehaviour
{
    public GameObject icon;
    public void SelectHebrew() { Options.SetLanguage(7); }
    void OnEnable() { EventManager.OnChangeLanguage += Refresh; }
    void OnDisable() { EventManager.OnChangeLanguage -= Refresh; }
    void Refresh(int language) { if (icon) icon.SetActive(language == 7); }
}
