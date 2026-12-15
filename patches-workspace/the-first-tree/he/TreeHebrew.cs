using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.SceneManagement;

public class TreeHebrew:MonoBehaviour {
 static TreeHebrew current;
 static string folder;
 static Dictionary<string,string> labels=new Dictionary<string,string>();
 static Dictionary<string,string[]> dialogue=new Dictionary<string,string[]>();
 static Dictionary<string,Texture2D> textures=new Dictionary<string,Texture2D>();
 const string Pref="Kitor.Tree.Hebrew";
 public static bool Active;
 public static void Boot(){
  if(current!=null)return;
  folder=Path.Combine(Application.streamingAssetsPath,"TreeHE");
  if(!File.Exists(Path.Combine(folder,"labels.tsv")))return;
  foreach(var line in File.ReadAllLines(Path.Combine(folder,"labels.tsv"))){
   var a=line.Split('\t');
   if(a[0]=="U")labels[Encoding.UTF8.GetString(Convert.FromBase64String(a[2]))]=a[1];
   else dialogue[a[1]]=a;
  }
  Active=PlayerPrefs.GetInt(Pref,1)==1;
  current=new GameObject("TreeHebrew").AddComponent<TreeHebrew>();
  DontDestroyOnLoad(current.gameObject);
  Debug.Log("TreeHE boot "+Active);
 }
 public static Texture2D Texture(string name){
  Texture2D t;
  if(textures.TryGetValue(name,out t)&&t!=null)return t;
  t=new Texture2D(2,2,TextureFormat.RGBA32,true);
  t.wrapMode=TextureWrapMode.Clamp;
  if(!t.LoadImage(File.ReadAllBytes(Path.Combine(folder,name+".png")),true))throw new IOException(name);
  textures[name]=t;
  return t;
 }
 public static string Label(string text){
  string name;
  return text!=null&&labels.TryGetValue(text.Trim(),out name)?name:null;
 }
 public static void Select(bool value){
  Active=value;
  PlayerPrefs.SetInt(Pref,value?1:0);
  PlayerPrefs.Save();
  if(current!=null){current.cues.Clear();current.nextScan=0;}
  Debug.Log("TreeHE language "+value);
 }
 float nextScan;
 void Update(){
  if(Input.GetKeyDown(KeyCode.F8))Select(!Active);
  if(Active && Time.realtimeSinceStartup>=nextScan){
   nextScan=Time.realtimeSinceStartup+.35f;
   foreach(Text t in FindObjectsOfType<Text>()){
    if(Label(t.text)==null || t.GetComponent<TreeLabel>()!=null)continue;
    var field=t.GetComponentInParent<InputField>();
    if(field==null||field.placeholder==t)t.gameObject.AddComponent<TreeLabel>();
   }
  }
  for(int i=cues.Count-1;i>=0;i--){
   Cue c=cues[i];
   if(Time.time<=c.end+.5f && c.scene==SceneManager.GetActiveScene().buildIndex)continue;
   cues.RemoveAt(i);
   Texture2D texture;
   if(textures.TryGetValue(c.id,out texture) && !cues.Exists(x=>x.id==c.id)){
    textures.Remove(c.id);
    Destroy(texture);
   }
  }
 }
 class Cue {public string id; public float start,end;public Color color;public int scene;}
 List<Cue> cues=new List<Cue>();
 public static bool Show(string id){
  string[] row;
  if(current==null||!Active||!dialogue.TryGetValue(id,out row))return false;
  current.cues.Add(new Cue{id=id,start=Time.time,end=Time.time+float.Parse(row[2],CultureInfo.InvariantCulture),
    color=row[3]=="rachel"?new Color(1,.87f,.42f):Color.white,scene=SceneManager.GetActiveScene().buildIndex});
  return true;
 }
 static int painted=-1;
 public static void Paint(Subtitles source){
  if(current==null||!Active||Event.current.type!=EventType.Repaint)return;
  if(painted==Time.frameCount)return;
  painted=Time.frameCount;
  float bottom=Screen.height*.88f;
  Color old=GUI.color;
  for(int i=current.cues.Count-1;i>=0;i--){
   Cue cue=current.cues[i];
   if(cue.scene!=SceneManager.GetActiveScene().buildIndex)continue;
   var tex=Texture(cue.id);
   float scale=Mathf.Min(Screen.width*.83f/tex.width,Screen.height*.028f/60,Screen.height*.63f/tex.height);
   float w=tex.width*scale,h=tex.height*scale;
   var rect=new Rect((Screen.width-w)/2,bottom-h,w,h);
   Color color=cue.color;
   color.a=Mathf.Clamp01(Mathf.Min((Time.time-cue.start)/Mathf.Max(.01f,source.fadeInTime),(cue.end+source.fadeOutTime-Time.time)/Mathf.Max(.01f,source.fadeOutTime)));
   GUI.color=new Color(0,0,0,.66f*color.a);
   GUI.DrawTexture(rect,Texture2D.whiteTexture);
   GUI.color=color;
   GUI.DrawTexture(rect,tex);
   bottom-=h+3;
  }
  GUI.color=old;
 }
 void OnGUI(){
  if(SceneManager.GetActiveScene().buildIndex!=0)return;
  float h=Mathf.Max(32,Screen.height*.046f),w=h*4.6f;
  var rect=new Rect(Screen.width-w-16,Screen.height*.055f,w,h);
  if(Event.current.type==EventType.MouseDown && Event.current.button==0 && rect.Contains(Event.current.mousePosition)){Select(!Active);Event.current.Use();}
  GUI.Box(rect,GUIContent.none);
  GUI.DrawTexture(rect,Texture(Label(Active?"@en":"@he")),ScaleMode.ScaleToFit);
 }
}
public class TreeLabel:BaseMeshEffect {
 [SerializeField] RawImage image;
 Text text;
 string last;
 public override void ModifyMesh(VertexHelper vh){
  if(IsActive()&&image!=null&&image.enabled)vh.Clear();
 }
 protected override void OnEnable(){
  base.OnEnable();
  text=GetComponent<Text>();
  if(image==null){
   var go=new GameObject("Hebrew",typeof(RectTransform),typeof(CanvasRenderer),typeof(RawImage));
   image=go.GetComponent<RawImage>();
   image.raycastTarget=false;
   image.rectTransform.SetParent(text.rectTransform,false);
  }
  last=null;
  LateUpdate();
 }
 void LateUpdate(){
  string key=TreeHebrew.Active&&text.enabled?TreeHebrew.Label(text.text):null;
  if(last!=key||image.enabled!=(key!=null)){
   last=key; image.enabled=key!=null;
   if(key!=null)image.texture=TreeHebrew.Texture(key);
   text.SetVerticesDirty();
  }
  if(key==null)return;
  image.color=text.color;
  var r=text.rectTransform.rect;
  var t=image.texture;
  float scale=Mathf.Min(text.fontSize*1.12f/60,Mathf.Max(1,r.width)/t.width);
  if(text.verticalOverflow==VerticalWrapMode.Truncate && r.height>0)scale=Mathf.Min(scale,r.height*1.18f/t.height);
  var rt=image.rectTransform;
  var pivot=new Vector2(((int)text.alignment%3)*.5f,1-((int)text.alignment/3)*.5f);
  rt.anchorMin=rt.anchorMax=rt.pivot=pivot;
  float lift=pivot.y==1f?15f:(pivot.y==.5f?-4f:-23f);
  if(text.font!=null&&text.font.name=="ACaslonPro-Italic")lift+=12f;
  rt.anchoredPosition=new Vector2(0,scale*lift);
  rt.sizeDelta=new Vector2(t.width*scale,t.height*scale);
 }
}
