-- This closure is installed only after verifying all required assets.
local function attach(path, rows, preference, choices, dynamic, objects, panels)
 local function load(name) return assert(package.loadlib(path,"memoria_"..name)) end
 local reset,show,hide=load("reset"),load("show"),load("hide")
 local disabled=load("disabled")
 local digits={}
 for d=0,9 do digits[tostring(d)]=load("digit_"..d) end
 local function selectRow(row)
  reset()
  for d in row:gmatch("%d") do digits[d]() end
 end
 local active={}
 local function clear(id)
  if active[id] then selectRow(active[id]) hide() active[id]=nil end
 end
 local function enabled()
  return preference.enabled() and getTextInCurrentDisplayLanguage()=="EN|EN"
 end
 local horizontal,placePanel,scroll=load("horizontal"),load("panel"),load("scroll")
 local moviesOn,moviesOff=load("movies_on"),load("movies_off")
 local anchor=load("anchor")
 local sub=getObject("Conditions[sys_show_subtitles]")
 local selectMovie=setVideoLanguage
 if selectMovie then
  setVideoLanguage=function(...)
   selectMovie(...)
   if enabled() and sub:getBool(T194) then
    game:setValue(T737,"")
    moviesOn()
   else moviesOff() end
  end
 end
 local function display(id)
  local row=rows[id]
  if row and not active[id] then
   selectRow(row)
   memoriaTrace("show",id,row)
   show()
   active[id]=row
  end
 end
 local place={held=load("held"),target=load("target")}
 local function objectRow(field)
  local item=game:getLink(field)
  if not item or item:isEmpty() then return end
  local key=item:getId()
  return rows[objects[key.tableId..":"..key.id]]
 end
 local function updateObjects()
  local held,target=objectRow(T686),objectRow(T687)
  if target==held then target=nil end
  -- Retire both old positions first. A target may become the held object.
  if held~=active.held then clear("held") end
  if target~=active.target then clear("target") end
  local function draw(slot,row)
   if row and not active[slot] then
    selectRow(row) show() place[slot]() active[slot]=row
    memoriaTrace("hover",slot,row)
   end
  end
  draw("held",held)
  draw("target",target)
 end
 local picker=false
 local scene=""
 local buttons={["618"]=true,["619"]=true,["75653"]=true,["621"]=true,["622"]=true,["623"]=true,["12518"]=true}
 local options={["12525"]=true,["12527"]=true,["849"]=true,["857"]=true,["858"]=true,["859"]=true}
 local function identify(t)
  local name=t:getName()
  if name=="Text" then
   local owner=t:getLink(T684)
   if owner and not owner:isEmpty() and owner:getName()=="obj_button_savegames" then return "75653" end
  end
  return name:match("^Id: (%d+)")
 end
 local fields,resolveLocalized=observeLocalized(dynamic)
 local slots,option=installChoices(choices,enabled)
 local function interface(id) return (panels and panels[id]) or id=="held" or id=="target" or options[id] or fields[id] or slots[id] or buttons[id] or id=="313" or id=="314" end
 local function updateScene()
  local current=game:getLink(T469):getName()
  if current~=scene then
   memoriaTrace("scene",current,tostring(enabled()),tostring(sub:getBool(T194)))
   for id in pairs(active) do clear(id) end
   picker=false
   scene=current
  end
 end
 local function refreshPicker()
  clear("english") clear("hebrew")
  if picker and scene=="sys_options" and getTextInCurrentDisplayLanguage()=="EN|EN" then
   display("english") display("hebrew")
   selectRow(rows[preference.enabled() and "english" or "hebrew"]) disabled()
  end
 end
 local previous=mouseEvtHandler
 assert(type(previous)=="function")
 mouseEvtHandler=function(evt,...)
  if evt==eEvtMouseLeftButtonUp and picker and scene=="sys_options" and getTextInCurrentDisplayLanguage()=="EN|EN" then
   local pos=getCursorPos()
   if pos.y>=665 and pos.y<=735 and pos.x>=770 and pos.x<=1150 then
    local ok=preference.switch(pos.x>=960)
    memoriaTrace("switch",tostring(ok),tostring(preference.enabled()))
    refreshPicker()
    return
   end
  end
  return previous(evt,...)
 end
 function memoriaStart(t)
  local id=identify(t)
  -- The new headline may start before the old settings controls stop.
  if id and id~="849" and t:getName():find("obj_headline",1,true) then
   updateScene()
   if scene=="sys_options" then
    picker=false
    refreshPicker()
    for _,key in ipairs({"849","857","858","859"}) do clear(key) end
   end
  end
  if id=="857" then updateScene() picker=true refreshPicker() end
  if id and fields[id] then
   updateScene()
   clear(id)
   if enabled() then
    local ok,row=pcall(resolveLocalized,id)
    if ok and row then
     local point=t:getPoint(T523)
     selectRow(tostring(math.max(0,math.floor(point.y)))) anchor()
     selectRow(row) show() active[id]=row
     t:setValue(T523,{x=2500,y=point.y})
     memoriaTrace("localized",id,row,tostring(point.x),tostring(point.y))
    else memoriaTrace("unknownVariable",id) end
   end
   return
  end
  if id and slots[id] then
   updateScene()
   clear(id)
   local row=option(id)
   if row and enabled() then
    local point=t:getPoint(T523)
    selectRow(tostring(math.max(0,math.floor(point.y)))) anchor()
    selectRow(row) show() active[id]=row
    memoriaTrace("choicePosition",id,row,tostring(point.x),tostring(point.y))
   end
   return
  end
  if not id or not rows[id] or not enabled() then return end
  updateScene()
  if scene=="sys_core" then return end
  if panels and panels[id] then
   local point=t:getPoint(T523)
   clear(id)
   selectRow(tostring(math.max(0,math.floor(point.x)))) horizontal()
   selectRow(tostring(math.max(0,math.floor(point.y)))) anchor()
   selectRow(rows[id]) show() placePanel() active[id]=rows[id]
   local font=t:getLink(T526)
   if font and not font:isEmpty() and font:getName()=="system_menu_disabled" then disabled() end
   memoriaTrace("panel",id,tostring(point.x),tostring(point.y))
   return
  end
  if options[id] then
   if scene=="sys_options" then display(id) end
  elseif buttons[id] then
   if scene=="sys_main_menu" then display(id) end
  elseif not interface(id) and sub:getBool(T194) then display(id) end
 end
 function memoriaStop(t)
  local id=identify(t)
  if id=="857" then picker=false refreshPicker() end
  if id then clear(id) end
 end
 function memoriaFrame()
  updateScene()
  local english=enabled()
  if not english or not sub:getBool(T194) then
   for id in pairs(active) do
    if id~="english" and id~="hebrew" and (not english or not interface(id)) then clear(id) end
   end
  end
  if active["56681"] and menuCreditsY then
   selectRow(tostring(math.max(0,math.floor(menuCreditsY+20000)))) scroll()
  end
  if english and objects then updateObjects() end
  if english and scene=="sys_game_start" then display("314") display("313") end
 end
 registerEventHandler("textStarted","memoriaStart")
 registerEventHandler("textStopped","memoriaStop")
 registerEventHandler("mainLoop","memoriaFrame")
end
