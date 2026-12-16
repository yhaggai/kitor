import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { join } from 'node:path'

const installer = process.argv[2]
assert(installer, "Pass the path to bs1-hebrew-installer.exe")
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
assert.equal(hash(readFileSync(installer)), '9eca11e0f2f850906b5cc30ff925c88f7fec670f017b022b1224395e75231468')
const unpack = (file: string) => execFileSync('7z', ['x','-so',installer,file])
const decoder = new TextDecoder('windows-1255',{fatal:true})
const cues = []
for (const movie of ['intro','ferrari','history','finale']) {
  const lines = decoder.decode(unpack('video/'+movie+'.txt')).trimEnd().split(/\r?\n/)
  for (const raw of lines) {
    const match = /^(\d+) (\d+) (@\d+) (.*)$/.exec(raw)
    assert(match, raw)
    const [,start,end,tag,he] = match
    cues.push({movie,startFrame:Number(start),endFrame:Number(end),tag,he,raw})
  }
}

const payloads = unpack('$1')
const patch = payloads.subarray(payloads.lastIndexOf('VPAT'))
assert.equal(hash(patch),'e41f3089a1cd54fcf901d90290dea23f0d6ef5fc55fcabb502a6410a6dc79216')
const chunks: Buffer[] = []
const missing = []
let cursor = 48
let size = 0
for (let block = 0; block < patch.readUInt32LE(8); block++) {
  const op = patch[cursor++]
  if (op === 255) { cursor += 8; break }
  assert([1,2,3,5,6,7].includes(op))
  const width = 2 ** ((op & 3) - 1)
  const length = patch.readUIntLE(cursor,width)
  cursor += width
  if (op < 4) {
    missing.push({start:size,end:size+length,source:patch.readUInt32LE(cursor)})
    chunks.push(Buffer.alloc(length))
    cursor += 4
  } else {
    chunks.push(patch.subarray(cursor,cursor+length))
    cursor += length
  }
  size += length
}
assert.equal(cursor,patch.length)
const data = Buffer.concat(chunks)
const rows = []
const controls = []
const unresolved = []
let table = 0
let base = 20
while (base < data.length) {
  const count = data.readUInt32LE(base)
  assert(count > 0 && count < 2000, String(base))
  let end = base + 4 + count * 4
  for (let slot = 0; slot < count; slot++) {
    const pointer = base + 4 + slot * 4
    const offset = data.readUInt32LE(pointer)
    const id = {table,slot,base}
    if (missing.some(range => pointer < range.end && pointer+4 > range.start)) {
      unresolved.push({...id,reason:'pointer'})
      continue
    }
    if (!offset) continue
    const start = base + offset
    const stop = data.indexOf(0,start)
    assert(stop >= start)
    end = Math.max(end,stop+1)
    if (missing.some(range => start < range.end && stop >= range.start)) {
      unresolved.push({...id,reason:'text'})
      continue
    }
    if ((table === 62 && slot >= 9 && slot <= 15) || (table === 40 && slot === 1)) {
      controls.push({...id,start,hex:data.subarray(start,stop).toString("hex")})
      continue
    }
    rows.push({...id,start,he:decoder.decode(data.subarray(start,stop))})
  }
  // The classic data has a gap after the captions, inside a source-copy range.
  base = base === 332153 ? 333247 : end + 20
  table++
}
assert.equal(base,data.length+20)
const dir = 'extracted'
mkdirSync(dir,{recursive:true})
for (const [name,items] of Object.entries({cues,rows,controls,unresolved,missing})) {
  const path = join(dir,name+'.json')
  writeFileSync(path,JSON.stringify(items,null,2)+'\n')
  assert.deepEqual(JSON.parse(readFileSync(path,'utf8')),items)
  console.log(name,items.length,hash(readFileSync(path)))
}
console.log({table,hebrew:rows.filter(row=>/[א-ת]/.test(row.he)).length})
