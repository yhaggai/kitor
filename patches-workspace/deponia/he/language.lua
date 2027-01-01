do
 local path="kitor-he/text-language"
 local file=io.open(path,"r")
 local saved=file and file:read("*l") or "English"
 if file then file:close() end
 local function save(value)
  if saved==value then return true end
  local tmp=path..".new"
  local out=io.open(tmp,"w")
  if not out then return false end
  local written=out:write(value)
  if out:close() and written and os.rename(tmp,path) then
   saved=value
   return true
  end
  os.remove(tmp)
  return false
 end

 local first
 function deponiaPlain() return saved=="Hebrew" and 1 or 0 end
 function deponiaHebrew()
  return (saved=="Hebrew" or saved=="Hebrew-selective") and
   game:getLink(VGameStandardLanguage):getId().id==1
 end
 function deponiaSubtitleLabel()
  if first and userSelectedSub=="HE" then
   if userSelectedSubValue==first then return 1 end
   if userSelectedSubValue==first+1 then return 2 end
  end
 end

 -- Let the native selector create the HE animation and sort it with all other
 -- subtitles. Both adjacent positions share this flag. Neither creates a dub.
 local start,confirm,move=startLangAnimations,setSelectLanguage,moveLangSubAni
 function moveLangSubAni(direction,...)
  local before,index=userSelectedSub,userSelectedSubValue
  local result=move(direction,...)
  -- The outgoing animation hides the same HE object the incoming slot uses.
  -- Reposition it only on the final frame, when the player commits the index.
  if before=="HE" and userSelectedSub=="HE" and index~=userSelectedSubValue then
   move(userSelectedSubValue)
  end
  return result
 end
 function startLangAnimations(...)
  local n=1
  while lang_DataTable[n] do n=n+1 end
  lang_DataTable[n]={"XX","HE",1}
  local ok,result=pcall(start,...)
  lang_DataTable[n]=nil
  if not ok then error(result) end
  first=nil
  for i,code in ipairs(lang_TempSubTable) do
   if code=="HE" then first=i break end
  end
  if first then
   table.insert(lang_TempSubTable,first+1,"HE")
   if (saved=="Hebrew" or saved=="Hebrew-selective") and userSelectedSub=="EN" then
    userSelectedSubValue=first+(saved=="Hebrew" and 0 or 1)
    userSelectedSub="HE"
   elseif userSelectedSubValue and userSelectedSubValue>first then
    userSelectedSubValue=userSelectedSubValue+1
   end
  end
  return result
 end
 function setSelectLanguage(selection,...)
  -- A loaded EN profile can be the backing slot of either saved HE choice.
  local dub,sub=tostring(selection):match("^([^|]+)|([^|]+)$")
  if sub=="HE" then
   local choice=deponiaSubtitleLabel()
   if not choice or not save(choice==1 and "Hebrew" or "Hebrew-selective") then return end
   selection=dub.."|EN"
  elseif sub and saved~="English" and not save("English") then
   return
  end
  return confirm(selection,...)
 end
end
