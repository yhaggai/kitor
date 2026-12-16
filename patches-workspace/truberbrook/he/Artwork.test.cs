using UnityEngine;
using UnityEngine.UI;
using System.IO;
using System.Collections;
public static class ArtworkTest {
 static bool started;
 public static void Apply(ConstrastSetup setup){
  if(started)return;
  started=true;
  Application.runInBackground=true;
  setup.GotoMainMenu();
 }
 public static void Start(MainMenu menu){menu.StartCoroutine(Review(menu));}
 static IEnumerator Review(MainMenu main){
  yield return new WaitForSecondsRealtime(3);
  var m=main.pauseMenuScript;
  main.mainMenu.SetActive(false);
  main.optionsMenu.SetActive(true);
  m.gameObject.SetActive(true);
  m.pauseMenuScreen.SetActive(true);
  m.ShowOptions();
  m.DisplayLanguageOptions();
  m.textLanguageDroppdown.value=12;
  m.SetLanguageOptions();
  yield return new WaitForSecondsRealtime(1);
  m.gameObject.SetActive(false);
  main.optionsMenu.SetActive(false);
  main.DisplayMainMenu();
  yield return new WaitForSecondsRealtime(1);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/main-art.png");
  yield return new WaitForSecondsRealtime(1);
  var root=new GameObject("Proof",typeof(Canvas));
  var canvas=root.GetComponent<Canvas>();canvas.renderMode=RenderMode.ScreenSpaceOverlay;canvas.sortingOrder=20000;
  var paper=new GameObject("Fixture",typeof(RectTransform));
  var rect=(RectTransform)paper.transform;
  rect.SetParent(root.transform,false);rect.anchorMin=Vector2.zero;rect.anchorMax=Vector2.one;rect.offsetMin=rect.offsetMax=Vector2.zero;
  var image=paper.AddComponent<Image>();image.preserveAspect=true;
  paper.SetActive(false);
  var lore=paper.AddComponent<LocaLoreObject>();
  foreach(var file in Directory.GetFiles(Application.dataPath+"/ArtFixtures","*.png")){
   var tex=new Texture2D(2,2);
   tex.LoadImage(File.ReadAllBytes(file),true);
   tex.name=Path.GetFileNameWithoutExtension(file);
   if(tex.name=="Tafel"||tex.name.Contains("AlbedoTransparency")||tex.name=="Trueberbrook-Ortsschild"){
    var sample=new GameObject("Sample",typeof(RectTransform));
    var raw=sample.AddComponent<RawImage>();raw.transform.SetParent(root.transform,false);
    raw.rectTransform.sizeDelta=new Vector2(640,640f*tex.height/tex.width);
    raw.texture=HebrewSign.Merge(tex,HebrewArt.Load(tex.name));
    yield return new WaitForSecondsRealtime(.4f);
    ScreenCapture.CaptureScreenshot(Application.dataPath+"/proof-"+tex.name+".png");
    yield return new WaitForSecondsRealtime(.4f);
    Object.Destroy(raw.texture);Object.Destroy(sample);Object.Destroy(tex);continue;
   }
   var sprite=Sprite.Create(tex,new Rect(0,0,tex.width,tex.height),new Vector2(.5f,.5f),100,0,SpriteMeshType.FullRect);
   sprite.name=Path.GetFileNameWithoutExtension(file);
   lore.englishImage=sprite;
   paper.SetActive(true);
   yield return new WaitForSecondsRealtime(.35f);
   Debug.Log("[PROOF] "+sprite.name+" "+rect.childCount);
   ScreenCapture.CaptureScreenshot(Application.dataPath+"/proof-"+sprite.name+".png");
   yield return new WaitForSecondsRealtime(.35f);
   paper.SetActive(false);
   Object.Destroy(sprite);Object.Destroy(tex);
  }
  Object.Destroy(root);
  Debug.Log("[PROOF] intro");
  UnityEngine.SceneManagement.SceneManager.LoadScene("Maintitle");
 }
 public static void Film(CutsceneControlls s){s.StartCoroutine(CheckFilm(s));}
 static IEnumerator CheckFilm(CutsceneControlls s){
  float end=Time.realtimeSinceStartup+60;
  while(Time.realtimeSinceStartup<end&&s.videoPlayer.time<17.5)yield return null;
  Debug.Log("[PROOF] film "+s.videoPlayer.clip.name+" "+s.videoPlayer.time);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/film.png");
  yield return new WaitForSecondsRealtime(2);
  Application.Quit();
 }
}
