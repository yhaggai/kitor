using System.Collections;
using AC;
using UnityEngine;
using TMPro;

public static partial class FranHebrew
{
    static partial void AfterRegistration()
    {
        var obj = new GameObject("Fran Hebrew menu probe");
        Object.DontDestroyOnLoad(obj);
        obj.AddComponent<MenuProbe>();
    }
}

public class MenuProbe : MonoBehaviour
{
    IEnumerator Start()
    {
        Application.runInBackground = true;
        Application.targetFrameRate = 30;
        for (int i=0; i<90; i++)
        {
            yield return new WaitForSecondsRealtime(1);
            if (Options.optionsData == null || i < 8) continue;
            Screen.SetResolution(1280,720,false);
            yield return new WaitForSecondsRealtime(2);
            var picker = Object.FindObjectOfType<MenuSideChoices>();
            if (!picker || picker.options.Count != 7)
            {
                Debug.LogError("FranProbe startup selection missing");
                Application.Quit();
                yield break;
            }
            int previous = Options.GetLanguage();
            if (System.Array.IndexOf(System.Environment.GetCommandLineArgs(), "-fran-title-test")>=0)
            {
                GameObject.Find("LeftSelect").GetComponent<Interaction>().Interact();
                yield return new WaitForSecondsRealtime(1);
                if(Options.GetLanguage()==7)
                {
                    GameObject.Find("AcceptSettings").GetComponent<Interaction>().Interact();
                    for(int step=1;step<=5;step++)
                    {
                        if(step==3 && UnityEngine.SceneManagement.SceneManager.GetActiveScene().name=="Warnings" &&
                           System.Array.IndexOf(System.Environment.GetCommandLineArgs(), "-fran-assets-test")>=0)
                            UnityEngine.SceneManagement.SceneManager.LoadScene("mainmenu");
                        yield return new WaitForSecondsRealtime(4);
                        foreach(var slot in Object.FindObjectsOfType<TranslateableSprite>())
                        {
                            var image=slot.GetComponent<UnityEngine.UI.Image>();
                            var sr=slot.GetComponent<SpriteRenderer>();
                            var sprite=image ? image.sprite : sr ? sr.sprite : null;
                            Debug.Log("FranAsset "+slot.translations.name+" sprite="+(sprite ? sprite.name : "-")+" layer="+(slot.transform.Find("__FranReadingLayer")!=null));
                        }
                        Debug.Log("FranTitle " + step + " " + UnityEngine.SceneManagement.SceneManager.GetActiveScene().name + " lang=" + Options.GetLanguage());
                        foreach(var label in Object.FindObjectsOfType<TMP_Text>())
                            if(label.text.Length>0) Debug.Log("FranTitleText "+label.name+" rtl="+label.isRightToLeftText+" overflow="+label.isTextOverflowing+" "+label.text);
                        ScreenCapture.CaptureScreenshot("title-"+step+".png");
                    }
                    yield return new WaitForSecondsRealtime(1);
                }
            }
            else
            foreach (int index in new int[] {6,7,6})
            {
                if(index==7) GameObject.Find("LeftSelect").GetComponent<Interaction>().Interact();
                else if(Options.GetLanguage()==7) GameObject.Find("RightSelect").GetComponent<Interaction>().Interact();
                yield return new WaitForSecondsRealtime(1);
                if (Options.GetLanguage()!=index || picker.value!=FranHebrew.ToChoice(index)) Debug.LogError("FranProbe wrong selection");
                Debug.Log("FranPicker expected="+index+" actual="+Options.GetLanguage()+" value="+picker.value+" text="+picker.GetComponent<TMP_Text>().text);
                ScreenCapture.CaptureScreenshot("launch-" + index + ".png");
                if(index==7 && ThoughtsText.instance)
                {
                    yield return new WaitForSecondsRealtime(0.3f);
                    bool clock=System.Array.IndexOf(System.Environment.GetCommandLineArgs(),"-fran-clock-test")>=0;
                    string line=KickStarter.runtimeLanguages.GetTranslation("Thought",clock?6126:1237,index);
                    var label=ThoughtsText.instance.GetComponent<TextMeshProUGUI>();
                    ThoughtsText.instance.AnimateText(line);
                    bool captured=false;
                    for (int frame=0; frame<600; frame++)
                    {
                        yield return null;
                        if(!captured && label.text.Length>=line.Length/2)
                        {
                            ScreenCapture.CaptureScreenshot((clock?"clock-":"curtain-")+"half.png");
                            captured=true;
                        }
                        if(label.text.Length>=line.Length)
                        {
                            yield return new WaitForSecondsRealtime(0.1f);
                            Debug.Log("FranThought rect="+label.rectTransform.rect+" bounds="+label.textBounds+" size="+label.fontSize+" RTL="+label.isRightToLeftText+" lines="+label.textInfo.lineCount+" overflow="+label.isTextOverflowing+" text="+label.text);
                            ScreenCapture.CaptureScreenshot((clock?"clock-":"curtain-")+"final.png");
                            break;
                        }
                    }
                }
                yield return new WaitForSecondsRealtime(1);
            }
            if (Options.GetLanguage()!=previous) Options.SetLanguage(previous);
            Debug.Log("FranProbe finished");
            Application.Quit();
            yield break;
        }
        Debug.LogError("FranProbe timed out");
        Application.Quit();
    }
}
