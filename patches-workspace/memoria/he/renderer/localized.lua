-- Keep game variables unchanged. Resolve the current value at display time.
local function observeLocalized(entries)
 local fields={
  ["70613"]="sys_storylog_hinttext_more",["70922"]="sys_storylog_text",
  ["71257"]="sys_storylog_hinttext",["70817"]="display_achievement_text",
  ["514"]="display_achievement_text",["31161"]="sys_extras_achievement_title"
 }
 for i=74829,74836 do fields[tostring(i)]="sys_extras_achievement_title" end
 local index={story={},hint={},achievement={},pairs={}}
 for name,entry in pairs(entries or {}) do
  local text=entry[2]
  if name:match("^sys_storylog_text_") then index.story[text]=entry[1]
  elseif name:match("^sys_hinttext_") then index.hint[text]=entry[1]
  elseif name:match("^sys_achievement_") then
   index.achievement[text]=entry[1]
   if entry[3] then
    local desc=entries[name:gsub("_title_","_desc_")]
    assert(desc)
    index.pairs[text]=index.pairs[text] or {}
    index.pairs[text][desc[2]]=entry[3]
   end
  end
 end
 local function read(field)
  return getObject("Values["..field.."]"):getStr(T632)
 end
 local function resolve(id)
  local field=fields[id]
  if not field then return end
  local text=read(field)
  if field=="sys_extras_achievement_title" then
   local titles=index.pairs[text]
   return titles and titles[read("sys_extras_achievement_desc")]
  elseif field=="display_achievement_text" then return index.achievement[text]
  elseif field=="sys_storylog_text" then return index.story[text]
  else return index.hint[text] end
 end
 return fields,resolve
end
