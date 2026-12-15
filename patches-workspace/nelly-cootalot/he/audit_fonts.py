"""Contact sheets and baseline-relative bounds for every embedded Hebrew cluster."""
from fonts import stage,root,faces,Image,ImageFont,ImageDraw,json
import csv,math

table=json.loads((stage/'clusters.json').read_text(encoding='utf8'))
audit=root/'audit'
audit.mkdir(exist_ok=True)
small=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',11)
with (audit/'bounds.csv').open('w',newline='',encoding='utf8') as file:
    out=csv.writer(file, lineterminator=chr(10))
    out.writerow(['font','cluster','codepoints','private','left','top','right','bottom','advance'])
    for idx,name in faces.items():
        font=ImageFont.truetype(str(stage/f'{idx}.ttf'),42)
        height=-font.getbbox(table['ח'],anchor='ls')[1]
        cols=14
        im=Image.new('RGB',(cols*87,30+math.ceil(len(table)/cols)*85),'white')
        d=ImageDraw.Draw(im)
        d.text((8,5),f'{idx} {name} | 42px | baseline blue | body {height}px | Hebrew code points abbreviated 05xx',font=small,fill='#223355')
        for i,(s,c) in enumerate(table.items()):
            x,y=i%cols*87,i//cols*85+74
            bounds=font.getbbox(c,anchor='ls')
            code=' '.join(f'{ord(ch):04X}' for ch in s)
            out.writerow([idx,s,code,f'{ord(c):04X}',*bounds,font.getlength(c)])
            assert font.getmask(c).getbbox() and bounds[1]>-45 and bounds[3]<22,(idx,s,bounds)
            d.line((x,y-height,x+86,y-height),fill='#e5d2b7')
            d.line((x,y,x+86,y),fill='#b6d6f8')
            d.text((x+43,y),c,anchor='ms',font=font,fill='#111827')
            d.text((x+43,y+21),' '.join(f'{ord(ch):04X}'[2:] for ch in s),anchor='mt',font=small,fill='#344054')
        im.save(audit/f'{idx}.png')
