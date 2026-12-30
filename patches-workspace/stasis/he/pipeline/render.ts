import {flag} from './israel.ts'
import {windowsFlag} from './windows-flag.ts'
import {frames} from '../assets/israel.ts'
import {artwork} from './art.ts'
export function render(candidate:Buffer,edition:'mac'|'win'){
 const menu=edition==='mac'?flag(candidate):windowsFlag(candidate)
 const {vis,files}=artwork(menu,edition)
 return {out:vis,tiles:new Map([...frames(),...files])}
}
