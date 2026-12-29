import {test} from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from './clusters.ts'
test('RTL preserves the full building code reference and separate floor count',()=>{
 const line=prepare('&421 ס 119.3(b)(1)(A) א 14 ב')
 assert.equal(line.slice(0,5),'&421 ')
 assert.equal([...line.slice(5)].reverse().join(''),'ב 14 א 119.3(b)(1)(A) ס')
 assert.equal([...prepare('(א 51 ב)')].reverse().join(''),'(ב 51 א)')
})
test('code fragments retain leading zeros and thousands stay grouped',()=>{
 assert.equal([...prepare('03067, 440, ו-26.')].reverse().join(''),'.26-ו ,440 ,03067')
 assert.equal([...prepare('כ-83,000')].reverse().join(''),'83,000-כ')
})
test('maintenance form identifier stays intact as a single Latin run',()=>{
 assert.equal([...prepare('א 27b-6 ב')].reverse().join(''),'ב 27b-6 א')
})
test('enclosed speech and nested ordinance numbers survive RTL',()=>{
 assert.equal([...prepare('<א 889-B(1)(c) ב>')].reverse().join(''),'<ב 889-B(1)(c) א>')
})
test('Metropass booth and passenger identifiers survive RTL',()=>{
 const text=prepare('&6 א 47-8b ב H-M/318 ג 5')
 assert.equal(text.slice(0,3),'&6 ')
 assert.equal([...text.slice(3)].reverse().join(''),'5 ג H-M/318 ב 47-8b א')
})
test('archive version, votes and inference codes keep their order',()=>{
 assert.equal([...prepare('<א .7.>')].reverse().join(''),'<..7 א>')
 assert.equal([...prepare('א .7 (ב).')].reverse().join(''),'.(ב) .7 א')
 assert.equal([...prepare('א (1.A) <ב 3-2>')].reverse().join(''),'<3-2 ב> (1.A) א')
})
test('kiosk query keeps its original word order inside Hebrew speech',()=>{
 const text=prepare('&1214 א MEMORIOUS MANBUILT ב')
 assert.equal(text.slice(0,6),'&1214 ')
 assert.equal([...text.slice(6)].reverse().join(''),'ב MEMORIOUS MANBUILT א')
})
test('standalone code groups stay in spoken order with original spacing',()=>{
 const text=prepare('&38 7510     4803')
 assert.equal(text.slice(0,4),'&38 ')
 assert.equal([...text.slice(4)].reverse().join(''),'7510     4803')
})
test('padded speech keeps the leading space and the entire voice cue',()=>{
 assert.equal(prepare(' &753 א 123'),' &753 א 321')
})
test('Latin credit lines keep surnames, aliases, punctuation and spaces',()=>{
 for(const credit of ['Stuart "Sslaxx" Moore',"Dimitrios 'James' Thanasias-Spanos",'Kim Boekbinder & Mark Yohalem','Irina Pinjaeva ',"'Dreams of Green'"]){
  assert.equal([...prepare(credit)].reverse().join(''),credit)
 }
 assert.equal([...prepare('א Victor Pflug')].reverse().join(''),'Victor Pflug א')
 assert.equal([...prepare('Sarah Elmaleh: א')].reverse().join(''),'א :Sarah Elmaleh')
})
