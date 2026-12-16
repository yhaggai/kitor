using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using UnityEngine.UI;

public static class HebrewRuntime {
 public static void Attach(AGGui gui){ArtScan();gui.StartCoroutine(HebrewLabel.Install(gui));}
 const string Setting="Kitor.Truberbrook.Hebrew";
 const int Index=12;
 static int selected=Mathf.Clamp(PlayerPrefs.GetInt(Setting,0),0,2);
 static Dictionary<string,string> lines;
 public static bool Active {get{return selected>0 && LanguageManager.text_language==Language.english;}}
 public static void ArtScan(){HebrewArt.Scan();}
 public static void Lore(LocaLoreObject item){HebrewArt.Watch(item.GetComponent<Image>());}
 public static void Intro(CutsceneControlls scene){if(scene.videoPlayer&&scene.videoPlayer.clip&&scene.videoPlayer.clip.name.StartsWith("Intro_Complete"))scene.gameObject.AddComponent<HebrewCredits>().player=scene.videoPlayer;}
 public static void Prepare(PauseMenuScript menu){
  var list=menu.textLanguageDroppdown;
  if(list.options.Count==Index){
   list.options.Add(new Dropdown.OptionData("Hebrew (with niqqud)"));
   list.options.Add(new Dropdown.OptionData("Hebrew (without niqqud)"));
  }
  Debug.Log("[HE] text options "+list.options.Count);
 }
 public static int Current(){return Active?Index+selected-1:0;}
 public static void Select(PauseMenuScript menu){
  int value=menu.textLanguageDroppdown.value;
  selected=value==Index?1:value==Index+1?2:0;
  if(selected>0)LanguageManager.text_language=Language.english;
  Debug.Log("[HE] selected "+selected);
 }
 public static void Save(){
  PlayerPrefs.SetInt(Setting,Active?selected:0);
  PlayerPrefs.Save();
 }
 static string Lookup(string key,string fallback){
  if(!Active)return fallback;
  if(lines==null){
   var table=new Dictionary<string,string>();
   using(var input=new BinaryReader(File.OpenRead(Path.Combine(Application.dataPath,"Resources/Data/TruberHE.bin")))){
    int count=input.ReadInt32();
    for(int i=0;i<count;i++)table.Add(input.ReadString(),input.ReadString());
   }
   lines=table;
   Debug.Log("[HE] loaded "+lines.Count);
  }
  string value;
  if(selected==2&&lines.TryGetValue("plain:"+key,out value))return value;
  if(lines.TryGetValue(key,out value))return value;
  if(!String.IsNullOrEmpty(fallback))Debug.LogWarning("[HE] missing "+key);
  return fallback;
 }
 public static string Label(LocaText item){
  if(Active)HebrewLabel.Menu(item.GetComponent<Text>());
  return Lookup("u"+item.englishText,item.englishText);
 }
 public static void Slot(SaveSlotButton slot){if(Active)HebrewLabel.Menu(slot.buttonText);}
 public static string Speech(LocalisationObject item){return Lookup("s"+item.name,item.english_text);}
 public static string Choice(LocalisationObject item){return Lookup("c"+item.name,item.english_preview_text);}
 public static string Empty(SaveSlotButton slot){return Lookup("e",slot.emptyString_en);}
}

