import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { lua, lauxlib, lualib, to_luastring, to_jsstring } = createRequire(import.meta.url)(
  "fengari"
);
const source = (name: string) => readFileSync("runtime/" + name + ".lua", "utf8");
function run(script: string) {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  try {
    const status = lauxlib.luaL_dostring(L, to_luastring(script));
    if (status !== lua.LUA_OK) assert.fail(to_jsstring(lua.lua_tostring(L, -1)));
  } finally {
    lua.lua_close(L);
  }
}
const harness =
  `
local scene,panel,langVar=176,"main",{"","EN"}
local game={getLink=function()return {getId=function()return {id=scene}end}end}
local hebrewEnabled,logical=true,true
local function changeTexts(v)logical=v end
local refreshCount,failWrite,failRefresh=0,false,false
local Actions={[4767]={isEmpty=function()return false end,getId=function()return {id=12975}end}}
local function startAction(action)
 assert(action==Actions[4767])
 refreshCount=refreshCount+1
 return not failRefresh
end
local function record()end
local function readPreference()return logical end
local function updatePanel()end
local preferencePath="fixture"
local io={open=function()return {write=function()return not failWrite end,close=function()return true end}end}
local os={rename=function()return true end}
` +
  source("refresh") +
  "\n" +
  source("picker-ready") +
  "\n";
test("main menu refreshes once per language change and ignores repeat selections", () =>
  run(
    harness +
      `
 assert(canSelect())
 selectTextLanguage(false)
 assert(not logical and not hebrewEnabled and refreshCount==1)
 selectTextLanguage(false)
 assert(refreshCount==1)
 selectTextLanguage(true)
 assert(logical and hebrewEnabled and refreshCount==2)
 panel="inventory"
 assert(not canSelect())
 scene=339
 assert(canSelect())
 selectTextLanguage(false)
 assert(refreshCount==2)
 langVar[2]="DE"
 assert(not canSelect())
`
  ));
test("a rejected refresh or preference write restores the old text selection", () =>
  run(
    harness +
      `
 failRefresh=true
 assert(not pcall(selectTextLanguage,false))
 assert(logical and hebrewEnabled and refreshCount==1)
 failRefresh=false
 failWrite=true
 assert(not pcall(selectTextLanguage,false))
 assert(logical and hebrewEnabled and refreshCount==3)
`
  ));
test("Lua renderer and menu hooks parse together", () =>
  run(
    "assert(load([==[" +
      [
        "original-text",
        "init-ready",
        "variable-text",
        "draw-ready",
        "menu-art",
        "refresh",
        "picker-ready",
      ]
        .map(source)
        .join("\n") +
      "]==]))"
  ));
test("changing English retains empty native fields and every audio reference", () =>
  run(
    `
 local io={open=function()return nil end}
 local items={[27031]={1,"New Game","משחק חדש"}}
 local values={{language=0,text="Neues Spiel",sound="DE"},{language=7,sound="backup"},{language=1,text="New Game",sound="EN"},{language=2,text="Autre",sound="FR"}}
 local function copy()
  local list={}
  for i,v in ipairs(values)do list[i]={language=v.language,text=v.text,sound=v.sound} end
  return list
 end
 local lookups=0
 local function getObject(tuple)
  assert(tuple=="(14,27031)")
  lookups=lookups+1
  return {getId=function()return {id=27031}end,isEmpty=function()return false end,getTexts=copy,
 setValue=function(_,_,v)
  assert(#v==4 and v[2].text=="" and v[2].sound=="backup")
  assert(v[1].text=="Neues Spiel" and v[1].sound=="DE" and v[3].sound=="EN" and v[4].sound=="FR" and v[4].text=="Autre")
  values=v
 end}
 end
` +
      source("original-text") +
      "\n" +
      source("init-ready") +
      `
 assert(ok and hebrewEnabled and values[3].text=="משחק חדש")
 assert(changeTexts(false)==1 and values[3].text=="New Game")
 assert(changeTexts(true)==1 and values[3].text=="משחק חדש")
 values[3].text="unexpected change"
 assert(not pcall(changeTexts,false))
 assert(values[3].text=="unexpected change")
 assert(lookups==1)
`
  ));
test("renderer attachment loads once and restores English on missing hooks or load errors", () =>
  run(`
 local ok,enabled,loads=true,true,0
 local function changeTexts(value) enabled=value end
 local function attach()
 ${source("attach")}
 end
 local function requireRenderer(name)
  assert(name=="lua/io")
  loads=loads+1
  if loads==1 then kitorDraw=function() end end
  if loads==3 then error("unavailable") end
 end
 require=requireRenderer
 attach()
 attach()
 assert(loads==1 and enabled and kitorDraw)
 kitorDraw=nil
 attach()
 assert(loads==2 and not enabled)
 enabled=true
 attach()
 assert(loads==3 and not enabled)
 ok=false
 attach()
 assert(loads==3)
 `));
test("runtime hints and video titles resolve exact English values and leave other languages intact", () =>
  run(
    `
local hebrewEnabled,langVar=true,{"","EN"}
local menuArt,hintImages={},{}
local Values={}
for _,name in ipairs({"show_hint","sys_extras_tipps_desc","sys_extras_video_title"})do
 Values[name]={getStr=function(self)return self.v end,setValue=function(self,_,v)self.v=v end}
end
local sys_hintsTable,sys_TipsTable,sys_VideoTable={},{},{}
local function populate(source,n,offset)
 for i=1,n do source[i]={nil,"sample"..i} menuArt[offset+i]={} end
end
populate(sys_TipsTable,10,1)
populate(sys_hintsTable,12,11)
populate(sys_VideoTable,24,23)
local function kitorTick()end
local function getHint(i)Values.show_hint.v="sample"..i end
local function getExtrasVideoTitle(i)Values.sys_extras_video_title.v="sample"..i end
local function record(_,msg)error(msg)end
` +
      source("variable-text") +
      "\n" +
      source("menu-art") +
      `
kitorTick()
for i=1,12 do getHint(i) assert(variableRow(64947)==menuArt[11+i] and variableRow(64949)==menuArt[11+i]) end
for i=1,24 do getExtrasVideoTitle(i) assert(variableRow(61634)==menuArt[23+i] and variableRow(127957)==menuArt[23+i]) end
getExtrasVideoTitle(31)
assert(variableRow(61634)==nil and Values.sys_extras_video_title.v=="sample31")
langVar[2]="DE"
getHint(1)
assert(Values.show_hint.v=="sample1" and variableRow(64947)==nil)
`
  ));
