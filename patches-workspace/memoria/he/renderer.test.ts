import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function exercise(body: string) {
  const output = execFileSync("node_modules/.bin/fengari", ["-e", body + '\nprint("verified")'], {
    encoding: "utf8",
  });
  assert.equal(output.trim(), "verified");
}

test("a failed installation restores native text, and English bypasses all editing", () => {
  const apply = readFileSync("renderer/apply.lua", "utf8");
  exercise(`
 ${readFileSync("renderer/language.lua", "utf8")}
 local assets,modulePath,rows,choices,dynamic="","",{},{},{}
 local mode="English"
 local calls,attachments=0,0
 local function memoriaTrace() end
 local function entry(value)
  return {original=value,blank=" ",link={value=value,
   getStr=function(self)return self.value end,
   setValue=function(self,k,v)self.value=v end}}
 end
 local a,b=entry("first"),entry("second")
 local function collect()
  calls=calls+1
  return {[2]=a,[7]=b}
 end
 io.open=function(path)
  if path=="ranges.json" then return nil end
  if path=="images.json" then return {read=function()return '{"2":"2","7":"7","9999901":"9999901","9999902":"9999902"}' end,close=function()end} end
  if path=="text-language" then
   return {read=function()return mode end,close=function()end}
  end

  return {read=function()return string.char(137,80,78,71,13,10,26,10) end,close=function()end}
 end
 local fail=true
 local function attach()
  if mode=="English" then assert(a.link.value=="first" and b.link.value=="second") return end
  attachments=attachments+1
  assert(a.link.value==" " and b.link.value==" ")
  if fail then error("attachment failed") end
 end
 local function start()
 ${apply}
 end
 start()
 assert(calls==1 and attachments==0 and a.link.value=="first")
 mode="Hebrew"
 local open=io.open
 io.open=function(path)if path=="7.png" then return nil end return open(path) end
 start()
 assert(calls==2 and attachments==0 and a.link.value=="first" and b.link.value=="second")
 io.open=open
 start()
 assert(attachments==1 and a.link.value=="first" and b.link.value=="second")
 fail=false
 start()
 assert(attachments==2 and a.link.value==" " and b.link.value==" ")
 `);
});

test("shared language rows are checked through both object IDs before mutation", () => {
  exercise(`
 local record={getId=function()return {id=21} end,getStr=function()return "Hi" end,
   getLink=function(self)return {getId=function()return {id=1} end} end}
 local function object(id)
  return {getId=function()return {tableId=14,id=id} end,isEmpty=function()return false end,
    getLinks=function()return {record} end}
 end
 local game={getLinks=function(self,key)if key==117 then return {object(11),object(12)} end end}
 local changes={["text/11/21"]={"Hi"},["text/12/21"]={"Hi"}}
 local function collect()
 ${readFileSync("traverse.lua", "utf8")}
 end
 local targets=collect()
 assert(targets[21].blank=="  " and next(targets,21)==nil)
 changes["text/12/21"]={"Wrong"}
 assert(not pcall(collect))
 changes["text/12/21"]={"Hi"}
 changes["text/13/21"]={"Hi"}
 assert(not pcall(collect))
 `);
});

test("language choice persists and failed preferences revert all text", () => {
  exercise(`
 ${readFileSync("renderer/language.lua", "utf8")}
 local files={}
 local fail=false
 io.open=function(path,mode)
  if mode=="r" and not files[path] then return nil end
  return {
   read=function()return files[path] end,
   write=function(self,value)files[path]=value return self end,
   close=function()return true end
  }
 end
 os.remove=function(path)files[path]=nil end
 os.rename=function(a,b)if fail then return false end files[b]=files[a] files[a]=nil return true end
 local link={setValue=function(self,k,v)self.v=v end,getStr=function(self)return self.v end}
 local entries={{link=link,original="New Game",blank=" "}}
 local p=languagePreference("pref",entries)
 p.apply(p.enabled())
 assert(link.v==" ")
 assert(p.switch(false) and link.v=="New Game")
 p=languagePreference("pref",entries)
 assert(not p.enabled())
 fail=true
 assert(not p.switch(true) and link.v=="New Game" and not p.enabled() and not files["pref.new"])
 fail=false
 assert(p.switch(true) and link.v==" " and languagePreference("pref",entries).enabled())
 `);
});

