import { hebrewTitle, labelHebrew } from './label.ts'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, constants, readdirSync, mkdtempSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { zstdCompressSync, zstdDecompressSync } from 'node:zlib'
import assert from 'node:assert/strict'
const source = homedir()+'/Library/Application Support/Steam/steamapps/common/Broken Sword - Shadow of the Templars Reforged/BS1R.app/Contents'
const pointed = process.env.NIKUD === '1'
const cache = homedir()+'/Library/Caches/kitor-bs1r'
mkdirSync(cache,{recursive:true,mode:0o700})
const dir = mkdtempSync(cache+'/stage-')
const app = dir+'/BS1R.app'
const dest = app+'/Contents'
mkdirSync(dest+'/MacOS',{recursive:true})
mkdirSync(dest+'/Resources')
copyFileSync(source+'/Info.plist',dest+'/Info.plist')
copyFileSync(source+'/MacOS/libsteam_api.dylib',dest+'/MacOS/libsteam_api.dylib')
writeFileSync(dest+'/MacOS/BS1R',readFileSync(source+'/MacOS/BS1R'),{mode:0o755})
for (const name of readdirSync(source+'/Resources')) {
  if (name === 'text.vt7a' || name === 'common.vt7a') continue
  copyFileSync(source+'/Resources/'+name,dest+'/Resources/'+name,constants.COPYFILE_FICLONE)
}
copyFileSync(pointed ? 'build/nikud/text.vt7a' : 'build/menu/text.vt7a',dest+'/Resources/text.vt7a')
const common = readFileSync(source+'/Resources/common.vt7a')
const index = Buffer.from(common.subarray(0,16+common.readUInt32LE(12)*16))
const font = readFileSync(pointed ? 'build/nikud/local.otf' : '/System/Library/Fonts/Supplemental/Arial Unicode.ttf')
const compressed = zstdCompressSync(font)
const chunks:Buffer[] = [index]
let position = index.length
let logos=0, movies=0
let count = 0
for(let p=16;p<index.length;p+=16) {
  const start = common.readUInt32LE(p+4)
  const length = common.readUInt32LE(p+12)
  let bytes:Buffer = common.subarray(start,start+(length||common.readUInt32LE(p+8)))
  const raw = length ? zstdDecompressSync(bytes) : bytes
  const key=index.readUInt32LE(p)
  const title=await hebrewTitle(key,raw)
  if(title){
    assert.equal(length,0)
    bytes=title
    index.writeUInt32LE(bytes.length,p+8)
    logos++
  } else if(key===0x293f0197 || key===0xd31ac063) {
    // The Hebrew title already includes the edition name.
    const xml=raw.toString()
    assert(xml.includes('intro_logo_english') && xml.includes('intro_reforged'))
    const edited=xml.replace(/<layer>\s*<image [^>]+>intro_reforged<\/image>\s*<\/layer>/,'')
    assert(!edited.includes('intro_reforged'))
    bytes=zstdCompressSync(Buffer.from(edited))
    index.writeUInt32LE(Buffer.byteLength(edited),p+8)
    index.writeUInt32LE(bytes.length,p+12)
    movies++
  } else if(raw.length >= 4 && raw.readUInt32BE(0)===0x10000 && raw.includes('cmap') && raw.includes('head')) {
    count++
    bytes = compressed
    index.writeUInt32LE(font.length,p+8)
    index.writeUInt32LE(bytes.length,p+12)
  }
  index.writeUInt32LE(position,p+4)
  chunks.push(bytes)
  position += bytes.length
}
assert.deepEqual([count,logos,movies],[17,2,2])
writeFileSync(dest+'/Resources/common.vt7a',Buffer.concat(chunks))
writeFileSync(dir+'/steam_appid.txt','2544110\n')
for (const scale of [2,3,4,6]) assert(await labelHebrew(dest+'/Resources/graphics_'+scale+'x.vt7a'))
execFileSync('codesign',['-f','-s','-',app])
renameSync(dir,cache+(pointed ? '/nikud-6' : '/menu-6'))
