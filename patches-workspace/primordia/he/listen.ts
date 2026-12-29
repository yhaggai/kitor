import {unpack} from './archive.ts'
import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const files=unpack(readFileSync(process.argv[2]))
const missing=process.argv.slice(3).filter(name=>!files.has(name+".ogg"))
if(missing.length)throw Error("Missing speech clips "+missing.join(", "))
const clips=process.argv.slice(3).map(name=>execFileSync('ffmpeg',['-loglevel','error','-i','pipe:0','-ar','16000','-ac','1','-f','s16le','pipe:1'],{maxBuffer:8e6,input:files.get(name+'.ogg')!.bytes}))
writeFileSync('samples/voices.wav',execFileSync('ffmpeg',['-loglevel','error','-f','s16le','-ar','16000','-ac','1','-i','pipe:0','-f','wav','pipe:1'],{input:Buffer.concat(clips),maxBuffer:8e6}))
