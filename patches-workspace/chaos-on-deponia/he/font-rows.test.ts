import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { test } from "node:test";
import { choiceMask, speechRow } from "./font-rows.ts";

const { lua, lauxlib, lualib, to_luastring, to_jsstring } = createRequire(import.meta.url)("fengari");
const source = (name: string) => readFileSync("runtime/" + name + ".lua", "utf8");

test("choice masks pad between invisible glyphs and retain only an existing pause", () => {
  const mask = choiceMask("בחירה");
  assert.match(mask, /^א +א$/u);
  assert.equal(choiceMask("בחירה<pa>"), mask + "<pa>");
});

test("speech rows retain logical Hebrew and separate timing from display", () => {
  const text = "שָׁלוֹם, 42!";
  assert.deepEqual(speechRow(text + "<p200ms>", false, "#ffcf40", {style:"Rufus", role:"Rufus"}),
    [text, 790, 32, "#ffcf40", 240, "Rufus", "Rufus"]);
  assert.deepEqual(speechRow(text + "<pa>", true, "#ffffff"),
    [text, 1600, 32, "#ffffff", 360, "fallback", "unverified"]);
  assert.throws(() => speechRow("<pa>", false, "#ffffff"));
  assert.throws(() => speechRow(text + "<unknown>", false, "#ffffff"));
});

const harness = `
local missing
local scene,visible,number,slot,x,y=100,{},0
local calls={}
local function record(name,message)
 assert(not name:match("error"),message)
end
local function textStartedEvtHandler(t,arg) calls[t]=arg return arg end
local function textStoppedEvtHandler(t,arg) calls[t]=nil return arg end
local function text(id,instance)
 return {
  pos={x=320,y=500},
  getName=function() return "Id: "..id end,
  getId=function() return {id=instance} end,
  getPoint=function(self) return self.pos end,
  getLink=function() return {isEmpty=function() return true end} end
 }
end
local game={getLink=function() return {
 getId=function() return {id=scene} end,
 isEmpty=function() return true end
} end}
local graphics={setDrawFunc=function() end}
local function registerEventHandler() end
local items={[11]={[4]=11,[7]=0},[12]={[4]=12,[7]=-2}}
local hebrewEnabled,langVar=true,{"","EN"}
local exports={
 movies_on=function() moviesEnabled=true end,
 movies_off=function() moviesEnabled=false end,
 selective=function() nativeMode="selective" end,
 plain=function() nativeMode="plain" end,
 reset=function() number=0 end,
 slot=function() slot=number end,
 horizontal=function() x=number end,
 anchor=function() y=number end,
 show=function() visible[slot]={number,x,y} end,
 hide=function() visible[number]=nil end
}
for i=0,9 do exports["digit_"..i]=function() number=number*10+i end end
package.loadlib=function(path,name)
 assert(path=="@executable_path/../Resources/chaos-he/rows.so")
 return exports[name:sub(7)]
end
local io={open=function(path)
 assert(path=="chaos-he/strings.json")
 local lines={' "11":["א"],',' "12":["ב"]'}
 local i=0
 return {lines=function() return function()
  i=i+1
  if i==2 and missing then return nil end
  return lines[i]
 end end,close=function() end}
end}
`;

function run(script: string) {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  try {
    const status = lauxlib.luaL_dostring(L, to_luastring(harness + script));
    if (status !== lua.LUA_OK) assert.fail(to_jsstring(lua.lua_tostring(L, -1)));
  } finally {
    lua.lua_close(L);
  }
}

test("missing commentary key aborts before installing hooks", () => {
  run(`
 missing=true
 local original=textStartedEvtHandler
 local function install()
 ${source("speech")}
 ${source("draw-ready")}
 end
 install()
 assert(textStartedEvtHandler==original and next(visible)==nil)
 `);
});

test("a missing hover key stops UI preflight", () => {
  run(`
 items[13]={[4]=1000013,[7]=-1,[9]=2000013}
 local open=io.open
 io.open=function(path)
  local file=open(path)
  local lines=file.lines()
  file.lines=function() return function()
   local line=lines()
   if line then return line end
   if not missing then missing=true return ' "1000013":["א"]' end
  end end
  return file
 end
 local reason
 local function print(_,message) reason=message end
 local function install()
 ${source("speech")}
 error("Unexpected install")
 end
 install()
 assert(reason:match("Missing UI 13"))
 `);
});

test("UI and hover keys use independent slots while credits follow signed motion", () => {
  run([source("speech"),source("draw-ready"),`
 local row={[4]=1000013,[5]=240,[6]=36,[7]=-1,[9]=2000013}
 local roll={[4]=1000014,[5]=1280,[6]=1500,[7]=-5}
 local credit=text(14,77)
 credit.pos.y=-500
 speech.begin()
 show(row,400,90)
 showRoll(roll,{text=credit})
 speech.finish()
 assert(table.concat(visible[11000013],",")=="1000013,280,90")
 assert(table.concat(visible[11000014],",")=="1000014,320,99500")
 speech.begin()
 show({[4]=row[9],[5]=240,[6]=36},0,1080)
 credit.pos.y=-1500
 showRoll(roll,{text=credit})
 speech.finish()
 assert(not visible[11000013] and not visible[11000014])
 assert(table.concat(visible[12000013],",")=="2000013,15,1038")
 `].join("\n"));
});

