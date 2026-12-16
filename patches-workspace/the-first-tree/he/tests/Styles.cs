using UnityEngine;
using UnityEngine.UI;
using UnityEngine.SceneManagement;
using System.Collections;
using System.IO;
public partial class RenderProbe {
 void Sample(Transform parent,string key,int row){
  Text original=null;
  foreach(var t in Resources.FindObjectsOfTypeAll<Text>())if(t.text==key){original=t;break;}
  if(original==null){Debug.LogError("Sample missing "+key);return;}
  var label=new GameObject(key,typeof(RectTransform),typeof(CanvasRenderer),typeof(Text)).GetComponent<Text>();
  label.rectTransform.SetParent(parent,false);
  label.rectTransform.sizeDelta=new Vector2(780,66);
  label.rectTransform.anchoredPosition=new Vector2(0,110-row*110);
  label.font=original.font;
  label.fontSize=36;
  label.alignment=TextAnchor.UpperCenter;
  label.color=Color.white;
  label.text=key;
  Debug.Log("Style sample "+key+" "+original.font.name);
 }
 IEnumerator Styles(){
  DontDestroyOnLoad(gameObject);
  var panel=new GameObject("Specimens",typeof(RectTransform),typeof(Canvas),typeof(Image));
  DontDestroyOnLoad(panel);
  var canvas=panel.GetComponent<Canvas>();
  canvas.renderMode=RenderMode.ScreenSpaceOverlay;canvas.sortingOrder=32000;
  panel.GetComponent<Image>().color=new Color(.05f,.15f,.17f,1);
  Sample(panel.transform,"PRESS ENTER TO START",0);
  Sample(panel.transform,"CONTINUE",1);
  SceneManager.LoadScene(7);
  yield return new WaitForSecondsRealtime(2f);
  Screen.SetResolution(1100,680,false);
  Sample(panel.transform,"Directed and written by",2);
  yield return new WaitForSecondsRealtime(9);
  TreeHebrew.Select(false);
  yield return new WaitForSecondsRealtime(.7f);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/style-en.png");
  yield return new WaitForSecondsRealtime(1.3f);
  TreeHebrew.Select(true);
  yield return new WaitForSecondsRealtime(1f);
  ScreenCapture.CaptureScreenshot(Application.dataPath+"/style-he.png");
  yield return new WaitForSecondsRealtime(1.3f);
  Application.Quit();
 }
}
