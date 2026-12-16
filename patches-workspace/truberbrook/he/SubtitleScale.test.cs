using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.SceneManagement;

public class SubtitleScaleTest : MonoBehaviour {
 static bool started;
 static int option;
 public static void Apply(ConstrastSetup setup) {
  if (started) return;
  started = true;
  Application.runInBackground = true;
  setup.GotoMainMenu();
 }
 public static void Start(MainMenu menu) {
  var driver = new GameObject("Subtitle scale test").AddComponent<SubtitleScaleTest>();
  DontDestroyOnLoad(driver.gameObject);
  driver.StartCoroutine(driver.SelectAndPlay(menu));
 }
 IEnumerator SelectAndPlay(MainMenu menu) {
  Screen.SetResolution(3456, 2234, true);
  yield return new WaitForSecondsRealtime(2);
  option = int.Parse(File.ReadAllText(Application.dataPath + "/subtitle-option.txt"));
  var pause = menu.pauseMenuScript;
  menu.mainMenu.SetActive(false);
  menu.optionsMenu.SetActive(true);
  pause.gameObject.SetActive(true);
  pause.pauseMenuScreen.SetActive(true);
  pause.ShowOptions();
  pause.DisplayLanguageOptions();
  pause.textLanguageDroppdown.value = option;
  pause.SetLanguageOptions();
  if (HebrewRuntime.Current() != option) {
   Debug.LogError("[SCALE] language selection failed");
   Application.Quit();
   yield break;
  }
  SceneManager.LoadScene(57);
  yield return new WaitForSecondsRealtime(30);
  Debug.LogError("[SCALE] timed out");
  Application.Quit();
 }
 public static void Scene(AGGui gui) {
  if (SceneManager.GetActiveScene().buildIndex == 57)
   gui.StartCoroutine(Capture());
 }
 static IEnumerator Capture() {
  yield return new WaitForSecondsRealtime(4);
  var line = ScriptableObject.CreateInstance<LocalisationObject>();
  line.name = "e_ks_tana_26_GRE303";
  var text = AGGui.dialogText;
  string value = HebrewRuntime.Speech(line);
  if (string.IsNullOrEmpty(value)) { Application.Quit(); yield break; }
  text.gameObject.SetActive(true);
  for (int i = 0; i < 8; i++) {
   text.text = value;
   yield return new WaitForEndOfFrame();
  }
  ScreenCapture.CaptureScreenshot(Application.dataPath + "/subtitle-" + option + ".png");
  Debug.Log("[SCALE] captured " + option + " at " + Screen.width + "x" + Screen.height);
  yield return new WaitForSecondsRealtime(2);
  Application.Quit();
 }
}