public class HebrewLabel : BaseMeshEffect {
 Text source;
 TMPro.TextMeshProUGUI label;
 public static System.Collections.IEnumerator Install(AGGui gui){
  yield return null;
  foreach(var font in Resources.FindObjectsOfTypeAll<TMPro.TMP_FontAsset>()){
   if(font.name!="AlegreyaSans-Bold-Ultimate_DF16")continue;
   Add(AGGui.dialogText,font,false);
   foreach(var button in gui.GetComponentsInChildren<AGButton>(true))if(button.text)Add(button.text,font,true);
   yield break;
  }
  Debug.LogError("[HE] Missing dialogue atlas");
 }
 static TMPro.TMP_FontAsset cached;
 public static void Menu(Text t){
  if(!t||t.GetComponent<HebrewLabel>())return;
  if(!cached)foreach(var f in Resources.FindObjectsOfTypeAll<TMPro.TMP_FontAsset>())if(f.name=="AlegreyaSans-Bold-Ultimate_DF16"){cached=f;break;}
  if(cached)Add(t,cached,false);
 }
 static void Add(Text t,TMPro.TMP_FontAsset font,bool choice){
  if(!t||t.GetComponent<HebrewLabel>())return;
  var mirror=t.gameObject.AddComponent<HebrewLabel>();
  mirror.source=t;
  mirror.atlas=font;mirror.right=choice;
 }
 TMPro.TMP_FontAsset atlas;
 bool right;
 void CreateLabel(){
  var t=source;
  var obj=new GameObject("Hebrew",typeof(RectTransform));
  var rect=(RectTransform)obj.transform;
  rect.SetParent(t.transform,false);
  rect.anchorMin=Vector2.zero;rect.anchorMax=Vector2.one;
  var l=label=obj.AddComponent<TMPro.TextMeshProUGUI>();
  rect.offsetMin=Vector2.zero;rect.offsetMax=right?new Vector2(-44,0):Vector2.zero;
  l.font=atlas;l.raycastTarget=false;l.enableWordWrapping=false;
  l.alignment=right?TMPro.TextAlignmentOptions.MidlineRight:TMPro.TextAlignmentOptions.Center;
  l.fontSize=t.fontSize;l.enableAutoSizing=true;l.fontSizeMin=18;l.fontSizeMax=t.fontSize;
 }
 bool Hebrew(){
  if(!source||!source.enabled)return false;
  foreach(char c in source.text)if(c>=0xe000&&c<=0xf8ff)return true;
  return false;
 }
 public override void ModifyMesh(VertexHelper helper){if(Hebrew())helper.Clear();}
 bool initialized;
 void LateUpdate(){
  if(!label){if(!Hebrew())return;CreateLabel();}
  label.enabled=Hebrew();
  if(!label.enabled)return;
  if(!initialized){initialized=true;label.outlineWidth=0.12f;label.outlineColor=Color.black;}
  label.color=source.color;
  if(label.text!=source.text)label.text=source.text;
 }
}

