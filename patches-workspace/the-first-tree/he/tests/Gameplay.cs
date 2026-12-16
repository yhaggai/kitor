using UnityEngine;
using UnityEngine.UI;
using UnityEngine.SceneManagement;
using System.Collections;
using System;
public partial class RenderProbe {
 public static void LogCue(string id){Debug.Log("Lab cue "+id+" at "+Time.time);}
 Rigidbody fox;
 void FixedUpdate(){if(fox!=null)fox.MovePosition(fox.position+fox.transform.forward*(Time.fixedDeltaTime*4f));}
 static bool Has(string arg){return Array.IndexOf(Environment.GetCommandLineArgs(),arg)>=0;}
 IEnumerator Play(){
  DontDestroyOnLoad(gameObject);
  Debug.Log("Lab language on launch "+TreeHebrew.Active);
  var menu=FindObjectOfType<settingsMenu>();
  foreach(var dropdown in Resources.FindObjectsOfTypeAll<Dropdown>()){
   if(dropdown.options.Count<20)foreach(var option in dropdown.options)Debug.Log("Lab choice "+dropdown.name+"="+option.text);
  }
  if(Has("-saveEnglish")){
   TreeHebrew.Select(false);
   yield return new WaitForSecondsRealtime(1);
   Application.Quit();
   yield break;
  }
  if(Has("-checkEnglish")){
   ScreenCapture.CaptureScreenshot(Application.dataPath+"/restart-en.png");
   yield return new WaitForSecondsRealtime(1.5f);
   TreeHebrew.Select(true);
   yield return new WaitForSecondsRealtime(1);
   Application.Quit();
   yield break;
  }
  Debug.Log("Lab title subtitle toggle "+menu.subtitleToggle.isOn);
  menu.subtitleToggle.isOn=true;
  menu.SetSubtitleToggle();
  SceneManager.LoadScene(2);
  yield return new WaitForSecondsRealtime(.8f);
  Screen.SetResolution(1280,720,false);
  for(int i=0;i<48;i++){
   yield return new WaitForSecondsRealtime(1);
   if(i==22){
    foreach(var f in FindObjectsOfType<FoxAnimatorOverride>()){
     Debug.Log("Lab fox "+f.name+" "+f.transform.position+" forward "+f.transform.forward);
     fox=f.GetComponentInParent<Rigidbody>();
    }
    foreach(var c in Resources.FindObjectsOfTypeAll<Collider>())if(c.name.ToLower().Contains("intro"))Debug.Log("Lab intro "+c.name+" "+c.bounds+" "+c.enabled);
   }
   if(i==38)fox=null;
   if(fox!=null)Debug.Log("Lab moving "+fox.position);
   if(i>19&&i%4==0){
    foreach(var m in Resources.FindObjectsOfTypeAll<settingsMenu>())Debug.Log("Lab "+i+" scene "+SceneManager.GetActiveScene().name+" subtitles "+m.subtitleToggle.isOn+" enabled "+m.GetComponent<Subtitles>().enabled+" time "+Time.time);
    foreach(Text t in FindObjectsOfType<Text>())Debug.Log("Lab text "+t.text);
    ScreenCapture.CaptureScreenshot(Application.dataPath+"/scene"+i+".png");
   }
  }
  Application.Quit();
 }
}
