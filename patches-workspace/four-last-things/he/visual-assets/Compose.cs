// Texture compiler for the Hebrew language pack. All input planes are read-only.
// Source is RGBA, top row first. Glyph masks have 32-bit LE width and height.
using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

sealed class Compose
{
    readonly string work;
    readonly int w, h;
    readonly byte[] source, pixels;
    const int Ink = 0x611909;

    Compose(string dir, string tag, int width, int height)
    {
        work = dir; w = width; h = height;
        source = File.ReadAllBytes(Path.Combine(work, tag+".rgba"));
        pixels = (byte[])source.Clone();
    }

    // Dilate only the existing ink, then interpolate the nearest non-ink material
    // on both sides of every masked pixel. Leave the sprite's alpha untouched.
    void Erase(int x0, int y0, int x1, int y1, int radius, Func<int,int,int,bool> ink)
    {
        y0 = Math.Max(0, y0);
        var mask = new bool[w*h];
        for (int y=y0; y<y1; ++y)
        for (int x=x0; x<x1; ++x)
        {
            int p=(y*w+x)*4;
            if (source[p+3]<150 || !ink(source[p],source[p+1],source[p+2])) continue;
            for (int v=Math.Max(y0,y-radius); v<=Math.Min(y1-1,y+radius); ++v)
            for (int u=Math.Max(x0,x-radius); u<=Math.Min(x1-1,x+radius); ++u)
                mask[v*w+u]=true;
        }
        var rnd=new Random(503400);
        int[] dx={0,0,-1,1,1,1,-1,-1}, dy={-1,1,0,0,1,-1,1,-1};
        for (int y=y0;y<y1;++y)
        for (int x=x0;x<x1;++x)
        {
            int p=y*w+x;
            if (!mask[p]) continue;
            double r=0,g=0,b=0,t=0;
            for(int j=0;j<8;++j)
            for(int n=1;n<=100;++n)
            {
                int a=x+dx[j]*n, c=y+dy[j]*n;
                if(a<0||a>=w||c<0||c>=h)break;
                int i=c*w+a;
                if(mask[i]||source[i*4+3]<235) continue;
                double k=1.0/(n*n*(j>=4 ? 2 : 1));
                t+=k; r+=source[4*i]*k; g+=source[4*i+1]*k; b+=source[4*i+2]*k;
                break;
            }
            if(t==0)throw new InvalidDataException("Empty material around mask");
            int grain=rnd.Next(-6,7);
            pixels[4*p]=Clamp(r/t+grain);pixels[4*p+1]=Clamp(g/t+grain);pixels[4*p+2]=Clamp(b/t+grain);
        }
    }

    static byte Clamp(double x) { return (byte)Math.Min(255,Math.Max(0,Math.Round(x))); }

    void Label(string name,int cx,int cy,int color=Ink, int curve=0, bool transparent=false, int tilt=0)
    {
        var m=File.ReadAllBytes(Path.Combine(work,name+".mask"));
        int mw=BitConverter.ToInt32(m,0), mh=BitConverter.ToInt32(m,4);
        for(int j=0;j<mh;++j)
        for(int i=0;i<mw;++i)
        {
            int x=cx+i-mw/2;
            double u=(2.0*i-mw)/mw;
            int y=cy+j-mh/2-(int)Math.Round(curve*u*u+tilt*u);
            if(y<0||y>=h||x<0||x>=w)continue;
            int p=4*(y*w+x);
            byte a=m[8+j*mw+i];
            if(a==0)continue;
            if(transparent) pixels[p+3]=a;
            double k=transparent?1:a/255.0;
            for(int ch=0;ch<3;++ch)
            {
                int shade=(color>>(8*(2-ch)))&255;
                pixels[p+ch]=Clamp(pixels[p+ch]*(1-k)+shade*k);
            }
        }
    }

    void Parchment(int left,int top,int right,int bottom)
    {
        Erase(left,top,right,bottom,2,(r,g,b)=>g<157 && b<134);
    }

