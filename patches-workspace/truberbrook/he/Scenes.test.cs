using UnityEngine;
using UnityEngine.UI;
using UnityEngine.SceneManagement;
using System.Collections;
using System.Collections.Generic;
using System.IO;
public class ScenesTest:MonoBehaviour {
 static bool started;
 static string folder;
 public static void Apply(ConstrastSetup setup){
  if(started)return;
  started=true;Application.runInBackground=true;setup.GotoMainMenu();
 }
 public static void Start(MainMenu menu){
  var obj=new GameObject("Scene audit");DontDestroyOnLoad(obj);
  folder=Application.dataPath+"/Scenes/";
  Directory.CreateDirectory(folder);
  var driver=obj.AddComponent<ScenesTest>();
  driver.StartCoroutine(driver.Review(menu));
  driver.StartCoroutine(driver.Watchdog());
 }
 float deadline;
 IEnumerator Watchdog(){
  while(Time.realtimeSinceStartup<deadline)yield return null;
  Debug.LogError("[SCENE] watchdog");Application.Quit();
 }
 static string PathOf(Transform t){
  string s="";while(t){s="/"+t.name+s;t=t.parent;}return s;
 }
 static IEnumerator Snap(string name){
  yield return new WaitForEndOfFrame();
  ScreenCapture.CaptureScreenshot(folder+name+".png");
  yield return new WaitForSecondsRealtime(.25f);
 }
 static bool Here(Component obj){return obj&&obj.gameObject.scene==SceneManager.GetActiveScene();}
 static IEnumerator Inspect(Renderer r,string label){
  var inactive=new List<GameObject>();
  for(var t=r.transform;t;t=t.parent)if(!t.gameObject.activeSelf)inactive.Add(t.gameObject);
  for(int i=inactive.Count-1;i>=0;i--)inactive[i].SetActive(true);
  yield return new WaitForSecondsRealtime(.35f);
  int old=r.gameObject.layer;r.gameObject.layer=30;
  var go=new GameObject("Close view");
  var cam=go.AddComponent<Camera>();
  cam.cullingMask=1<<30;cam.depth=999;
  cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=Color.gray;
  cam.orthographic=true;cam.nearClipPlane=.001f;
  var e=r.bounds.extents;
  var dir=e.x<e.z?Vector3.right:Vector3.forward;
  if(e.y<Mathf.Min(e.x,e.z))dir=Vector3.down;
  cam.orthographicSize=Mathf.Max(e.y,Mathf.Max(e.x,e.z)*.62f)*1.18f;
  for(int i=0;i<2;i++){
   cam.transform.position=r.bounds.center-dir*5;
   cam.transform.rotation=Quaternion.LookRotation(dir,dir.y==0?Vector3.up:Vector3.forward);
   yield return Snap(label+"-"+i);dir=-dir;
  }
  cam.enabled=false;Destroy(go);r.gameObject.layer=old;
  foreach(var o in inactive)if(o)o.SetActive(false);
 }
 IEnumerator Review(MainMenu main){
  deadline=Time.realtimeSinceStartup+120;
  yield return new WaitForSecondsRealtime(2);
  var m=main.pauseMenuScript;
  main.mainMenu.SetActive(false);main.optionsMenu.SetActive(true);m.gameObject.SetActive(true);
  m.pauseMenuScreen.SetActive(true);m.ShowOptions();m.DisplayLanguageOptions();
  m.textLanguageDroppdown.value=12;m.SetLanguageOptions();
  yield return new WaitForSecondsRealtime(1);
  if(!HebrewRuntime.Active){Debug.LogError("[SCENE] Hebrew off");Application.Quit();yield break;}
  string config=Application.dataPath+"/levels.txt";
  string levels=File.Exists(config)?File.ReadAllText(config):"7 18 19 42 45 5 6 8 41 3 4 13 49 69 62";
  foreach(string num in levels.Trim().Split(' ')){
   deadline=Time.realtimeSinceStartup+130;
   int index=int.Parse(num);
   Time.timeScale=1;Debug.Log("[SCENE] loading "+num);
   SceneManager.LoadScene(index);
   yield return null;yield return null;
   if(index==62){
    var player=Object.FindObjectOfType<CutsceneControlls>().videoPlayer;
    int last=-1;
    deadline=Time.realtimeSinceStartup+220;
    while(player&&Time.realtimeSinceStartup<deadline-1){
     var t=player.time;
     var cues=new double[]{18,26,34,38,42,46,50,57,67,71,75,79,83,87,92,98,104,114,125};
     if(last<18&&t>=cues[last+1]){last++;yield return Snap("credit-"+last);}
     if(last==18)break;yield return null;
    }
    continue;
   }
   yield return new WaitForSecondsRealtime(2);
   Debug.Log("[SCENE] "+num+" "+SceneManager.GetActiveScene().name+" he="+HebrewRuntime.Active);
   yield return Snap(num+"-world");
   foreach(var r in Resources.FindObjectsOfTypeAll<Renderer>()){
    if(!Here(r))continue;
    foreach(var mat in r.sharedMaterials)if(mat&&(mat.name.Contains("Schild")||mat.name.Contains("Ticket")||mat.name.Contains("Tafel")||mat.name.Contains("Ortsschild")||HebrewSign.Matches(mat))){
     Debug.Log("[MESH] "+num+" "+PathOf(r.transform)+" "+mat.name+" "+(mat.mainTexture?mat.mainTexture.name:"none")+" live="+r.gameObject.activeInHierarchy+" visible="+r.isVisible+" hook="+(r.GetComponent<HebrewSign>()!=null)+" "+r.bounds);
     if(r.GetComponent<HebrewSign>()&&(index==7||index==41||index==3))yield return Inspect(r,num+"-mesh-"+mat.name);
    }
   }
   var seen=new List<string>();
   foreach(var im in Resources.FindObjectsOfTypeAll<Image>()){
    if(!Here(im))continue;
    var lore=im.GetComponent<LocaLoreObject>();
    string key=lore&&lore.englishImage?lore.englishImage.name:im.sprite?im.sprite.name:"";
    if(!lore&&!key.StartsWith("tb_gb_page")&&key!="BildGross"&&!key.StartsWith("tresenschild")&&key!="tb_map_bg"&&key!="tb_composite_menu")continue;
    Debug.Log("[DOC] "+num+" "+key+" "+PathOf(im.transform)+" "+im.rectTransform.rect);
    if(seen.Contains(key))continue;seen.Add(key);
    var inactive=new List<GameObject>();
    for(var t=im.transform;t;t=t.parent)if(!t.gameObject.activeSelf)inactive.Add(t.gameObject);
    for(int i=inactive.Count-1;i>=0;i--)inactive[i].SetActive(true);
    yield return new WaitForSecondsRealtime(.5f);
    Debug.Log("[VIEW] "+key+" live="+im.isActiveAndEnabled+" alpha="+im.color.a+" sprite="+(im.sprite?im.sprite.name:"none")+" overlay="+(im.transform.Find("Kitor artwork")!=null));
    yield return Snap(num+"-"+key);
    foreach(var o in inactive)if(o)o.SetActive(false);
   }
  }
  Debug.Log("[SCENE] finished");
  Application.Quit();
 }
}