test("picker is limited to the subtitle page and leaves other clicks to the game", () => {
  exercise(`
 local scene="sys_options"
 local mode=true
 local x=850
 local old=0
 local selected=""
 local visible={}
 local function memoriaTrace() end
 function registerEventHandler()end
 function getTextInCurrentDisplayLanguage()return "EN|EN" end
 function getObject()return {getBool=function()return true end} end
 function getCursorPos()return {x=x,y=700}end
 function mouseEvtHandler()old=old+1 end
 eEvtMouseLeftButtonUp=7
 game={getLink=function()return {getName=function()return scene end}end}
 package.loadlib=function(path,name)
  return function()
   local d=name:match("digit_(%d)")
   if d then selected=selected..d
   elseif name=="memoria_reset" then selected=""
   elseif name=="memoria_hide" then visible[selected]=nil
   elseif name=="memoria_show" then visible[selected]=true
   elseif name=="memoria_disabled" then visible[selected]="dim" end
  end
 end

 ${readFileSync("renderer/choices.lua", "utf8")}
 ${readFileSync("renderer/localized.lua", "utf8")}
 ${readFileSync("renderer/events.lua", "utf8")}
 attach("rows",{english="2",hebrew="1"},{enabled=function()return mode end,switch=function(v)mode=v return true end})
 local t={getName=function()return "Id: 857 - Settings" end}
 mouseEvtHandler(7)
 assert(old==1 and mode)
 memoriaStart(t)
 assert(visible["1"]==true and visible["2"]=="dim")
 mouseEvtHandler(7)
 memoriaFrame()
 assert(not mode and visible["1"]=="dim" and visible["2"]==true)
 x=1060
 mouseEvtHandler(7)
 assert(mode and old==1)
 memoriaStart({getName=function()return "Id: 906 - obj_headline" end})
 assert(not next(visible))
 memoriaStop(t)
 assert(not next(visible))
 mouseEvtHandler(7)
 assert(old==2)
 `);
});

test("filtered choices use original table identity, validate source and clear stale branches", () => {
  exercise(`
 local function memoriaTrace()end
 ${readFileSync("renderer/choices.lua", "utf8")}
 local changed={}
 local enabled=true
 function getObject(name)
  return {getInt=function()return name=="Values[sys_current_dialogue]" and 102 or 1 end,
   setValue=function(self,k,v)changed[name]=v end}
 end
 function setup_choices()changed={} end
 language="english"
 local first={english="Yes"}
 local second={english="Yes"}
 local leave={english="Bye"}
 dialogue={D102={MC1={["01"]=first,["02"]=second,ende=leave}}}
 local textures={["D102/MC1/01"]={"1","Yes"},["D102/MC1/02"]={"2","Yes"},["D102/MC1/ende"]={"3","Bye"}}
 local slots,option=installChoices(textures,function()return enabled end)
 current_menu={second,exit=leave}
 setup_choices()
 assert(option("11695")=="2" and option("12477")=="3")
 assert(changed["Values[sys_button_exit_caption]"]=="   ")
 current_menu={first}
 setup_choices()
 assert(option("11695")=="1" and not option("12477"))
 first.english="Different"
 setup_choices()
 assert(not option("11695") and not next(changed))
 current_menu={second}
 enabled=false
 setup_choices()
 assert(not option("11695") and not next(changed))
 enabled=true
 language="german"
 setup_choices()
 assert(not option("11695") and not next(changed))
 `);
});

