using System.Collections;
using UnityEngine;
using UnityEngine.UI;
using TMPro;
public static class GameplayTest {
 static bool started;
 public static void Apply(ConstrastSetup setup){
  if(started)return;
  started=true;
  setup.GotoMainMenu();
 }
 public static void Start(MainMenu menu){
  Application.runInBackground=true;
  menu.StartCoroutine(Open(menu));
 }
 static IEnumerator Open(MainMenu main){
  yield return new WaitForSecondsRealtime(3);
  var m=main.pauseMenuScript;
  main.mainMenu.SetActive(false);
  main.optionsMenu.SetActive(true);
  m.gameObject.SetActive(true);
  m.pauseMenuScreen.SetActive(true);
  m.ShowOptions();
  m.DisplayLanguageOptions();
  yield return new WaitForSecondsRealtime(1);
  var d=m.textLanguageDroppdown;
  Debug.Log("[PLAY] initial "+d.value+" voice "+m.audioLanguageDroppdown.value+" font "+d.captionText.font.name);
  if(d.value!=12){
   d.value=12;
   m.SetLanguageOptions();
   yield return new WaitForSecondsRealtime(1);
   Debug.Log("[PLAY] saved Hebrew");
   Application.Quit();
   yield break;
  }
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/persist.png");
  yield return new WaitForSecondsRealtime(1);
  m.gameObject.SetActive(false);
  main.optionsMenu.SetActive(false);
  main.DisplayMainMenu();
  yield return new WaitForSecondsRealtime(1);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/main.png");
  yield return new WaitForSecondsRealtime(1);
  UnityEngine.SceneManagement.SceneManager.LoadScene("BushalteStelle_Abend");
 }
 public static void Scene(AGGui gui){gui.StartCoroutine(Inspect(gui));}
 static IEnumerator Inspect(AGGui gui){
  yield return null;
  var t=AGGui.dialogText;
  Debug.Log("[PLAY] dialogue "+Describe(t));
  foreach(var b in gui.GetComponentsInChildren<AGButton>(true))if(b.text)Debug.Log("[PLAY] button "+Describe(b.text));
  foreach(var font in Resources.FindObjectsOfTypeAll<TMP_FontAsset>())Debug.Log("[PLAY] TMP "+font.name);
  string last="";
  int count=0;
  float end=Time.realtimeSinceStartup+32;
  while(Time.realtimeSinceStartup<end){
   yield return null;
   if(t.text==last)continue;
   last=t.text;
   if(last.Length==0)continue;
   Debug.Log("[PLAY] speech "+Describe(t)+" "+last);
   ScreenCapture.CaptureScreenshot(Application.dataPath+"/speech"+(++count)+".png");
  }
  Time.timeScale=0;
  var sample=ScriptableObject.CreateInstance<LocalisationObject>();sample.name="e_pr_gast_03a_LOR006";
  for(int frame=0;frame<8;frame++){t.text=HebrewRuntime.Speech(sample);yield return null;}
  yield return new WaitForSecondsRealtime(1);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/mixed.png");
  yield return new WaitForSecondsRealtime(1);t.text="";
  var actions=new System.Collections.Generic.List<StoryAction>();
  foreach(string key in new[]{"e_pr_auss_05a_TAN080","e_pr_auss_05a_TAN081"}){
   var entry=ScriptableObject.CreateInstance<LocalisationObject>();entry.name=key;
   var action=new GameObject(key).AddComponent<SpeakStoryAction>();
   action.localisationObject=entry;actions.Add(action);
  }
  gui.SendMessage("OnDisplayDialogOptions",actions);
  yield return new WaitForSecondsRealtime(2);
  foreach(var label in gui.GetComponentsInChildren<TextMeshProUGUI>())if(label.name=="Hebrew")Debug.Log("[PLAY] label "+label.fontSize+" "+label.rectTransform.rect+" "+label.transform.position);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/choices.png");
  yield return new WaitForSecondsRealtime(2);
  Debug.Log("[PLAY] done "+count);
  Application.Quit();
 }
 static string Describe(Text t){
  return t.name+" "+t.font.name+" "+t.fontSize+" "+t.fontStyle+" "+t.alignment+" "+t.rectTransform.rect+" fit="+t.resizeTextForBestFit+" "+t.verticalOverflow;
 }
}
