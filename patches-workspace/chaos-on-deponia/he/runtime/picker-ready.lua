-- QA extension to the English text option. The native dialogue audio and
-- all native language arrows remain under the game's control.
local function canSelect()
 local scene=game:getLink(VGameCurrentScene):getId().id
 return (scene==339 or (scene==176 and panel=="main")) and langVar and langVar[2]=="EN"
end
local function optionAt(x,y)
 if y<935 or y>=1003 then return nil end
 if x>=680 and x<948 then return "en" end
 if x>=972 and x<1240 then return "he" end
end
local function persistTextLanguage(enabled)
 local tmp=preferencePath..".new"
 local f=assert(io.open(tmp,"w"))
 local written=f:write(enabled and "HE\n" or "EN\n")
 local closed=f:close()
 assert(written and closed,"Preference write failed")
 assert(os.rename(tmp,preferencePath))
end
local function selectTextLanguage(enabled)
 local old=hebrewEnabled
 if old~=enabled then
  changeTexts(enabled)
  local success,msg=pcall(refreshLabels)
  if not success then
   changeTexts(old)
   error(msg)
  end
 end
 local saved,message=pcall(persistTextLanguage,enabled)
 if not saved then
  if old~=enabled then changeTexts(old) refreshLabels() end
  error(message)
 end
 hebrewEnabled=enabled
 if not enabled then drawingChoices=false updatePanel() end
 record("selection",enabled,readPreference())
end
local baseDraw=kitorDraw
function kitorDraw()
 if speech then speech.begin() end
 if hebrewEnabled and langVar and langVar[2]=="EN" then baseDraw() end
 if speech then speech.finish() end
 if canSelect() then
  local pos=getCursorPos()
  local hovered=optionAt(pos.x,pos.y)
  for _,key in ipairs({"en","he"}) do
   local chosen=(key=="he")==hebrewEnabled
   local state=chosen and "active" or (hovered==key and "hover" or "idle")
   show(pickerImages[key.."_"..state],key=="he" and 1106 or 814,935)
  end
 end
end
local prevMouse=mouseEventHandler
local pressed=nil
function mouseEventHandler(event,...)
 if canSelect() then
  local pos=getCursorPos()
  local button=optionAt(pos.x,pos.y)
  if event==eEvtMouseLeftButtonDown then
   pressed=button
   if pressed then return true end
  elseif event==eEvtMouseLeftButtonUp and pressed then
   local old=pressed
   pressed=nil
   if old==button then
    local success,message=pcall(selectTextLanguage,button=="he")
    if not success then record("selection-error",message) end
   end
   return true
  end
 else pressed=nil end
 return prevMouse(event,...)
end
