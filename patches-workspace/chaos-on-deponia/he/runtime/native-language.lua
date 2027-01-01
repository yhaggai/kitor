-- Keep the stock subtitle and speech arrows, animations and OK handler.
-- Both Hebrew positions use the one HE animation. The native profile
-- retains the real dub/text pair, while this file stores the display choice.
local function setHebrew(enabled)
 local old=hebrewEnabled
 if old~=enabled then changeTexts(enabled) end
 local tmp=preferencePath..".new"
 local saved,reason=pcall(function()
  local f=assert(io.open(tmp,"w"))
  local written=f:write(enabled and (preview and "HE\n" or "PLAIN\n") or "EN\n")
  local closed=f:close()
  assert(written and closed,"Cannot save subtitle preference")
  assert(os.rename(tmp,preferencePath))
 end)
 if not saved then
  os.remove(tmp)
  if old~=enabled then changeTexts(old) end
  error(reason)
 end
 hebrewEnabled=enabled
 if enabled then applyMode(preview) end
 if not enabled then drawingChoices=false updatePanel() end
end

local function installSelector()
 local start,confirm,move=startLangAnimations,setSelectLanguage,moveLangSubAni
 if type(start)~="function" or type(confirm)~="function" or type(move)~="function" then return false end
 local first
 local moving=false
 startLangAnimations=function(...)
  -- Build the animation while HE is visible to the engine. This table
  -- has a hole at 8, so neither # nor ipairs identifies the last slot.
  local index=1
  for i in pairs(lang_DataTable) do
   if type(i)=="number" then index=math.max(index,i+1) end
  end
  lang_DataTable[index]={"XX","HE",1}
  moving=false
  local success,result=pcall(start,...)
  lang_DataTable[index]=nil
  if not success then error(result) end
  local subs=lang_TempSubTable
  first=nil
  for i,code in ipairs(subs) do if code=="HE" then first=i break end end
  assert(first,"Missing Hebrew animation")
  if subs[first+1]~="HE" then table.insert(subs,first+1,"HE") end
  preview=partial
  if hebrewEnabled and (userSelectedSub=="EN" or userSelectedSub=="HE") then
   userSelectedSubValue=first+(partial and 1 or 0)
   userSelectedSub="HE"
  elseif userSelectedSubValue>first then
   userSelectedSubValue=userSelectedSubValue+1
  end
  record("selector",userSelectedDub,userSelectedSub,userSelectedSubValue)
  return result
 end
 moveLangSubAni=function(direction,...)
  local step=direction=="forward" and 1 or direction=="back" and -1 or 0
  if step==0 or not first then return move(direction,...) end
  local flag=Conditions["sys_lang_move_sub_flag"]
  local nextIndex=userSelectedSubValue+step
  if not moving and userSelectedSub=="HE" and lang_TempSubTable[nextIndex]=="HE" then
   userSelectedSubValue=nextIndex
   preview=nextIndex==first+1
   flag:setValue(VConditionValue,false)
   record("hebrew-step",nextIndex,preview)
   return
  end
  local result=move(direction,...)
  moving=flag:getBool(VConditionValue)
  if userSelectedSub=="HE" then preview=userSelectedSubValue==first+1 end
  return result
 end
 setSelectLanguage=function(selected,...)
  local loaded=selected=="loaded"
  local choice=loaded and lang_ReadFromProfile or selected
  local dub,sub
  if type(choice)=="string" then dub,sub=choice:match("^([^|]+)|([^|]+)$") end
  if sub=="HE" or (not loaded and sub=="EN") then
   local success,reason=pcall(setHebrew,sub=="HE")
   if not success then record("selection-error",reason) return end
   selected=dub.."|EN"
  end
  record("confirm",selected,hebrewEnabled)
  return confirm(selected,...)
 end
 return true
end
if not installSelector() then
 local tick=kitorTick
 function kitorTick()
  if installSelector() then kitorTick=tick end
  return tick()
 end
end

local baseDraw=kitorDraw
function kitorDraw()
 speech.begin()
 if hebrewEnabled and langVar and langVar[2]=="EN" then baseDraw() end
 if userSelectedSub=="HE" and game:getLink(VGameCurrentScene):getId().id==339 then
  local label=modeControls[preview and 2 or 1]
  show(label,945,808-label[6]/2)
 end
 speech.finish()
end
