#!/usr/bin/env python3
"""Build the Hebrew patch from CSV and owned, hash-pinned game data.
Never writes into either game installation. Generated payloads are binary deltas.
"""
import json, re, sys
from pathlib import Path
import UnityPy
import bsdiff4
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt
from language_display_name import replace_language_display_name
ROOT=Path(__file__).resolve().parent
FALLBACK=ROOT/'NotoSans.ttf'

def font_bundle(source,translations,font_path):
 env=UnityPy.load(str(source));obj=next(o for o in env.objects if o.type.name=='MonoBehaviour');t=obj.read_typetree()
 texture=next(o for o in env.objects if o.type.name=='Texture2D').read()
 assert (t['m_AtlasWidth'],t['m_AtlasHeight'])==(4096,4096)
 atlas=Image.new('RGBA',(8192,4096),(255,255,255,0));atlas.paste(texture.image,(0,0))
 fonts=[ImageFont.truetype(str(path),256) for path in (font_path,FALLBACK)]
 # Assistant defaults to ExtraLight, which makes orange dialogue choices hard to read.
 fonts[0].set_variation_by_axes([600])
 missing=[bytes(font.getmask(chr(0x10ffff))) for font in fonts]
 pad=20
 existing={c['m_Unicode'] for c in t['m_CharacterTable']}
 required=set(range(0x5d0,0x5eb))|{ord(ch) for value in translations.values() for ch in value if not ch.isspace()}
 added=sorted(required-existing)
 x,y,row_height=4096,0,0
 for i,code in enumerate(added):
  ch=chr(code)
  if ch=='▼':
   w,h,left,top,advance=144,128,0,-128,160
   mask=Image.new('L',(w+2*pad,h+2*pad))
   ImageDraw.Draw(mask).polygon([(pad,pad),(pad+w-1,pad),(pad+w//2,pad+h-1)],fill=255)
  else:
   font=next((f for f,m in zip(fonts,missing) if bytes(f.getmask(ch))!=m),None)
   if font is None:raise ValueError(f'Missing glyph U+{code:04X}')
   left,top,right,bottom=font.getbbox(ch,anchor='ls');w=right-left;h=bottom-top
   advance=font.getlength(ch)
   mask=Image.new('L',(w+2*pad,h+2*pad))
   ImageDraw.Draw(mask).text((pad-left,pad-top),ch,font=font,fill=255,anchor='ls')
  if x+mask.width>8192:
   x=4096;y+=row_height;row_height=0
  if y+mask.height>4096:raise ValueError('Atlas capacity exceeded')
  inside=np.array(mask)>127
  sdf=np.clip(128+(distance_transform_edt(inside)-distance_transform_edt(~inside))*127/pad,0,255).astype('uint8')
  rgba=Image.new('RGBA',mask.size,'white');rgba.putalpha(Image.fromarray(sdf))
  atlas.paste(rgba,(x,4096-y-rgba.height));index=10000+i
  t['m_GlyphTable'].append({'m_Index':index,'m_Metrics':{'m_Width':float(w),'m_Height':float(h),'m_HorizontalBearingX':float(left),'m_HorizontalBearingY':float(-top),'m_HorizontalAdvance':advance},'m_GlyphRect':{'m_X':x+pad,'m_Y':y+pad,'m_Width':w,'m_Height':h},'m_Scale':1.0,'m_AtlasIndex':0})
  t['m_CharacterTable'].append({'m_ElementType':1,'m_Unicode':code,'m_GlyphIndex':index,'m_Scale':1.0})
  x+=mask.width;row_height=max(row_height,mask.height)
 t['m_AtlasWidth']=8192;t['m_AtlasPopulationMode']=0;obj.save_typetree(t);texture.image=atlas;texture.save()
 for o in env.objects:
  if o.type.name=='Material':
   mt=o.read_typetree();mt['m_SavedProperties']['m_Floats']=[(k,8192 if k=='_TextureWidth' else v) for k,v in mt['m_SavedProperties']['m_Floats']];o.save_typetree(mt)
 output=env.file.save(packer='lz4')
 check=UnityPy.load(output);ft=next(o.read_typetree() for o in check.objects if o.type.name=='MonoBehaviour')
 assert required<={c['m_Unicode'] for c in ft['m_CharacterTable']}
 return output,len(added)
ARABIC_SCRIPT = re.compile(
 r'[\u0600-\u06ff\u0750-\u077f\u0870-\u089f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]'
)

# The shipped English database has no text for these obsolete Arabic keys.
LEGACY_TEXT = {
 'Dialogue Text/0x01000007000151C6': 'הנשק נרתע אל כתפו. הוא מסתובב שמאלה ואומר: "תהרוג אותו".',
 'Dialogue Text/0x0100000D0000146C': 'זרוק עליו את הנשק: "תמות!"',
 'Dialogue Text/0x0100007100000218': 'רשרוש הניילון נשמע היטב כשהסגן [קיטסוראגי] מחפש משהו בכיסי המעיל הכתום הנפוח שלו.',
 'Type/Object ID': 'HEBREW',
}

def lockit_bundle(source, translations, fallback):
 env=UnityPy.load(str(source));seen=set()
 for o in env.objects:
  if o.type.name!='MonoBehaviour':continue
  t=o.read_typetree()
  if t.get('m_Name') not in ['GeneralLockitArabic','DialoguesLockitArabic']:continue
  for term in t['mSource']['mTerms']:
   key = term['Term']
   if key in translations:
    term['Languages'][0] = translations[key]
    seen.add(key)
   elif key in fallback:
    term['Languages'][0] = fallback[key]
   elif ARABIC_SCRIPT.search(term['Languages'][0] or ''):
    if key not in LEGACY_TEXT:
     raise ValueError(f'Unmapped Arabic text in {key}')
    term['Languages'][0] = LEGACY_TEXT[key]
  o.save_typetree(t)
 assert seen==set(translations),'Translated keys missing in platform source'
 output=env.file.save(packer='lz4');actual={}
 for o in UnityPy.load(output).objects:
  if o.type.name=='MonoBehaviour':
   for term in o.read_typetree().get('mSource',{}).get('mTerms',[]):
    if term['TermType'] == 0 and any(ARABIC_SCRIPT.search(value or '') for value in term['Languages'][:1] + term['Languages_Touch']):
     raise ValueError(f"Arabic remains in {term['Term']}")
    if term['Term'] in translations:actual[term['Term']]=term['Languages'][0]
 assert actual==translations
 return output

def interface_image_bundle(source, translations, font_path):
 env=UnityPy.load(str(source))
 english_images = {
  obj.peek_name(): obj for obj in UnityPy.load(str(source.with_name('english'))).objects
  if obj.type.name == 'Texture2D'
 }
 labels={
  'loading-panel-ar':translations['Buttons/LOAD_SCREEN_PANEL_TEXT'],
  'saving-panel-ar':'שומר',
  'button-reset-settings-ar':translations['Buttons/SETTINGS_BUTTON_RESET_SETTINGS_TEXT'],
 }
 button_labels={
  'continue-tight-ar':(232,511,translations['Buttons/ARCHETYPE_BUTTON_CONTINUE_TEXT']),
  'button_back-ar':(0,220,'הקודם'),
  'button_cancel-ar':(312,511,translations['Buttons/CONFIRMATION_BUTTON_CANCEL_TEXT']),
  'button_confirm-ar':(322,511,translations['Buttons/CONFIRMATION_BUTTON_CONFIRM_TEXT']),

 }
 # Prompts in dialogue use button-cont variants, distinct from the archetype button.
 for variant in ('', '-fys', '-hazy', '-mot', '-psy', '-int'):
  button_labels[f'button-cont{variant}-ar'] = (760, 1024, translations['Buttons/ARCHETYPE_BUTTON_CONTINUE_TEXT'])
 rebuilt={}
 for obj in env.objects:
  name=obj.peek_name() if obj.type.name=='Texture2D' else None
  if name is None:
   continue
  texture=obj.read()
  if name not in labels and name not in button_labels:
   # Use the shipped English artwork wherever a Hebrew replacement is pending.
   english_name = {'button_revert 1-ar': 'button_revert_highlight', 'button-accept-highlighted-ar': 'button-accept'}.get(name, name.removesuffix('-ar'))
   panel = english_images[english_name].read().image.convert('RGBA')
   if panel.size != (texture.m_Width, texture.m_Height):
    panel = panel.resize((texture.m_Width, texture.m_Height), Image.Resampling.LANCZOS)
   texture.set_image(panel, target_format=4)
   texture.save()
   rebuilt[name] = panel.tobytes()
   continue
  original=texture.image.convert('RGBA')
  if name in button_labels:
   left,right,label=button_labels[name]
   panel=original.copy()
   draw=ImageDraw.Draw(panel)
   background=panel.getpixel((left+2,10))
   if name.startswith('button-cont') and right == 1024:
    for y in range(48, 131):
     draw.line((left, y, right - 33, y), fill=panel.getpixel((left, y)))
   else:
    draw.rectangle((left,20,right-1,110),fill=background)
   font=ImageFont.truetype(str(font_path),57)
   font.set_variation_by_axes([500])
   alignment='lm' if name=='button_back-ar' else 'rm'
   x=left+35 if alignment=='lm' else right-25
   draw.text((x,89 if right == 1024 else 61),label,font=font,anchor=alignment,fill='white',direction='rtl')
   texture.set_image(panel,target_format=4)
   texture.save()
   rebuilt[name]=panel.tobytes()
   continue
  alpha=original.getchannel('A')
  is_button=name=='button-reset-settings-ar'
  _,top,right,bottom=alpha.getbbox()
  if is_button:
   top,right,bottom=9,original.width-24,original.height-9
  font=ImageFont.truetype(str(font_path),34 if is_button else bottom-top)
  font.set_variation_by_axes([600])
  label=labels[name]
  label_box=font.getbbox(label,direction='rtl')
  label_width,label_height=label_box[2]-label_box[0],label_box[3]-label_box[1]
  x=right-label_width-label_box[0]
  y=(top+bottom-label_height)//2-label_box[1]
  if is_button:
   rgb=original.getpixel((16,original.height//2))[:3]
   panel=Image.new('RGBA',original.size,rgb)
   panel.putalpha(alpha)
   ImageDraw.Draw(panel).text((x,y),label,font=font,fill='white',direction='rtl')
  else:
   mask=Image.new('L',original.size)
   ImageDraw.Draw(mask).text((x,y),label,font=font,fill=alpha.getextrema()[1],direction='rtl')
   panel=Image.new('RGBA',original.size,'white')
   panel.putalpha(mask)
  texture.set_image(panel,target_format=4)
  texture.save()
  rebuilt[name]=panel.tobytes()
 assert labels.keys()|button_labels.keys() <= rebuilt.keys(),'Missing expected interface images'
 output=env.file.save(packer='lz4')
 actual={o.peek_name():o.read().image.convert('RGBA').tobytes() for o in UnityPy.load(output).objects if o.type.name=='Texture2D' and o.peek_name() in rebuilt}
 assert actual==rebuilt
 return output


def main():
 request = json.load(sys.stdin)
 source = Path(request['source'])
 before = source.read_bytes()
 kind = request['kind']
 translations = request.get('translations')
 glyphs = None
 if kind == 'lockits':
  after = lockit_bundle(source, translations, request['fallback'])
 elif kind == 'fonts':
  after, glyphs = font_bundle(source, request['fallback'] | translations | LEGACY_TEXT, Path(request['font']))
 elif kind == 'images':
  after = interface_image_bundle(source, translations, Path(request['font']))
 elif kind == 'language-display-name':
  after = replace_language_display_name(before)
 elif kind == 'loading-literal':
  after = Path(request['transformed']).read_bytes()
 else:
  raise ValueError(f'Unknown asset kind {kind}')
 if 'delta' not in request:
  sys.stdout.buffer.write(after)
  return
 delta = bsdiff4.diff(before, after)
 assert bsdiff4.patch(before, delta) == after, 'Delta round-trip failed'
 Path(request['delta']).write_bytes(delta)
 Path(request['output']).write_bytes(after)
 print(json.dumps({'glyphs': glyphs}))


if __name__ == '__main__':
 main()
