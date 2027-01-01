local active={}
local cache={}
local nextSlot=1
local function loadSprite(r,path)
 if r.sprite then return end
 local sprite=assert(graphics.loadFromFile(path),path)
 if cache[nextSlot] then cache[nextSlot].sprite=nil end
 cache[nextSlot]=r
 nextSlot=nextSlot%48+1
 r.sprite=sprite
end
local panel="main"
local function show(r,x,y)
 if type(r[4])=="number" and r[4]>=1000000 then
  speech.draw(10000000+r[4],r[4],math.max(15,math.min(1905-r[5],x-r[5]/2)),math.max(6,math.min(1074-r[6],y)))
  return
 end
 loadSprite(r,r[4])
 r.sprite.position={x=math.max(15,math.min(1905-r[5],math.floor(x-r[5]/2))),y=math.max(6,math.min(1074-r[6],math.floor(y)))}
 graphics.drawSprite(r.sprite,1.0)
end
local function showRoll(r,item)
 local p=item.text:getPoint(VTextPosition)
 local y=p.y
 if y==0 then return end
 if y<1080 and y+r[6]>0 then speech.draw(10000000+r[4],r[4],960-r[5]/2,y+100000) end
end
local started=textStartedEvtHandler
local stopped=textStoppedEvtHandler
function textStartedEvtHandler(t,...)
 local result=started(t,...)
 local success,message=pcall(function()
  local id=tonumber(t:getName():match("^Id: (%d+)")) or -1
  if id==27031 then panel="main" elseif id==27027 then panel="confirm" elseif id==62820 or id==64757 then panel="inventory" end
  local slot=t:getId().id
  if speech then speech.clear(slot) end
  active[slot]=nil
  local r=items[id] or variableRow(id)
  if not r then record("unmapped",slot,id,t:getName()) return end
  if r[7]==-9 then
   -- Save-game hide actions replace the visible text for this button.
   -- Credits already has a fixed main-menu sprite.
   if id~=113374 then
    for oldSlot,entry in pairs(active) do
     if entry[2]==r[8] then active[oldSlot]=nil end
    end
   end
   record("marked-label",id,r[8])
   return
  end
  local owner=t:getLink(VTextOwner)
  local font=t:getLink(VTextFont)
  local speaker=owner:isEmpty() and "" or owner:getName()
  local style=font:isEmpty() and "" or font:getName()
  active[slot]={r,id,style,text=t,age=0,scene=game:getLink(VGameCurrentScene):getId().id}
  record("start",slot,id,speaker,style)
  pcall(function()
   local p=t:getPoint(VTextPosition)
   record("position",id,p.x,p.y)
  end)
  graphics.setDrawFunc("kitorDraw()")
 end)
 if not success then record("start-error",message) end
 return result
end
function textStoppedEvtHandler(t,...)
 pcall(function()
  local slot=t:getId().id
  if speech then speech.clear(slot) end
  if active[slot] then record("stop",slot,active[slot][2]) end
  active[slot]=nil
 end)
 return stopped(t,...)
end
local last=nil
local failed=false
function kitorDraw()
 local success,message=pcall(function()
  local scene=game:getLink(VGameCurrentScene):getId().id
  if last~=scene then
   for slot,entry in pairs(active) do if entry.scene~=scene then active[slot]=nil end end
   record("scene",scene)
   last=scene
  end
  -- Follow the engine-selected action, including alternate hints on one hotspot.
  for _,item in pairs(active) do
   local r=item[1]
   if item[2]==128099 and scene==179 and Values["sys_extras_slide"]:getInt(VValueInt)~=5 then
    -- Suppress the next-tip label on adjacent Extras pages.
   elseif r[7]==-8 then
    -- The engine renders the live variable. Put its localized caption on
    -- a separate line so a long debug scene name cannot cover the label.
    local pos=item.text:getPoint(VTextPosition)
    if pos.x~=0 or pos.y~=0 then
     show(r,pos.x,pos.y>=r[6]+16 and pos.y-r[6]-10 or pos.y+48)
    end
   elseif r[7]==-7 then
    local pos=getCursorPos()
    local top=pos.y-r[6]-36
    show(r,pos.x,top<6 and pos.y+36 or top)
   elseif r[7]==-6 then
    local pos=item.text:getPoint(VTextPosition)
    if pos.x~=0 or pos.y~=0 then show(r,pos.x,pos.y) end
   end
  end
  if scene==176 and panel=="main" then
   for _,id in ipairs({27030,27031,27032,27033,27034,27457,27035}) do
    local r=items[id]
    show(r,r[7],r[8]-r[6]/2)
   end
  elseif scene==176 or scene==178 then
   for _,item in pairs(active) do
    local r=item[1]
    local id=item[2]
    local settings=id==27279 or id==117928 or (id>=27694 and id<=27700) or id==126994 or id==126995 or id==60085 or id==63142
    local inventory=id==64757 or (id>=62818 and id<=62825) or (id>=116864 and id<=116867)
    if (scene==178 and settings) or (scene==176 and ((panel=="confirm" and id==27027) or (panel=="inventory" and inventory))) then
     show(r,r[7],r[8]-r[6]/2)
    end
   end
  else
   for slot,item in pairs(active) do
    local r=item[1]
    if r[7]==-5 and scene==180 then
     showRoll(r,item)
    elseif r[7]==-4 then
     local p=item.text:getPoint(VTextPosition)
     if p.x~=0 or p.y~=0 then show(r,p.x,p.y) end
    elseif r[7]==-2 then
     if speech then speech.draw(slot,r[4],960,50) else show(r,960,50) end
    elseif r[7]==0 then
     local p=item.text:getPoint(VTextPosition)
     if p.x~=0 or p.y~=0 then
      if speech then speech.draw(slot,r[4],p.x,p.y+40) else show(r,p.x,p.y+40-r[6]) end
     end
    end
   end
  end
 end)
 if not success and not failed then record("draw-error",message) failed=true end
