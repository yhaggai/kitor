using UnityEngine;
using UnityEngine.UI;
using System.Collections;
public class Probe:MonoBehaviour {
 public static void Boot(){new GameObject("TreeProbe").AddComponent<Probe>();}
 IEnumerator Start(){
  Debug.Log("TreeProbe "+Application.persistentDataPath);
  yield return new WaitForSecondsRealtime(4f);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/original.png");
  yield return new WaitForSecondsRealtime(1f);
  foreach(Text t in Resources.FindObjectsOfTypeAll<Text>()){
   if(t.text=="NEW GAME"){
    Debug.Log("TreeProbe label "+t.font.name+" "+t.fontSize);
    t.text="מִשְׂחָק חָדָשׁ";
   }
  }
  var sub=FindObjectOfType<settingsMenu>().GetComponent<Subtitles>();
  sub.enabled=true;
  Subtitles.loadFromXML("subtitles_he.xml");
  Subtitles.showByID("01_intro_01");
  Debug.Log("TreeProbe subtitle "+sub.GuiSkin.label.fontSize);
  yield return new WaitForSecondsRealtime(1.5f);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/native.png");
  yield return new WaitForSecondsRealtime(1f);
  Application.Quit();
 }
}
