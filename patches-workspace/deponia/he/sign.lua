do
 local english=Objects[797]
 local function hideEnglish()
  if english:getId().id~=5578 or english:getName()~="bg_welcome_EN" then return end
  if game:getLink(VGameCurrentScene):getName()~="sys_main_menu" then return end
  if english:getInt(VObjectVisibility)~=0 then english:setValue(VObjectVisibility,0) end
 end
 function kitorDeponiaSignTick() pcall(hideEnglish) end
 registerEventHandler("mainLoop","kitorDeponiaSignTick")
end
