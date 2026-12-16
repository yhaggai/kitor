using UnityEngine;
using UnityEngine.UI;
using System.Collections;
public partial class RenderProbe:MonoBehaviour {
 public static void Boot(){if(FindObjectOfType<RenderProbe>()!=null)return;new GameObject("RenderProbe").AddComponent<RenderProbe>();}
 IEnumerator Start(){
  yield return new WaitForSecondsRealtime(4f);
  if(Has("-styles")){yield return Styles();yield break;}
  if(Has("-windowTest")){Screen.SetResolution(1000,640,false);yield return new WaitForSecondsRealtime(120f);Application.Quit();yield break;}
  if(Has("-gameplay")||Has("-saveEnglish")||Has("-checkEnglish")){yield return Play();yield break;}
  var menu=FindObjectOfType<settingsMenu>();
  var sub=menu.GetComponent<Subtitles>();
  sub.enabled=true;
  foreach(Text t in FindObjectsOfType<Text>())Debug.Log("TreeProbe "+t.text+" font "+t.font.name+" "+t.fontSize+" "+t.rectTransform.rect);
  Subtitles.showByID("01_intro_01");
  Debug.Log("TreeProbe " + sub.GetInstanceID()+" instance "+(Subtitles.instance==null ? "null" : Subtitles.instance.GetInstanceID().ToString())+" enabled "+sub.enabled+" time "+Time.time);
  yield return new WaitForSecondsRealtime(1.3f);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/short.png");
  yield return new WaitForSecondsRealtime(1.5f);
  TreeHebrew.Select(false);
  yield return new WaitForSecondsRealtime(.6f);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/english.png");
  yield return new WaitForSecondsRealtime(1.5f);
  TreeHebrew.Select(true);
  Subtitles.showByID("01_item1_03");
  yield return new WaitForSecondsRealtime(1.4f);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/long.png");
  yield return new WaitForSecondsRealtime(1.5f);
  Application.Quit();
 }
}
