using System.Collections;
using UnityEngine;
using UnityEngine.UI;
using TMPro;
public static class LanguageTest {
 static bool started;
 static bool Match(Texture t){return t&&(t.name=="tb_composite_menu"||t.name=="menu_background");}
 public static void Apply(ConstrastSetup setup){
  if(started)return;
  started=true;
  Application.runInBackground=true;
  Debug.Log("[TEST] contrast");
  setup.GotoMainMenu();
 }
 public static void Start(MainMenu menu){
  Debug.Log("[TEST] menu "+menu.name);
  foreach(var im in Resources.FindObjectsOfTypeAll<Image>())if(im.sprite&&Match(im.sprite.texture))Debug.Log("[ART] Image "+im.name+" "+im.sprite.name+" "+im.sprite.rect);
  foreach(var raw in Resources.FindObjectsOfTypeAll<RawImage>())if(Match(raw.texture))Debug.Log("[ART] Raw "+raw.name+" "+raw.texture.name);
  foreach(var renderer in Resources.FindObjectsOfTypeAll<Renderer>())foreach(var mat in renderer.sharedMaterials)if(mat&&mat.HasProperty("_MainTex")&&Match(mat.mainTexture))Debug.Log("[ART] Renderer "+renderer.name+" "+mat.mainTexture.name);
  menu.StartCoroutine(Check(menu));
 }
 static void Dump(PauseMenuScript m,string phase){
  var d=m.textLanguageDroppdown;
  Debug.Log("[TEST] "+phase+" "+d.value+" / "+d.options.Count+" voice="+m.audioLanguageDroppdown.value+" active="+m.languageOptionsMenu.activeInHierarchy);
  foreach(var item in m.languageOptionsMenu.GetComponentsInChildren<LocaText>(true)){
   var text=item.GetComponent<Text>();
   var tmp=item.GetComponent<TextMeshProUGUI>();
   if(text)Debug.Log("[TEST] legacy "+text.font.name+" "+item.englishText+" -> "+text.text);
   if(tmp)Debug.Log("[TEST] TMP "+tmp.font.name+" "+item.englishText+" -> "+tmp.text);
  }
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/"+phase+".png");
 }
 static IEnumerator Check(MainMenu main){
  yield return new WaitForSecondsRealtime(4);
  var m=main.pauseMenuScript;
  main.mainMenu.SetActive(false);
  main.optionsMenu.SetActive(true);
  m.gameObject.SetActive(true);
  m.pauseMenuScreen.SetActive(true);
  m.ShowOptions();
  yield return new WaitForSecondsRealtime(1);
  m.DisplayLanguageOptions();
  yield return new WaitForSecondsRealtime(1);
  Dump(m,"before");
  yield return new WaitForSecondsRealtime(1);
  var d=m.textLanguageDroppdown;
  if(d.options.Count!=14||d.options[12].text!="Hebrew (with niqqud)"||d.options[13].text!="Hebrew (without niqqud)"){Debug.LogError("[TEST] picker mismatch");yield break;}
  d.value=12;
  m.SetLanguageOptions();
  yield return new WaitForSecondsRealtime(1);
  m.DisplayLanguageOptions();
  yield return new WaitForSecondsRealtime(1);
  Dump(m,"hebrew");
  yield return new WaitForSecondsRealtime(1);
  d.value=0;
  m.SetLanguageOptions();
  yield return new WaitForSecondsRealtime(1);
  m.DisplayLanguageOptions();
  yield return new WaitForSecondsRealtime(1);
  Dump(m,"english");
  yield return new WaitForSecondsRealtime(2);
  Debug.Log("[TEST] end");
  Application.Quit();
 }
}
