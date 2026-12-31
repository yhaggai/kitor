-- Read the selected native hint before Visionaire substitutes the variable.
-- Keep fallback text untouched if another language or a new hint is selected.
local function bindHint(fn,variable,source,offset,limit)
 if type(fn)~="function" or type(source)~="table" then return fn end
 return function(...)
  local result=fn(...)
  if hebrewEnabled and langVar and langVar[2]=="EN" then
   local ok,why=pcall(function()
    local field=Values[variable]
    local text=field:getStr(VValueString)
    if text=="א" then return end
    hintImages[variable]=nil
    for i=1,limit do
     if source[i] and source[i][2]==text and menuArt[offset+i] then
      field:setValue(VValueString,"א")
      hintImages[variable]=menuArt[offset+i]
      break
     end
    end
   end)
   if not ok then record("hint-error",why) end
  end
  return result
 end
end
getExtrasVideoTitle=bindHint(getExtrasVideoTitle,"sys_extras_video_title",sys_VideoTable,23,24)
local drawBeforeArtwork=kitorDraw
function kitorDraw()
 drawBeforeArtwork()
 local scene=game:getLink(VGameCurrentScene):getId().id
 if scene==176 and panel=="main" then
  show(menuArt[1],1075,252)
 elseif scene==179 and Values["sys_extras_slide"]:getInt(VValueInt)==5 then
  local hint=hintImages.sys_extras_tipps_desc
  if hint then show(hint,1086,552-hint[6]/2) end
 end
end
local function bindHover(fn,key,source,index)
 if type(fn)~="function" then return fn end
 return function(...)
  local result=fn(...)
  if hebrewEnabled and langVar and langVar[2]=="EN" then
   local field=Values[key]
   if field:getStr(VValueString)==source.EN then
    field:setValue(VValueString,"א")
    hintImages[key]=menuArt[index]
   end
  end
  return result
 end
end
setHoverSkipLang=bindHover(setHoverSkipLang,"caption_skip",SkipHover,48)
setHoverHelpLang=bindHover(setHoverHelpLang,"caption_help",HelpHover,49)
local nativeTick=kitorTick
local tipsBound,hintsBound=false,false
function kitorTick()
 nativeTick()
 if not tipsBound and type(getTipsDesc)=="function" and sys_TipsTable then
  getTipsDesc=bindHint(getTipsDesc,"sys_extras_tipps_desc",sys_TipsTable,1,10)
  tipsBound=true
 end
 if not hintsBound and type(getHint)=="function" and sys_hintsTable then
  getHint=bindHint(getHint,"show_hint",sys_hintsTable,11,12)
  hintsBound=true
 end
end
