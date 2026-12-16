import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import * as hb from 'harfbuzzjs'
import ot from 'opentype.js'

export const stripMarks = (text:string) => text.replace(/\p{M}/gu,'')
export function loadPointed(translations:Map<number,string>) {
  const paris:Record<string,string> = JSON.parse(readFileSync('nikud/paris.json','utf8'))
  for (const [key,value] of Object.entries(paris)) {
    assert.equal(stripMarks(value),translations.get(+key),key)
    translations.set(+key,value)
  }
}

export function makeFont(texts:Iterable<string>, output:string) {
  const input = readFileSync('/System/Library/Fonts/Supplemental/Arial.ttf')
  const face = new hb.Face(new hb.Blob(Uint8Array.from(input).buffer))
  const font = new hb.Font(face)
  const original = ot.parse(Uint8Array.from(input).buffer)
  const glyphs = [original.glyphs.get(0)]
  const clusters = new Map<string,string>()
  const letters = new Set<string>()
  for (const text of texts) {
    for (const c of text.normalize('NFD').match(/[א-ת]\p{M}+|./gu)??[]) {
      if (c.length>1 && /[א-ת]/.test(c)) {
        if (!clusters.has(c)) clusters.set(c,String.fromCharCode(0xe000+clusters.size))
      } else letters.add(c)
    }
  }
  for (let code=32;code<=0x17f;code++) letters.add(String.fromCharCode(code))
  for (let code=0x5d0;code<=0x5ea;code++) letters.add(String.fromCharCode(code))
  for (const char of letters) {
    const glyph=original.charToGlyph(char)
    if (glyph.index && !glyphs.includes(glyph)) glyphs.push(glyph)
  }
  for (const [text,encoded] of clusters) {
    const buffer = new hb.Buffer()
    buffer.addText(text)
    buffer.guessSegmentProperties()
    hb.shape(font,buffer)
    const positions = buffer.getGlyphPositions()
    const path = new ot.Path()
    let advanceWidth=0
    for (const [i,info] of buffer.getGlyphInfos().entries()) {
      assert(info.codepoint,text)
      const pos=positions[i]
      for (const cmd of font.glyphToJson(info.codepoint)) {
        const [x,y,x2,y2]=cmd.values.map((v,j)=>v+(j%2?pos.yOffset:advanceWidth+pos.xOffset))
        switch(cmd.type) {
          case 'M': path.moveTo(x,y);break
          case 'L': path.lineTo(x,y);break
          case 'Q': path.quadraticCurveTo(x,y,x2,y2);break
          case 'Z': path.close();break
          default: throw Error(cmd.type)
        }
      }
      advanceWidth+=pos.xAdvance
    }
    assert(advanceWidth>0)
    glyphs.push(new ot.Glyph({name:'cluster'+glyphs.length,unicode:encoded.charCodeAt(0),advanceWidth,path}))
  }
  const built = new ot.Font({familyName:'BS1 Local Hebrew',styleName:'Regular',unitsPerEm:face.upem,ascender:original.ascender,descender:original.descender,glyphs})
  writeFileSync(output+'/local.otf',Buffer.from(built.toArrayBuffer()))
  writeFileSync(output+'/clusters.json',JSON.stringify(Object.fromEntries(clusters),null,2))
  return clusters
}
