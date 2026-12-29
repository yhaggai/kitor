using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.SceneManagement;
using TMPro;
using AC;

public static partial class FourHebrew
{
    static bool started;
    static partial void AfterRegistration()
    {
        if (started) return;
        started = true;
        Application.runInBackground = true;
        var go = new GameObject("FourPreview");
        Object.DontDestroyOnLoad(go);
        go.AddComponent<FourPreview>();
    }
}

public class FourPreview : MonoBehaviour
{
    IEnumerator Capture(string id)
    {
        yield return new WaitForEndOfFrame();
        Debug.Log("HESTATE scale="+Time.timeScale+" focused="+Application.isFocused);
        var rt = RenderTexture.GetTemporary(Screen.width, Screen.height, 24);
        var prev = RenderTexture.active;
        var cams = Camera.allCameras;
        System.Array.Sort(cams,(a,b)=>a.depth.CompareTo(b.depth));
        var overlays = new System.Collections.Generic.List<Canvas>();
        foreach(var c in Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
            if(c.isRootCanvas && c.renderMode==RenderMode.ScreenSpaceOverlay && cams.Length>0) {
                overlays.Add(c); c.renderMode=RenderMode.ScreenSpaceCamera; c.worldCamera=cams[cams.Length-1]; c.planeDistance=1;
            }
        Canvas.ForceUpdateCanvases();
        foreach(var cam in cams){
            Debug.Log("HECAM "+cam.name+" "+cam.cullingMask);
            var old=cam.targetTexture;
            cam.targetTexture=rt; cam.Render(); cam.targetTexture=old;
        }
        RenderTexture.active=rt;
        var image=new Texture2D(rt.width,rt.height,TextureFormat.RGB24,false);
        image.ReadPixels(new Rect(0,0,rt.width,rt.height),0,0); image.Apply();
        RenderTexture.active=prev;
        RenderTexture.ReleaseTemporary(rt);
        foreach(var c in overlays)c.renderMode=RenderMode.ScreenSpaceOverlay;
        File.WriteAllBytes(Path.Combine(Application.dataPath, "../"+id+".png"),image.EncodeToPNG());
        Destroy(image);
        Debug.Log("HECHECK "+id+" "+UnityEngine.SceneManagement.SceneManager.GetActiveScene().name+" "+Options.GetLanguage());
        foreach(var label in Object.FindObjectsByType<TMP_Text>(FindObjectsSortMode.None))
            if(label.isActiveAndEnabled && !string.IsNullOrEmpty(label.text))
                Debug.Log("HELABEL "+label.name+" "+label.isRightToLeftText+" "+label.font.name+" "+label.text);
    }

    Speech Say(int id)
    {
        var mgr=KickStarter.runtimeLanguages;
        var text=mgr.GetTranslation(KickStarter.speechManager.GetLine(id).text,id,Options.GetLanguage(),AC_TextType.Speech);
        var speech=KickStarter.dialog.StartDialog(KickStarter.player,text,false,id,true);
        Debug.Log("HESAY "+id+" "+speech.FullText+" scrolling="+speech.CanScroll());
        return speech;
    }

    IEnumerator Start()
    {
        yield return new WaitForSecondsRealtime(6);
        yield return Capture("menu");
        yield return new WaitForSecondsRealtime(3);
        yield return Capture("main");
        int saved=Options.GetLanguage();
        try {
            Options.SetLanguage(2);
            yield return new WaitForSecondsRealtime(1);
            yield return Capture("other");
        } finally { Options.SetLanguage(saved); }
        yield return new WaitForSecondsRealtime(1);
        yield return Capture("restored");
        foreach(var menu in PlayerMenus.GetMenus()) if(menu.IsOn()) menu.TurnOff(false);
        KickStarter.sceneChanger.ChangeScene(21,false);
        yield return new WaitForSecondsRealtime(6);
        yield return Capture("town");
        foreach(var item in PlayerMenus.GetMenus()) Debug.Log("HEMENU "+item.title);
        if(System.Array.IndexOf(System.Environment.GetCommandLineArgs(),"-checkArtwork")>=0) {
            foreach(string title in new[]{"Pause","Credits","Loading","ToDoList"}) {
                foreach(var m in PlayerMenus.GetMenus()) if(m.title==title) {
                    m.TurnOn(false);
                    yield return new WaitForSecondsRealtime(1.2f);
                    yield return Capture(title);
                    m.TurnOff(false);
                }
            }
            Application.Quit();
            yield break;
        }
        var speech = Say(4605);
        yield return new WaitForSecondsRealtime(.12f);
        yield return Capture("first");
        yield return new WaitForSecondsRealtime(.24f);
        yield return Capture("subtitle");
        yield return new WaitForSecondsRealtime(2);
        Say(3917);
        yield return new WaitForSecondsRealtime(2);
        yield return Capture("wrapped");
        yield return new WaitForSecondsRealtime(.68f);
        yield return Capture("full");
        yield return new WaitForSecondsRealtime(3);
        Say(3596);
        yield return new WaitForSecondsRealtime(1.3f);
        yield return Capture("mixed");
        yield return new WaitForSecondsRealtime(3);
        Say(5298);
        yield return new WaitForSecondsRealtime(1.6f);
        yield return Capture("icon");
        yield return new WaitForSecondsRealtime(3);
        Say(4786);
        yield return new WaitForSecondsRealtime(.55f);
        yield return Capture("italic");
        int[] levels={19,20,11,18,22,24};
        int[] lines={4244,4458,3714,4083,4806,4877};
        for(int i=0;i<levels.Length;i++) {
            KickStarter.sceneChanger.ChangeScene(levels[i],false);
            yield return new WaitForSecondsRealtime(5);
            if(!KickStarter.player) continue;
            var entrances=Object.FindObjectsByType<PlayerStart>(FindObjectsSortMode.InstanceID);
            if(entrances.Length>0) {
                KickStarter.player.Teleport(entrances[0].transform.position);
                yield return new WaitForSecondsRealtime(1);
            }
            Say(lines[i]);
            yield return new WaitForSecondsRealtime(i==3?2.1f:1.05f);
            yield return Capture("scene"+levels[i]);
        }
        Application.Quit();
    }
}