end
local oldBanner=drawBanner
function drawBanner(...)
 oldBanner(...)
 kitorDraw()
end
local n=0
function kitorTick()
 n=n+1
 if n%10==0 then graphics.setDrawFunc("kitorDraw()") end
end
registerEventHandler("mainLoop","kitorTick")
graphics.setDrawFunc("kitorDraw()")
local beforeChoices=kitorDraw
local choiceError=false
local lastRows=""
local drawingChoices=false
local lastPointer=""
local function choiceRows()
 drawingChoices=false
 local dialog=game:getLink(VGameDialog)
 if dialog:isEmpty() then lastRows="" return end
 local visible={}
 local details={}
 for _,part in ipairs(dialog:getLinks(VDialogDialogParts)) do
  local id=part:getLink(VDialogPartText):getId().id
  local enabled=part:getBool(VDialogPartAvailable)
  local condition=part:getLink(VDialogPartCondition)
  local negate=part:getBool(VDialogPartConditionNegate)
  local value=not condition:isEmpty() and condition:getBool(VConditionValue)
  details[#details+1]=table.concat({id,tostring(enabled),condition:isEmpty() and "-" or condition:getName(),tostring(value),tostring(negate)},":")
  if enabled and (condition:isEmpty() or value~=negate) then visible[#visible+1]=id end
 end
 local summary=table.concat(details," ")
 if lastRows~=summary then record("conditions",summary) lastRows=summary end
 local rect=game:getLink(VGameCurrentCharacter):getRect(VCharacterDialogArea)
 local row=0
 for _,id in ipairs(visible) do
  local r=items[id]
  -- The dialog area grows upward by 45 logical pixels per additional row.
  local y=rect.y+23+row*45
  if r and r[7]==-1 then
   drawingChoices=true
   if type(r[4])=="number" then
    -- Visionaire freezes getCursorPos while selecting a response. Pass the
    -- engine row to AppKit and keep one instance across colour changes.
    speech.draw(10000000+r[4],r[4],rect.x,y-23)
   else
    local mouse=getCursorPos()
    if not r.hover then r.hover={[4]=r[9],[5]=r[5],[6]=r[6]} end
    local right=rect.x+math.max(927,r[5])
    local hot=mouse.x>=rect.x and mouse.x<=right and mouse.y>=y-23 and mouse.y<y+22
    local pointer=table.concat({mouse.x,mouse.y,rect.x,rect.y},",")
    if pointer~=lastPointer then record("pointer",pointer) lastPointer=pointer end
    if hot and not r.pointed then record("hover",id,mouse.x,mouse.y) end
    r.pointed=hot
    show(hot and r.hover or r,right-r[5]/2,y-r[6]/2)
   end
  end
  row=row+1
 end
end
function kitorDraw()
 beforeChoices()
 if not choiceError then
  local success,err=pcall(choiceRows)
  if not success then record("choice-error",err) choiceError=true end
 end
end
local savedAlpha=nil
local function updatePanel()
 local panel=Interfaces[10]
 if panel:getName()~="Dialog_Intface" or panel:getId().id~=32 then return end
 local dialog=game:getLink(VGameDialog)
 local isChoice=drawingChoices and not dialog:isEmpty()
 if isChoice then
  if not savedAlpha then savedAlpha=panel:getInt(VInterfaceVisibility) end
  if panel:getInt(VInterfaceVisibility)~=12 then
   panel:setValue(VInterfaceVisibility,12)
   record("reduce-panel",panel:getInt(VInterfaceVisibility))
  end
 elseif savedAlpha then
  panel:setValue(VInterfaceVisibility,savedAlpha)
  record("restore-panel",panel:getInt(VInterfaceVisibility))
  savedAlpha=nil
 end
end
local uiDraw=kitorDraw
local uiFailed=false
function kitorDraw()
 uiDraw()
 if not uiFailed and (drawingChoices or savedAlpha) then
  local success,msg=pcall(updatePanel)
  if not success then record("ui-error",msg) uiFailed=true end
 end
end