    void Thanks(bool combined)
    {
        int x=w/2, y=combined?865:126;
        Parchment(combined?90:166,combined?850:140,combined?1640:1750,combined?1075:420);
        Label("backers",x,y);
        Label("patrons1",x,y+37);
        Label("patrons2",x,y+70);
        Label("generous",x,y+105);
        Label("jon",x+341,y+(combined?141:173));
        Label("lute",x-437,y+(combined?141:173));
        Label(combined?"studioAll":"studio",x,y+(combined?183:245));
    }

    void Build(string key)
    {
        if (key.StartsWith("5-") && key!="5-6" && key!="5-12")
        {
            int cy;
            switch(key)
            {
                case "5-2": cy=318; break;
                case "5-3": cy=-24; break;
                case "5-4": cy=321; break;
                case "5-5": cy=276; break;
                case "5-7": cy=228; break;
                case "5-9": cy=316; break;
                case "5-11":cy=151; break;
                default: throw new InvalidDataException(key);
            }
            Erase(350,cy-87,1266,cy+63,3,(r,g,b)=>r<138 && g<148);
            Label("title",807,cy,0x152d2f,42);
        }
        else if (key.StartsWith("21-"))
        {
            Erase(130,52,242,186,1,(r,g,b)=>r>90 && g>41 && g>b);
            for (int j=0;j<3;j++) Label("flag"+j,186,76+41*j,0xd59727);
        }
        else switch(key)
        {
            case "5-6":
                Array.Clear(pixels,0,w*39*4);
                Label("byline",w/2,18,0x102d2d,0,true);
                break;
            case "5-12":
            case "0-355":
                Array.Clear(pixels,0,pixels.Length);
                Label("loading",w/2,h/2,key=="5-12"?0x112c3d:0xbe883b,0,true);
                break;
            case "0-165":
                Erase(177,204,380,255,2,(r,g,b)=>g<159 && b<100);
                Label("medTitle",278,221,0x703500,0,false,4);
                Label("medSub",278,244,0x522c00,0,false,4);
                break;
            case "13-13":
                Parchment(285,81,1438,298);
                Label("creditTitle",865,159);
                Label("subtitle",865,263);
                break;
            case "13-37":
                Parchment(1245,429,1680,486);
                Label("artistTail",1462,455);
                break;
            case "13-8": Thanks(false);break;
            case "0-777":
                int[] y={49,139,516,820};
                for(int i=0;i<4;i++) {
                    int half=i==0?41:18;
                    Parchment(373,y[i]-half,1355,y[i]+half);
                    Label("header"+(5284+i),w/2,y[i]);
                }
                Parchment(1109,429,1560,476);
                Label("shortTail",1324,451);
                Thanks(true);break;
            case "0-177": case "0-350":
                Erase(38,27,89,94,1,(r,g,b)=>g<68 && r<140);
                Erase(65,113,94,124,1,(r,g,b)=>g<68 && r<140);
                Label("todo",68,35,0x401f08,0,false,-3);
                for(int i=0;i<7;i++) Label("sin"+(5276+i),57-i/2,48+7*i,0x401f08,0,false,-2);
                break;
            default: throw new InvalidDataException(key);
        }
        for(int i=3;i<pixels.Length;i+=4)
            if(pixels[i]!=source[i] && key!="0-355" && key!="5-12" && !(key=="5-6"&&i<w*39*4))
                throw new InvalidDataException("Alpha changed on "+key);
    }

    void Save(string path)
    {
        using(var b=new Bitmap(w,h,PixelFormat.Format32bppArgb))
        {
            var bd=b.LockBits(new Rectangle(0,0,w,h),ImageLockMode.WriteOnly,b.PixelFormat);
            for(int i=0;i<pixels.Length;i+=4) {
                byte c=pixels[i];pixels[i]=pixels[i+2];pixels[i+2]=c;
            }
            Marshal.Copy(pixels,0,bd.Scan0,pixels.Length);b.UnlockBits(bd);
            b.Save(path, ImageFormat.Png);
        }
    }

    static void Main(string[] args)
    {
        Directory.CreateDirectory(args[1]);
        foreach(string row in File.ReadAllLines(Path.Combine(args[0],"textures.tsv")))
        {
            var t=row.Split('\t');
            var image=new Compose(args[0],t[0],int.Parse(t[2]),int.Parse(t[3]));
            image.Build(t[0]);
            image.Save(Path.Combine(args[1],t[1]+".png"));
        }
    }
}
