import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { lua, lauxlib, lualib, to_luastring, to_jsstring } = createRequire(import.meta.url)("fengari");
const source = ["mode", "native-language"].map(name => readFileSync("runtime/" + name + ".lua", "utf8")).join("\n");
const harness = `
local hebrewEnabled,logical=true,true
local preferencePath,saved="prefs","HE\\n"
local drawingChoices=true
local langVar={"DE","EN"}
local calls,starts,changes,panels=0,0,0,0
local selected,fail,temp
local function changeTexts(value)
 logical=value
 changes=changes+1
end
local function updatePanel() panels=panels+1 end
local function record() end
local io={open=function(path,mode)
 assert(path=="prefs.new" and mode=="w")
 if fail=="open" then return nil end
 return {
  write=function(_,value) temp=value return fail~="write" end,
  close=function() return fail~="close" end
 }
end}
local os={
 rename=function(src,dst)
  assert(src=="prefs.new" and dst=="prefs")
  if fail=="rename" then return false end
  saved=temp
  temp=nil
  return true
 end,
 remove=function(path) assert(path=="prefs.new") temp=nil end
}
local lang_DataTable={{"DE","DE",1},{"EN","EN",1},{"IT","IT",1},[9]={"ES","ES",1}}
local userSelectedSub,userSelectedSubValue="EN",2
local userSelectedDub="IT"
local moves,scene,label=0,339
local flag={setValue=function(self,_,value) self.value=value end,getBool=function(self) return self.value end}
local Conditions={sys_lang_move_sub_flag=flag}
local function moveLangSubAni(direction)
 moves=moves+1
 userSelectedSubValue=userSelectedSubValue+(direction=="forward" and 1 or -1)
 userSelectedSub=lang_TempSubTable[userSelectedSubValue]
 flag.value=false
 return direction
end
local game={getLink=function() return {getId=function() return {id=scene} end} end}
local modeControls={{[6]=40},{[6]=50}}
local function show(row,x,y)
 assert(x==945 and y==808-row[6]/2)
 label=row
end
local function readPreferenceMode() return saved:match("%u+") end
local items={{1,2,3,4,5,6,7,8,9},{1,2,3,4,5,6,7,8,9}}
local menuArt={{1,2,3,4,5,6,7,8,9}}
local modeRows={{{"plain",10,20},{"selective",11,21}}}
local modeHints={{{"hint",10,20},{"marked",11,21}}}
local function startLangAnimations(arg)
 starts=starts+1
 assert(table.concat(lang_DataTable[10],",")=="XX,HE,1")
 local voices,subs={},{}
 for _,row in pairs(lang_DataTable) do
  if row[1]~="XX" then voices[#voices+1]=row[1] end
  subs[#subs+1]=row[2]
 end
 table.sort(voices)
 table.sort(subs)
 lang_TempDubTable,lang_TempSubTable=voices,subs
 for i,code in ipairs(subs) do if code==userSelectedSub then userSelectedSubValue=i end end
 if arg=="fail" then error("animation failed") end
 return arg
end
local function setSelectLanguage(choice,arg)
 calls=calls+1
 selected=choice
 return arg
end
local draws,begins,finishes,visible=0,0,0,false
local function kitorDraw() draws=draws+1 visible=true end
local nativeMode
local speech={
 mode=function(value) nativeMode=value end,
 begin=function() begins=begins+1 visible=false end,
 finish=function() finishes=finishes+1 end
}
`;

function run(script: string, preference = "HE") {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  try {
    const profile = `saved="${preference}\\n"`;
    const status = lauxlib.luaL_dostring(L, to_luastring([harness, profile, source, script].join("\n")));
    if (status !== lua.LUA_OK) assert.fail(to_jsstring(lua.lua_tostring(L, -1)));
  } finally {
    lua.lua_close(L);
  }
}

test("reopening adds two adjacent Hebrew positions only to subtitles", () => {
  run(`
 userSelectedDub,userSelectedSub="IT","EN"
 for i=1,3 do
  assert(startLangAnimations(i)==i)
  assert(userSelectedDub=="IT" and userSelectedSub=="HE" and userSelectedSubValue==5)
  assert(table.concat(lang_TempDubTable,",")=="DE,EN,ES,IT")
  assert(table.concat(lang_TempSubTable,",")=="DE,EN,ES,HE,HE,IT")
  assert(not lang_DataTable[10] and not lang_DataTable[8])
 end
 userSelectedSub,userSelectedSubValue="ES",3
 startLangAnimations()
 assert(starts==4 and userSelectedSub=="ES" and userSelectedSubValue==3)
 userSelectedSub="IT"
 startLangAnimations()
 assert(userSelectedSubValue==6)
 `);
});

