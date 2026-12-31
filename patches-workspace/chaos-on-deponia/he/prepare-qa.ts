import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { out } from "./staging.ts";

const read = (f: string) => fs.readFileSync(join(out, f), "utf8");
const hook = (f: string) => fs.readFileSync("runtime/" + f + ".lua", "utf8");
const stage = read("stage.path").trim();
assert.equal(fs.realpathSync(stage), stage);
const res = join(stage, "Deponia2.app/Contents/Resources");
const records = ["button", "panel", "speech", "ui"]
  .map((n) => read("renderer/" + n + "-items.lua"))
  .join("");
const keys = Array.from(records.matchAll(/^\[(\d+)\]=/gm), (m) => m[1]);
assert.equal(keys.length, 19701);
assert.equal(new Set(keys).size, keys.length);
const setup =
  "\ndo\nlocal items={\n" + records + "}\n" + hook("original-text") + "\n" + hook("init-ready");
const log =
  'local log=assert(io.open("' +
  out +
  '/qa.log","w"))\nlocal function record(...) local a={...} for i,v in ipairs(a) do a[i]=tostring(v) end log:write(table.concat(a," "),"\\n") log:flush() end\nrecord("init",ok,tostring(err))\n';
const scripts = {
  "voices_EN.lua": setup + "\nend\n",
  "io.lua": [
    setup,
    log,
    "local hintImages={}",
    read("assets/menu/menu-art-data.lua"),
    hook("variable-text"),
    hook("draw-ready"),
    hook("labels"),
    hook("menu-art"),
    read("renderer/buttons.lua"),
    hook("refresh"),
    hook("picker-ready"),
    "end\n",
  ].join("\n"),
};
const { lauxlib, lua, to_luastring, to_jsstring } = createRequire(import.meta.url)("fengari");
for (const [name, code] of Object.entries(scripts)) {
  const L = lauxlib.luaL_newstate();
  if (lauxlib.luaL_loadstring(L, to_luastring(code)) !== lua.LUA_OK)
    throw Error(to_jsstring(lua.lua_tostring(L, -1)));
  lua.lua_close(L);
  const path = "depot_220751/Deponia2.app/Contents/Resources/lua/" + name;
  const original = fs.readFileSync(
    join(
      process.env.HOME!,
      "Library/Application Support/Steam/Steam.AppBundle/Steam/Contents/MacOS/steamapps/content/app_220740",
      path
    )
  );
  assert(
    read("pristine.sha256").includes(
      createHash("sha256").update(original).digest("hex") + "  " + path
    )
  );
  fs.writeFileSync(join(res, "lua", name), Buffer.concat([original, Buffer.from(code)]));
}
fs.mkdirSync(join(res, "kitor-he"), { recursive: true });
const files = new Set(
  Array.from(scripts["io.lua"].matchAll(/kitor-he\/([a-f0-9]{24}\.png)/g), (m) => m[1]!)
);
for (const name of files) {
  const path = join(out, "renderer/kitor-he", name);
  const data = fs.readFileSync(fs.existsSync(path) ? path : join(out, "assets/menu/sprites", name));
  assert.equal(createHash("sha256").update(data).digest("hex").slice(0, 24) + ".png", name);
  fs.writeFileSync(join(res, "kitor-he", name), data);
}
console.log(keys.length, files.size);
