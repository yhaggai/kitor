using System.IO;
using UnityEngine;
using FMODUnity;
public static class KitorVoice
{
    static FMOD.Channel channel;
    static System.IO.Compression.ZipArchive bank;
    static byte[] ReadClip(string file)
    {
        if (bank == null)
        {
            var managed = new FileInfo(typeof(KitorVoice).Assembly.Location).Directory;
            var root = managed.Parent.Parent.Parent;
            if (Application.platform == RuntimePlatform.OSXPlayer) root = root.Parent;
            bank = new System.IO.Compression.ZipArchive(File.OpenRead(Path.Combine(root.FullName, "KitorVoice.zip")));
        }
        var entry = bank.GetEntry("clips/" + file);
        if (entry == null) return null;
        using (var stream = entry.Open())
        using (var data = new MemoryStream())
        {
            stream.CopyTo(data);
            return data.ToArray();
        }
    }
    static FMOD.Sound sound;
    static object owner;
    public static bool Start(DialoguePlayContext ctx)
    {
        try
        {
            if (ctx == null || ctx.CurrentDialogue == null) return false;
            var d = ctx.CurrentDialogue;
            int index = d.Phrases.IndexOf(ctx.CurrentPhrase);
            Debug.Log("Kitor cue " + d.Key + " " + d.Id + " " + index);
            return Play(ctx, d.Key, index) || (d.Key != d.Id && Play(ctx, d.Id, index));
        }
        catch (System.Exception e) { Debug.LogWarning(e); return false; }
    }
    static bool Play(object ctx, string key, int index)
    {
        if (string.IsNullOrEmpty(key)) return false;
        if (!key.StartsWith("dialogue_")) key = "dialogue_" + key;
        if (key.Contains("/") || key.Contains("\\") || key.Contains("..")) return false;
        string file = key + "-" + index + ".mp3";
        var bytes = ReadClip(file);
        if (bytes == null) return false;
        Stop(owner);
        var sys = RuntimeManager.CoreSystem;
        var info = new FMOD.CREATESOUNDEXINFO();
        info.cbsize = System.Runtime.InteropServices.Marshal.SizeOf(info);
        info.length = (uint)bytes.Length;
        var result = sys.createSound(bytes, FMOD.MODE.OPENMEMORY, ref info, out sound);
        if (result != FMOD.RESULT.OK) { Debug.LogWarning(result); return false; }
        result = sys.playSound(sound, default(FMOD.ChannelGroup), false, out channel);
        if (result != FMOD.RESULT.OK) { sound.release(); Debug.LogWarning(result); return false; }
        owner = ctx;
        Debug.Log("Kitor Hebrew playing " + file);
        return true;
    }
    public static bool Active(DialoguePlayContext ctx) { return owner != null && owner == ctx; }
    public static bool Stop(DialoguePlayContext ctx) { return Stop((object)ctx); }
    static bool Stop(object ctx)
    {
        if (owner == null || owner != ctx) return false;
        channel.stop(); sound.release(); owner = null; return true;
    }
}