test("arrows preview distinct labels and only confirmation changes the display mode", () => {
  run(`
 startLangAnimations()
 kitorDraw()
 assert(label==modeControls[2])
 moveLangSubAni("back")
 kitorDraw()
 assert(label==modeControls[1] and moves==0 and not flag.value)
 assert(partial and nativeMode and saved=="HE\\n")
 items[1].sprite,menuArt[1].hover=true,true
 setSelectLanguage("IT|HE")
 assert(selected=="IT|EN" and saved=="PLAIN\\n" and not partial and not nativeMode)
 assert(items[1][4]=="plain" and menuArt[1][4]=="hint")
 assert(not items[1].sprite and not menuArt[1].hover)
 assert(table.concat(items[2],",")=="1,2,3,4,5,6,7,8,9")
 assert(table.concat(items[1],",")=="1,2,3,plain,10,20,7,8,9")
 userSelectedSub="EN"
 startLangAnimations()
 assert(userSelectedSubValue==4)
 moveLangSubAni("forward")
 assert(userSelectedSubValue==5 and moves==0)
 assert(moveLangSubAni("forward")=="forward" and userSelectedSub=="IT")
 moveLangSubAni("back")
 assert(userSelectedSubValue==5 and moves==2)
 setSelectLanguage("IT|HE")
 assert(saved=="HE\\n" and partial and nativeMode and items[1][4]=="selective")
 assert(menuArt[1][4]=="marked" and userSelectedDub=="IT")
 label=nil
 scene=100
 kitorDraw()
 assert(not label)
 `);
});

test("a failed animation restores the sparse language table and propagates the error", () => {
  run(`
 local original={}
 for i,row in pairs(lang_DataTable) do original[i]=row end
 local ok,message=pcall(startLangAnimations,"fail")
 assert(not ok and message:match("animation failed"))
 for i,row in pairs(lang_DataTable) do assert(original[i]==row) end
 for i,row in pairs(original) do assert(lang_DataTable[i]==row) end
 assert(startLangAnimations("retry")=="retry")
 `);
});

test("mixed subtitle choices keep each original voice and forward stock languages", () => {
  run(`
 for _,dub in ipairs({"DE","EN","IT","ES"}) do
  for _,sub in ipairs({"HE","DE","IT","ES","EN"}) do
   local before=calls
   assert(setSelectLanguage(dub.."|"..sub,42)==42)
   assert(calls==before+1 and selected==dub.."|"..(sub=="HE" and "EN" or sub))
   assert(hebrewEnabled==(sub~="EN") and logical==hebrewEnabled)
   assert(saved==(hebrewEnabled and "HE\\n" or "EN\\n"))
  end
 end
 assert(not drawingChoices and panels==4)
 `);
});

test("profile reload restores plain Hebrew at the first position", () => {
  run(`
 lang_ReadFromProfile="DE|EN"
 setSelectLanguage("loaded")
 startLangAnimations()
 assert(selected=="loaded" and hebrewEnabled and not nativeMode and not partial)
 assert(userSelectedSub=="HE" and userSelectedSubValue==4 and items[1][4]=="plain")
 `, "PLAIN");
});

test("profile reload honors the stored display preference for the English slot", () => {
  run(`
 lang_ReadFromProfile="IT|EN"
 setSelectLanguage("loaded")
 assert(selected=="loaded" and hebrewEnabled and changes==0)
 setSelectLanguage("IT|EN")
 setSelectLanguage("loaded")
 assert(selected=="loaded" and not hebrewEnabled and changes==1)
 lang_ReadFromProfile="ES|HE"
 setSelectLanguage("loaded")
 assert(selected=="ES|EN" and hebrewEnabled and saved=="HE\\n")
 lang_ReadFromProfile="DE|IT"
 setSelectLanguage("loaded")
 assert(selected=="loaded" and changes==2)
 `);
});

test("failed preference writes roll back display without confirming the selection", () => {
  run(`
 for _,mode in ipairs({"open","write","close","rename"}) do
  fail=mode
  setSelectLanguage("DE|EN")
  assert(logical and hebrewEnabled and saved=="HE\\n" and not temp and calls==0)
 end
 assert(changes==8 and panels==0)
 startLangAnimations()
 moveLangSubAni("back")
 setSelectLanguage("DE|HE")
 assert(partial and nativeMode and saved=="HE\\n" and calls==0)
 `);
});

test("disabled and foreign subtitle frames clear previously visible lines", () => {
  run(`
 kitorDraw()
 assert(visible)
 langVar[2]="IT"
 kitorDraw()
 assert(not visible)
 langVar[2]="EN"
 kitorDraw()
 assert(visible)
 setSelectLanguage("DE|EN")
 kitorDraw()
 assert(not visible)
 langVar=nil
 kitorDraw()
 assert(draws==2 and begins==5 and finishes==5)
 `);
});