test("dialogue skips unavailable choices and sends stable top-left coordinates without pointer sampling", () => {
  run([source("speech"),source("draw-ready"),`
 local parts={}
 for id=13,16 do
  items[id]={[4]=1000000+id,[5]=240,[6]=36,[7]=-1,[9]=2000000+id}
  parts[#parts+1]={
   getBool=function(_,field) return field==VDialogPartAvailable and id~=14 end,
   getLink=function(_,field)
    if field==VDialogPartText then return text(id,id) end
    return {isEmpty=function() return true end}
   end
  }
 end
 VDialogPartText,VDialogPartAvailable="text","available"
 VGameDialog,VGameCurrentCharacter="dialog","character"
 local original=game.getLink
 game.getLink=function(self,field)
  if field==VGameDialog then
   return {isEmpty=function() return #parts==0 end,getLinks=function() return parts end}
  end
  if field==VGameCurrentCharacter then return {getRect=function() return {x=100,y=700} end} end
  return original(self,field)
 end
 Interfaces={[10]={getName=function() return "fixture" end}}
 local samples=0
 function getCursorPos() samples=samples+1 error("Unexpected pointer sampling") end
 local ids={13,15,16}
 for frame=1,2 do
  speech.begin()
  kitorDraw()
  speech.finish()
  assert(not visible[11000014] and not visible[12000014])
  for i,id in ipairs(ids) do
   local key=1000000+id
   local row=visible[10000000+key]
   assert(row and row[1]==key and row[2]==100 and row[3]==700+45*(i-1))
   assert(not visible[12000000+id])
  end
 end
 parts={}
 speech.begin()
 kitorDraw()
 speech.finish()
 assert(next(visible)==nil and samples==0)
 `].join("\n"));
});

test("native choice hit testing uses half-open boundaries in both view orientations", {
  skip: process.platform !== "darwin",
}, () => {
  const directory = mkdtempSync(join(tmpdir(),"choice-test-"));
  const executable = join(directory,"projection");
  try {
    execFileSync("clang", ["-x","objective-c","-framework","Cocoa","-o",executable,"-"], {
      input: `
#import <Cocoa/Cocoa.h>
#import "runtime/choice.h"
#include <stdio.h>
int main(void) {
  for (int flipped=0; flipped<=1; ++flipped) {
    for (int mode=0; mode<3; ++mode) {
      NSRect bounds=mode==0 ? NSMakeRect(0,0,1920,1080) :
                    mode==1 ? NSMakeRect(0,0,1280,800) : NSMakeRect(0,0,2200,1080);
      CGFloat scale=mode==1 ? 2.0/3.0 : 1.0;
      CGFloat dx=mode==2 ? 140 : 0;
      CGFloat dy=mode==1 ? 40 : 0;
      const int xs[]={99,100,1026,1027};
      const int ys[]={699,700,744,745,789,790};
      for (int i=0;i<4;i++) for (int j=0;j<6;j++) {
        CGFloat x=dx+xs[i]*scale;
        CGFloat y=dy+ys[j]*scale;
        NSPoint pointer=NSMakePoint(x, flipped ? y : bounds.size.height-y);
        for (int row=0;row<2;row++) {
          BOOL expected=i>0 && i<3 && j>=1+row*2 && j<3+row*2;
          if (choiceContains(bounds,flipped,pointer,100,700+45*row)!=expected) {
            fprintf(stderr,"Unexpected hit at (%d,%d), row %d, mode %d, flipped %d\\n",
                    xs[i],ys[j],row,mode,flipped);
            return 1;
          }
        }
      }
    }
  }
}
`,
    });
    execFileSync(executable);
  } finally {
    rmSync(directory,{recursive:true,force:true});
  }
});

test("a damaged manifest aborts before changing English text", () => {
  run(`
 local closed,reason,initialized=false,nil,false
 local expectedSpeechChecksum=1
 local function print(_,message) reason=message end
 io.open=function()
  return {
   read=function(_,mode) assert(mode=="*a") return "damaged" end,
   close=function() closed=true end
  }
 end
 local function install()
 ${source("speech")}
 initialized=true
 end
 install()
 assert(closed and reason:match("Damaged speech table") and not initialized)
 `);
});

test("live slots move independently and clear on stop, empty frame, language or scene change", () => {
  run([source("speech"), source("draw-ready"), source("picker-ready"), `
 local a,b,c=text(11,71),text(11,72),text(12,73)
 speech.mode(false)
 assert(nativeMode=="plain")
 speech.mode(true)
 assert(nativeMode=="selective")
 assert(textStartedEvtHandler(a,"a")=="a" and calls[a]=="a")
 textStartedEvtHandler(b)
 textStartedEvtHandler(c)
 b.pos.x=960
 kitorDraw()
 assert(table.concat(visible[71],",")=="11,320,540")
 assert(table.concat(visible[72],",")=="11,960,540")
 assert(table.concat(visible[73],",")=="12,960,50")
 a.pos={x=740,y=200}
 kitorDraw()
 assert(table.concat(visible[71],",")=="11,740,240")
 assert(textStoppedEvtHandler(b,"stop")=="stop" and visible[72]==nil)
 textStoppedEvtHandler(c)
 a.pos={x=0,y=0}
 kitorDraw()
 assert(next(visible)==nil)
 a.pos={x=740,y=200}
 kitorDraw()
 assert(visible[71])
 hebrewEnabled=false
 kitorDraw()
 assert(next(visible)==nil)
 hebrewEnabled=true
 kitorDraw()
 assert(visible[71])
 scene=101
 kitorDraw()
 assert(next(visible)==nil)
 `].join("\n"));
});
