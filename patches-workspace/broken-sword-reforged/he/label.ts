import assert from 'node:assert/strict'
import {openSync,closeSync,readSync,writeSync,fstatSync} from 'node:fs'
import {zstdDecompressSync} from 'node:zlib'
import sharp from 'sharp'

// Each scale has a different UI atlas. Its frame list immediately follows the WebP.
export async function labelHebrew(path: string) {
  const fd = openSync(path,'r+')
  function read(pos:number,len:number) {
    const bytes = Buffer.alloc(len)
    assert.equal(readSync(fd,bytes,0,len,pos),len)
    return bytes
  }
  try {
    const dir = read(0,16+read(0,16).readUInt32LE(12)*16)
    const images = new Map<number,number>()
    let frame: string | undefined
    let xmlOffset = 0
    for (let p=16;p<dir.length;p+=16) {
      const start=dir.readUInt32LE(p+4)
      const compressed=dir.readUInt32LE(p+12)
      if (!compressed) {
        images.set(start+dir.readUInt32LE(p+8),p)
        continue
      }
      if(dir.readUInt32LE(p+8)>2000000) continue
      const xml=zstdDecompressSync(read(start,compressed)).toString()
      const match=xml.match(/<frame [^>]*name="label_american"[^>]*>/)
      if(match) {
        frame=match[0]
        xmlOffset=start
      }
    }
    if(!frame) return false
    const p=Array.from({length:8},(_,gap)=>images.get(xmlOffset-gap)).find(Boolean)
    assert(p, path)
    const [left,top,width,height]=['x','y','width','height'].map(key=>Number(frame.match(new RegExp(' '+key+'="(\\d+)"'))?.[1]))
    const source=read(dir.readUInt32LE(p+4),dir.readUInt32LE(p+8))
    assert.equal(source.toString('ascii',0,4),'RIFF')
    const glyphs=await sharp({text:{text:'<span foreground="#ffffff">עברית</span>',font:'Arial 90',rgba:true}})
      .resize({height:Math.round(height*0.72)}).png().toBuffer({resolveWithObject:true})
    const blank=Buffer.alloc(width*height*4,255)
    const updated=await sharp(source).composite([
      {input:blank,raw:{width,height,channels:4},left,top,blend:'dest-out'},
      {input:glyphs.data,left:left+Math.floor((width-glyphs.info.width)/2),top:top+Math.floor((height-glyphs.info.height)/2)}
    ]).webp({lossless:true}).toBuffer()
    const offset=fstatSync(fd).size
    assert.equal(writeSync(fd,updated,0,updated.length,offset),updated.length)
    dir.writeUInt32LE(offset,p+4)
    dir.writeUInt32LE(updated.length,p+8)
    let replaced=0
    for(let i=16;i<dir.length;i+=16){
      const key=dir.readUInt32LE(i)
      if(!titles.has(key)) continue
      assert.equal(dir.readUInt32LE(i+12),0)
      const title=await hebrewTitle(key,read(dir.readUInt32LE(i+4),dir.readUInt32LE(i+8)))
      assert(title)
      const end=fstatSync(fd).size
      assert.equal(writeSync(fd,title,0,title.length,end),title.length)
      dir.writeUInt32LE(end,i+4)
      dir.writeUInt32LE(title.length,i+8)
      replaced++
    }
    assert.equal(replaced,1)
    assert.equal(writeSync(fd,dir,0,dir.length,0),dir.length)
    console.log(path,frame)
    return true
  } finally {closeSync(fd)}
}

const titles = new Map<number,[number,number]>([
  [0x21deff02,[421,181]], [0xd16e5cad,[632,272]],
  [0x80fdba58,[843,363]], [0xe01c75ae,[1264,544]],
  [0x215dde20,[1517,655]], [0xffbb9f34,[1517,655]]
])

export async function hebrewTitle(key:number, original:Buffer) {
  const size=titles.get(key)
  if(!size) return
  const {width,height,format}=await sharp(original).metadata()
  assert.deepEqual([width,height,format],[...size,'webp'])
  return sharp('title-he.png').trim().resize(...size,{fit:'contain',background:'#00000000'})
    .webp({lossless:true}).toBuffer()
}
