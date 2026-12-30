import {brandFiles} from '../assets/brands/files.ts'
import {transparentDialog} from '../assets/manual.ts'
import {readFileSync as read,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {inflateSync,deflateSync} from 'node:zlib'
const u=(n:number)=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
const str=(s:string)=>Buffer.concat([u(s.length+1),Buffer.from(s+'\0')])
const link=(id:number,t:number)=>Buffer.concat([u(id),u(t),Buffer.from([0,1])])
const scenes={freight:'CH 1 PUZZLE Elevator Interface',tower:'CH 4 POD Control',fan:'STASIS Language'}
type Item={id:keyof typeof scenes|'manual',source:Record<string,string>,overlay:string,overlaySha256:string}
const items:Item[]=JSON.parse(read('assets/overlays/manifest.json','utf8'))
export function artwork(vis:Buffer,edition:'mac'|'win'){
 const i=vis.indexOf('VBIN');assert(i>0)
 const h=Buffer.from(vis.subarray(0,i+16)),d=inflateSync(vis.subarray(i+16))
 const tables=[...d.toString('latin1').matchAll(/\xb5J\x05\x06/g)].map(m=>m.index)
 const files=new Map<string,Buffer>()
 const edits:{start:number,end:number,data:Buffer}[]=[]
 const objects:Buffer[]=[],images:Buffer[]=[],scripts:string[]=[]
 const template=d.indexOf(str('BUTTON Italian'))
 assert(template>tables[7]!&&template<tables[8]!)
 // Draw terminal backgrounds under the localized graphics and dialog text.
 function terminal(j:number,length:number,room:string,name:string,count:number){
   assert(j>tables[1]!&&j<tables[2]!)
   const original=d.subarray(j,j+length)
   files.set('dialog.png',transparentDialog())
   edits.push({start:j,end:j+original.length,data:str('kitorIL/dialog.png')})
   const scene=str(room)
   const header=d.indexOf(scene,tables[5])+scene.length+12
   const music=header+4+d.readUInt32LE(header)+34
   const list=music+4+d.readUInt32LE(music)+13
   assert.equal(d.readUInt32LE(list),count)
   const end=list+4+count*10
   d.writeUInt32LE(count+1,list)
   const object=6100+objects.length,image=3000+images.length
   edits.push({start:end,end,data:link(object,6)})
   const obj=Buffer.from(d.subarray(template+19,template+150))
   obj.writeUInt32LE(object);obj.writeUInt32LE(0,4);obj.writeUInt32LE(image,40)
   obj.writeUInt32LE(2000,72)
   objects.push(Buffer.concat([str(name),obj]))
   images.push(Buffer.concat([str('Image'),u(image),u(image),u(0xffffffff),original,u(0xffffffff),u(0),u(0),u(0),u(0xffffffff),u(0)]))
 }
 const card=read('kitorIL/jukka.png')
 assert.equal(createHash('sha256').update(card).digest('hex'),'e5010e99fd5810937ad7b94850bc3952f5548ea70c77d9dc2ad4edac5fae342f')
 files.set('jukka.png',card)
 for(const name of brandFiles)files.set(name,read('kitorIL/'+name))
 const pda=str('PDA COMPUTER SCREENS/PDAs/Chapter_1_A Bryan.webp#c#007#00002#')
 // The first reference belongs to Basic PDA Layout. Only replace Bryan's own dialog.
 const bryan=d.indexOf(str('*CH1 Product Storage Andrew Bryan'),tables[1])
 assert(bryan>tables[1]!&&bryan<tables[2]!)
 const path=d.indexOf(pda)>=0?pda:Buffer.from(pda.toString().replaceAll('/','\\'))
 const target=d.indexOf(path,bryan)
 assert(d.indexOf(path)<bryan&&target>bryan&&target<bryan+900)
 terminal(target,pda.length,'CH 1 L1 Maintenance Room','Kitor Bryan',22)
 for(const {id,source,overlay,overlaySha256} of items){
  if(!source[edition])continue
  const img=read('kitorIL/'+id+'.png')
  assert.equal(createHash('sha256').update(img).digest('hex'),overlaySha256)
  files.set(id+'.png',img)
  const base=source[edition]!
  let j=d.indexOf(str(base));if(j<0)j=d.indexOf(str(base.replaceAll('/','\\')))
  if(id==='manual'){
   terminal(j,str(base).length,'CH3 SEED Hybrids','Kitor Terminal',64)
   continue
  }
  assert(j>tables[5]!&&j<tables[6]!)
  const p=j+str(base).length+34,list=p+4+d.readUInt32LE(p)+13
  const n=d.readUInt32LE(list),end=list+4+10*n
  assert(n>0&&n<50&&d.readUInt32LE(end-6)===6)
  const lights=id==='freight'?['Button Light P Storage 1','Button Light P Storage 2','Button Light Lobby 1','Button Light Lobby 2']:[]
  d.writeUInt32LE(n+1+lights.length,list)
  for(let k=-1;k<lights.length;k++){
  const layer=k<0?id:'light'+k
  if(k>=0)files.set(layer+'.png',read('kitorIL/'+layer+'.png'))
  const object=6100+objects.length,image=3000+objects.length

  edits.push({start:end,end,data:link(object,6)})
  const obj=Buffer.from(d.subarray(template+19,template+150))
  assert.equal(obj.readUInt32LE(40),2884)
  obj.writeUInt32LE(object);obj.writeUInt32LE(n+100,4);obj.writeUInt32LE(image,40)
  obj.writeUInt32LE(n+100-k,4)
  if(k>=0){
   const light=lights[k]!
   const off=d.indexOf(str(light),tables[7])+str(light).length
   assert.equal(d.readUInt32LE(off),2147+k)
   assert.equal(d.readUInt32LE(off+30),299+k)
   d.copy(obj,30,off+30,off+40)
   obj.writeUInt32LE(1,72)
   scripts.push('if scene=="'+scenes[id]+'" then getObject("Scenes['+scenes[id]+'].SceneObjects['+light+']"):setValue(VObjectVisibility,100-v) end')
  }
  const name='Kitor '+layer
  objects.push(Buffer.concat([str(name),obj]))
  images.push(Buffer.concat([str('Image'),u(image),u(image),u(0xffffffff),str('kitorIL/'+layer+'.png'),u(0xffffffff),u(0),u(0),u(0),u(0xffffffff),u(0)]))
  scripts.push('if scene=="'+scenes[id]+'" then getObject("Scenes['+scenes[id]+'].SceneObjects['+name+']"):setValue(VObjectVisibility,v) end')
 }
 }
 for(const [t,parts] of [[7,objects],[14,images]] as const){
  const p=tables[t]!+4
  d.writeUInt32LE(d.readUInt32LE(p)+parts.length,p)
  edits.push({start:tables[t+1]!,end:tables[t+1]!,data:Buffer.concat(parts)})
 }
 const j=d.indexOf('-- script for Chris from Mr. Tutorial'),len=d.readUInt32LE(j-4)
 assert(j>0&&d[j+len-1]===0)
 const lua=`
local lastScene,lastLanguage,retry
local manualInk=nil
${read('assets/brands/display.lua','utf8')}
local drawManual=false
local drawCard=false
local stamp=nil
function kitorCard()
 if not stamp then stamp=graphics.loadFromFile("kitorIL/jukka.png") end
 if not stamp then return end
 stamp.position={x=159,y=201}
 stamp.rotationCenter={x=159,y=201}
 stamp.scale=0.155
 stamp.rotation=-0.061
 graphics.drawSprite(stamp,1,0x10221c)
 stamp.position={x=152,y=181}
 stamp.rotationCenter={x=151,y=181}
 stamp.scale=0.183
 graphics.drawSprite(stamp,1,0xe8ffff)
end
function kitorManual()
 if drawCard then kitorCard() end
 if not drawManual then return end
 if not manualInk then manualInk=graphics.loadFromFile("kitorIL/manual.png") end
 if manualInk then manualInk.position={x=0,y=0} graphics.drawSprite(manualInk,1,0xffffff) end
end
graphics.setDrawFunc("kitorManual()",1)
function kitorLabels()
 local scene=game:getLink(VGameCurrentScene):getName()
 local language=game:getLink(VGameStandardLanguage):getName()
 drawManual=false
 drawCard=false
 if scene=="CH 1 L1 Maintenance Room" then
  local bryan=game:getLink(VGameCurrentCharacter):getName()=="*CH1 Product Storage Andrew Bryan"
  getObject("Scenes[CH 1 L1 Maintenance Room].SceneObjects[Kitor Bryan]"):setValue(VObjectVisibility,bryan and 100 or 0)
  drawCard=bryan and language=="Hebrew"
 end
 if scene=="CH3 SEED Hybrids" then
  local active=game:getLink(VGameCurrentCharacter):getName()=="*CH3 SEED_E MUTAGEN"
  getObject("Scenes[CH3 SEED Hybrids].SceneObjects[Kitor Terminal]"):setValue(VObjectVisibility,active and 100 or 0)
  drawManual=active and language=="Hebrew"
 end
 if scene~=lastScene or language~=lastLanguage then
  retry=45
  if scene=="CH2 Crew Quarters Annex" or scene=="CH3 Medical Last Stand" then graphics.setDrawFunc("kitorAds()",0)
  else graphics.setDrawFunc("kitorManual()",1) end
 end
 if retry==0 and scene~="CH 1 PUZZLE Elevator Interface" then return end
 if retry>0 then retry=retry-1 end
 lastScene,lastLanguage=scene,language
 local v=language=="Hebrew" and 100 or 0
 ${scripts.join('\n ')}
end
registerEventHandler("mainLoop","kitorLabels")
`.replaceAll('\n','<br/>')
 const script=Buffer.concat([d.subarray(j,j+len-1),Buffer.from(lua+'\0')])
 edits.push({start:j-4,end:j+len,data:Buffer.concat([u(script.length),script])})
 let cursor=0
 const chunks:Buffer[]=[]
 for(const {start,end,data} of edits.sort((a,b)=>a.start-b.start)){
  assert(start>=cursor)
  chunks.push(d.subarray(cursor,start),data);cursor=end
 }
 const raw=Buffer.concat([...chunks,d.subarray(cursor)]),z=deflateSync(raw)
 h.writeUInt32LE(raw.length,i+8);h.writeUInt32LE(z.length,i+12)
 return {vis:Buffer.concat([h,z]),files}
}
if(import.meta.main){
 const {vis,files}=artwork(read(process.argv[2]!),process.argv[3]==='win'?'win':'mac')
 writeFileSync(process.argv[4]!,vis)
 for(const [name,data] of files)writeFileSync(process.argv[5]+'/'+name,data)
}
