using System.Collections;
using System.Linq;
using TMPro;
using UnityEngine;

// Only compiled for isolated renderer runs.
public sealed class RenderingTests : MonoBehaviour
{
    public static void Begin()
    {
        Application.runInBackground = true;
        var probe = new GameObject("Hebrew renderer test");
        DontDestroyOnLoad(probe);
        probe.AddComponent<RenderingTests>();
    }
    IEnumerator Start()
    {
        string last = null;
        for (int i = 0; i < 100; ++i)
        {
            yield return new WaitForSecondsRealtime(1);
            string current = string.Join(" / ", FindObjectsOfType<TMP_Text>()
                .Where(t => t.isActiveAndEnabled && !string.IsNullOrEmpty(t.text))
                .Select(t => t.name + "=" + t.text).ToArray());
            if (current != last || i % 10 == 0)
            {
                Debug.Log("[Frame " + i + "] " + current);
                ScreenCapture.CaptureScreenshot(Application.dataPath + "/../frame-" + i + ".png");
                last = current;
            }
        }
        Application.Quit();
    }
}