public class HebrewArt:MonoBehaviour {
 static readonly Dictionary<string,long> offsets=new Dictionary<string,long>();
 static string path;
 static void Index(){
  if(path!=null)return;
  path=Path.Combine(Application.dataPath,"Resources/Data/TruberArt.bin");
  if(!File.Exists(path))return;
  using(var reader=new BinaryReader(File.OpenRead(path))){
   while(reader.BaseStream.Position<reader.BaseStream.Length){
    string name=reader.ReadString();
    offsets.Add(name,reader.BaseStream.Position);
    int size=reader.ReadInt32();
    reader.BaseStream.Position+=size;
   }
  }
 }
 public static Texture2D Load(string key){
  Index();
  long offset;
  if(!offsets.TryGetValue(key,out offset))return null;
  using(var reader=new BinaryReader(File.OpenRead(path))){
   reader.BaseStream.Position=offset;
   var image=new Texture2D(2,2,TextureFormat.RGBA32,false);
   if(!image.LoadImage(reader.ReadBytes(reader.ReadInt32()),true)){Destroy(image);return null;}
   image.name="HE-"+key;
   image.wrapMode=TextureWrapMode.Clamp;
   Debug.Log("[ART] loaded "+key);
   return image;
  }
 }
 public static void Scan(){
  Index();
  foreach(var item in Resources.FindObjectsOfTypeAll<Image>())if(item.sprite&&offsets.ContainsKey(item.sprite.name))Watch(item);
  foreach(var item in Resources.FindObjectsOfTypeAll<RawImage>())if(item.texture&&offsets.ContainsKey(item.texture.name))Watch(item);
  foreach(var r in Resources.FindObjectsOfTypeAll<Renderer>()){
   if(!r.gameObject.scene.IsValid()||r.GetComponent<HebrewSign>())continue;
   foreach(var mat in r.sharedMaterials)if(HebrewSign.Matches(mat)){
    r.gameObject.AddComponent<HebrewSign>().target=r;break;
   }
  }
 }
 public static void Watch(MaskableGraphic item){
  if(item&&item.gameObject.scene.IsValid()&&!item.GetComponent<HebrewArt>())item.gameObject.AddComponent<HebrewArt>().source=item;
 }
 MaskableGraphic source;
 MaskableGraphic layer;
 Texture2D texture;
 Sprite sprite;
 string last;
 void LateUpdate(){
  if(!source)return;
  var im=source as Image;
  var raw=source as RawImage;
  string key=im&&im.sprite?im.sprite.name:raw&&raw.texture?raw.texture.name:null;
  if(!HebrewRuntime.Active||!keyValid(key)||!source.enabled){
   if(layer)layer.enabled=false;
   return;
  }
  if(last!=key){
   Clear();
   texture=Load(key);
   if(!texture)return;
   last=key;
   var obj=new GameObject("Kitor artwork",typeof(RectTransform));
   var rt=(RectTransform)obj.transform;
   rt.SetParent(source.transform,false);
   rt.SetAsFirstSibling();
   if(im){
    var img=obj.AddComponent<Image>();
    sprite=Sprite.Create(texture,new Rect(0,0,texture.width,texture.height),new Vector2(.5f,.5f),100,0,SpriteMeshType.FullRect);
    img.sprite=sprite;img.preserveAspect=im.preserveAspect;layer=img;
   }else{
    var child=obj.AddComponent<RawImage>();child.texture=texture;child.uvRect=raw.uvRect;layer=child;
   }
   rt.anchorMin=Vector2.zero;rt.anchorMax=Vector2.one;rt.offsetMin=rt.offsetMax=Vector2.zero;
   layer.raycastTarget=false;
  }
  layer.enabled=true;layer.color=source.color;
 }
 static bool keyValid(string key){Index();return key!=null&&offsets.ContainsKey(key);}
 void Clear(){
  if(layer)Destroy(layer.gameObject);
  if(sprite)Destroy(sprite);
  if(texture)Destroy(texture);
  last=null;
 }
 void OnDestroy(){Clear();}
}
public class HebrewSign:MonoBehaviour {
 public Renderer target;
 public static bool Matches(Material mat){
  if(!mat||!mat.HasProperty("_MainTex")||!mat.mainTexture)return false;
  string n=mat.mainTexture.name;
  return n=="Trueberbrook-Ortsschild"||n=="Tafel"||n=="TheropodSchild2_Schild_Holz_AlbedoTransparency"||n=="Ticket_V01_DefaultMaterial_AlbedoTransparency";
 }
 readonly Dictionary<Material,Material> originals=new Dictionary<Material,Material>();
 bool applied;
 public static Texture Merge(Texture src,Texture2D layer){
  if(src.name=="Trueberbrook-Ortsschild")return layer;
  var result=new RenderTexture(layer.width,layer.height,0,RenderTextureFormat.ARGB32);
  result.useMipMap=true;result.autoGenerateMips=true;
  result.wrapMode=src.wrapMode;
  var prev=RenderTexture.active;
  GL.PushMatrix();
  try{
   Graphics.Blit(src,result);
   RenderTexture.active=result;
   GL.LoadPixelMatrix(0,result.width,result.height,0);
   Graphics.DrawTexture(new Rect(0,0,result.width,result.height),layer);
  }finally{
   GL.PopMatrix();RenderTexture.active=prev;Destroy(layer);
  }
  return result;
 }
 void LateUpdate(){
  if(!target||HebrewRuntime.Active==applied)return;
  if(!HebrewRuntime.Active){Restore();return;}
  applied=true;
  var materials=target.sharedMaterials;
  for(int i=0;i<materials.Length;i++){
   var mat=materials[i];
   if(!Matches(mat))continue;
   var layer=HebrewArt.Load(mat.mainTexture.name);
   if(!layer)continue;
   var clone=new Material(mat);clone.mainTexture=Merge(mat.mainTexture,layer);
   originals.Add(clone,mat);materials[i]=clone;
  }
  if(originals.Count>0)target.sharedMaterials=materials;
 }
 void Restore(){
  if(target&&originals.Count>0){
   var materials=target.sharedMaterials;
   for(int i=0;i<materials.Length;i++){
    Material old;
    if(materials[i]&&originals.TryGetValue(materials[i],out old))materials[i]=old;
   }
   target.sharedMaterials=materials;
  }
  foreach(var mat in originals.Keys)if(mat){Destroy(mat.mainTexture);Destroy(mat);}
  originals.Clear();applied=false;
 }
 void OnDestroy(){Restore();}
}
public class HebrewCredits:MonoBehaviour {
 public UnityEngine.Video.VideoPlayer player;
 static readonly float[] start={16,24,32,37,41,45,49,54,66,70,74,78,82,86,90,96,101,113,124};
 static readonly float[] end={21,28,36,40,44,48,52,65,69,73,77,81,85,89,95,100,108,117,130};
 int current=-1;
 Texture2D label;
 void Update(){
  int next=-1;
  if(HebrewRuntime.Active&&player&&player.isPlaying){
   double now=player.time;
   for(int i=0;i<start.Length;i++)if(now>=start[i]&&now<end[i])next=i;
  }
  if(next==current)return;
  if(label)Destroy(label);
  current=next;label=next<0?null:HebrewArt.Load("credit"+next);
 }
 void OnGUI(){
  if(!label||!HebrewRuntime.Active)return;
  float width=Mathf.Min(Screen.width*.45f,Screen.height*.8f);
  GUI.DrawTexture(new Rect(Screen.width*.02f,Screen.height*.86f,width,width*118/1080),label);
 }
 void OnDestroy(){if(label)Destroy(label);}
}