test("dynamic text follows exact current values and keeps unrelated content untouched", () => {
  exercise(`
 ${readFileSync("renderer/localized.lua", "utf8")}
 local values={sys_storylog_text="A story",sys_storylog_hinttext="A hint",
  sys_storylog_hinttext_more="A hint",sys_extras_achievement_title="Title",
  sys_extras_achievement_desc="Body",display_achievement_text="Title"}
 function getObject(name)
  return {getStr=function()return values[name:match("%[(.+)%]")] end}
 end
 local fields,resolve=observeLocalized({
  sys_storylog_text_1_1={"1","A story"},sys_hinttext_2_1={"2","A hint"},
  sys_achievement_title_1={"3","Title","5"},sys_achievement_desc_1={"4","Body"}
 })
 assert(resolve("70922")=="1" and resolve("71257")=="2" and resolve("70613")=="2")
 assert(resolve("514")=="3" and resolve("70817")=="3")
 assert(resolve("31161")=="5")
 for i=74829,74836 do assert(resolve(tostring(i))=="5") end
 values.sys_extras_achievement_desc="Other"
 assert(not resolve("74829"))
 values.sys_storylog_hinttext="A story"
 assert(not resolve("71257"))
 values.sys_storylog_text="A story "
 assert(not resolve("70922") and not resolve("0"))
 assert(values.display_achievement_text=="Title")
 `);
});

test("disambiguated speech events use separate IDs and revert to shipped names", () => {
  exercise(`
 local originals={[75600]="Id: 72608 - copied",[72608]="Id: 72608 - original",
   [75625]="Text",[75626]="Text",[75627]="Text"}
 local objects,changes={},{}
 local function make(id,name)
  local link={getId=function()return {id=id+100000} end,
    value="Line "..id,getStr=function(self)return self.value end,
    setValue=function(self,k,v)self.value=v end,
    getLink=function()return {getId=function()return {id=1}end}end}
  changes["text/"..id.."/"..(id+100000)]={link.value}
  return {name=name,getName=function(self)return self.name end,
   setName=function(self,n)self.name=n end,isEmpty=function()return false end,
   getId=function()return {id=id,tableId=14} end,getLinks=function()return {link} end}
 end
 for id,name in pairs(originals)do objects[#objects+1]=make(id,name)end
 local game={getLinks=function(self,k)if k==117 then return objects end end}
 local function collect()
 ${readFileSync("traverse.lua", "utf8")}
 end
 ${readFileSync("renderer/language.lua", "utf8")}
 io.open=function()return nil end
 local targets,names=collect()
 assert(#names==4)
 local pref=languagePreference("test",targets,names)
 pref.apply(true)
 for _,obj in ipairs(objects)do
  assert(obj.name:match("^Id: (%d+)")==tostring(obj:getId().id))
 end
 pref.apply(false)
 for _,obj in ipairs(objects)do assert(obj.name==originals[obj:getId().id]) end
 `);
});

test("target and held overlays transfer without duplicates and clear in English", () => {
  exercise(`
 local selected=""
 local visible={}
 local enabled=true
 local links={}
 T686=686 T687=687 T469=469
 local function item(kind,id)
  return {isEmpty=function()return false end,getId=function()return {tableId=kind,id=id}end}
 end
 game={getLink=function(self,k)
  if k==469 then return {getName=function()return "1001" end} end
  return links[k]
 end}
 function registerEventHandler()end
 function mouseEvtHandler()end
 function getTextInCurrentDisplayLanguage()return "EN|EN" end
 function getObject()return {getBool=function()return false end}end
 local function memoriaTrace()end
 package.loadlib=function(path,name)
  return function()
   local d=name:match("digit_(%d)")
   if d then selected=selected..d
   elseif name=="memoria_reset" then selected=""
   elseif name=="memoria_hide" then visible[selected]=nil
   elseif name=="memoria_held" then visible[selected]="held"
   elseif name=="memoria_target" then visible[selected]="target" end
  end
 end
 ${readFileSync("renderer/choices.lua", "utf8")}
 ${readFileSync("renderer/localized.lua", "utf8")}
 ${readFileSync("renderer/events.lua", "utf8")}
 attach("rows",{a="1",b="2"},{enabled=function()return enabled end},{},{},{["6:1"]="a",["0:1"]="b"})
 links[687]=item(6,1)
 memoriaFrame()
 assert(visible["1"]=="target")
 links[686]=links[687]
 memoriaFrame()
 assert(visible["1"]=="held")
 links[687]=item(0,1)
 memoriaFrame()
 assert(visible["1"]=="held" and visible["2"]=="target")
 links[686],links[687]=links[687],links[686]
 memoriaFrame()
 assert(visible["1"]=="target" and visible["2"]=="held")
 enabled=false
 memoriaFrame()
 assert(not next(visible))
 `);
});

