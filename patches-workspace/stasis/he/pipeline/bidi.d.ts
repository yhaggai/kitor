declare module 'bidi-js' {
 type Levels={levels:Uint8Array,paragraphs:unknown[]}
 export default function bidi():{
  getEmbeddingLevels(s:string,dir:'rtl'|'ltr'):Levels
  getReorderedIndices(s:string,l:Levels):number[]
  getMirroredCharacter(s:string):string|null
 }
}
