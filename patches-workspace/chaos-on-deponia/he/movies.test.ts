import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const { lua, lauxlib, lualib, to_luastring, to_jsstring } = createRequire(import.meta.url)("fengari");
const source = readFileSync("runtime/movies.lua", "utf8");
const harness = `
local lang_ISOTable={EN="English",DE="German",IT="Italian",ES="Spanish"}
local langVar={"IT","EN"}
local hebrewEnabled,subtitles=true,true
local field,caption="subtitle","English"
local VGameVideoSubtitleLanguage=field
local writes,ticks,updates=0,0,0
local enabled=false
local game={
 getStr=function(_,key) assert(key==field) return caption end,
 setValue=function(_,key,value)
  assert(key==field)
  caption=value
  writes=writes+1
 end
}
local Conditions={sys_show_subtitles={getBool=function() return subtitles end}}
local speech={movies=function(value) enabled=value updates=updates+1 end}
local function record(name) assert(name=="movies") end
local function kitorTick() ticks=ticks+1 end
`;

function run(script: string) {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  try {
    const status = lauxlib.luaL_dostring(L, to_luastring([harness, source, script].join("\n")));
    if (status !== lua.LUA_OK) assert.fail(to_jsstring(lua.lua_tostring(L, -1)));
  } finally {
    lua.lua_close(L);
  }
}

test("movie captions follow the subtitle setting and restore English without changing audio", () => {
  run(`
 subtitles=false
 kitorTick()
 assert(not enabled and caption=="English" and writes==0)
 subtitles=true
 kitorTick()
 kitorTick()
 assert(enabled and caption=="Hebrew" and updates==1 and writes==1)
 subtitles=false
 kitorTick()
 assert(not enabled and caption=="English")
 subtitles=true
 kitorTick()
 assert(enabled and caption=="Hebrew")
 hebrewEnabled=false
 kitorTick()
 assert(not enabled and caption=="English")
 assert(langVar[1]=="IT" and langVar[2]=="EN" and updates==4 and writes==4 and ticks==6)
 `);
});

test("switching away from Hebrew restores each selected foreign caption track", () => {
  run(`
 for _,code in ipairs({"DE","IT","ES"}) do
  langVar[1]=code
  langVar[2]="EN"
  caption="English"
  kitorTick()
  assert(enabled and caption=="Hebrew")
  langVar[2]=code
  kitorTick()
  assert(not enabled and caption==lang_ISOTable[code])
  kitorTick()
  assert(langVar[1]==code and langVar[2]==code)
 end
 assert(writes==6 and updates==6 and ticks==9)
 `);
});