test("staged labels preserve engine volume, version and credit break controls", () => {
  exercise(`
 local changes={}
 local objects={}
 local function record(id,text)
  local link={getId=function()return {id=id} end,getStr=function()return text end,
    getLink=function()return {getId=function()return {id=1}end}end}
  changes["text/"..id.."/"..id]={text}
  objects[#objects+1]={getId=function()return {id=id,tableId=14} end,
   isEmpty=function()return false end,getLinks=function()return {link} end}
 end
 record(970,"Voice (<v=volume_speech> %)")
 record(856,"<vs=GameVersion> - Developer Mode")
 record(56681,"Role<br/>Name<br/><br/>Role")
 local game={getLinks=function(self,k)if k==117 then return objects end end}
 local function collect()
 ${readFileSync("traverse.lua", "utf8")}
 end
 local targets=collect()
 assert(targets[970].blank=="(<v=volume_speech> %)")
 assert(targets[856].blank=="<vs=GameVersion>")
 assert(targets[56681].blank==" <br/> <br/> <br/> ")
 `);
});

test("movie selector keeps stock audio, subtitles off and non-English display modes", () => {
  exercise(`
 local mode,shown,lang=true,true,"EN|EN"
 local movie=false
 local values={}
 T737=737 T738=738
 game={setValue=function(self,k,v)values[k]=v end}
 function setVideoLanguage()
  game:setValue(T738,"German")
  game:setValue(T737,shown and lang or "")
 end
 local function memoriaTrace()end
 function mouseEvtHandler()end
 function registerEventHandler()end
 function getTextInCurrentDisplayLanguage()return lang end
 function getObject()return {getBool=function()return shown end}end
 package.loadlib=function(_,name)
  return function()
   if name=="memoria_movies_on" then movie=true end
   if name=="memoria_movies_off" then movie=false end
  end
 end
 ${readFileSync("renderer/choices.lua", "utf8")}
 ${readFileSync("renderer/localized.lua", "utf8")}
 ${readFileSync("renderer/events.lua", "utf8")}
 attach("rows",{},{enabled=function()return mode end})
 setVideoLanguage()
 assert(movie and values[737]=="" and values[738]=="German")
 mode=false setVideoLanguage()
 assert(not movie and values[737]==lang and values[738]=="German")
 mode=true shown=false setVideoLanguage()
 assert(not movie and values[737]=="")
 shown=true lang="DE|DE" setVideoLanguage()
 assert(not movie and values[737]==lang)
 `);
});

test("packed image offsets are checked before changing game text", () => {
  exercise(`
 local assets,modulePath,rows,choices,dynamic="","",{},{},{}
 local function memoriaTrace()end
 local function collect()return {[1]={}}end
 local valid=true
 local installed=false
 local function languagePreference()return {enabled=function()return true end,apply=function()installed=true end}end
 local function attach()end
 local data=string.char(137,80,78,71,13,10,26,10)
 local function stream(value)
  return {read=function()return value end,close=function()end,
  seek=function(self,mode,offset)if mode=="end" then return 8 end return offset end}
 end
 io.open=function(path)
  if path=="images.json" then return stream('{"1":"7","9999901":"7","9999902":"7"}') end
  if path=="ranges.json" then return stream(valid and '{"7":[0,8]}' or '{"7":[1,8]}') end
  if path=="images.bin" then return stream(data) end
 end
 local function start()
 ${readFileSync("renderer/apply.lua", "utf8")}
 end
 valid=false start() assert(not installed)
 valid=true start() assert(installed)
 `);
});
