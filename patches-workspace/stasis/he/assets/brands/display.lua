local art={}
local function running(name)
 local an=ActiveAnimations[name]
 if an and not an:isEmpty() and an:getBool(VAnimationActive) then return an:getInt(VAnimationCurrentSpriteIndex) end
end
local function cabinet()
 if running("Vending Machine Shot") then return "D105" end
 local i=running("Vending Machine Shoot")
 if i then return "D"..i end
 for _,k in ipairs({"C","B","A"}) do
  local name="Push "..k
  local move=name..(k=="B" and " " or "")
  i=running("SOLO "..move) or running(move)
  if i then return k..i end
  if running("SOLO "..name.." Stop") or running(name.." Stop") then return ({A="A39",B="B34",C="C31"})[k] end
 end
 if getObject("Conditions[Vending Push C]"):getBool(VConditionValue) then return "B34" end
 if getObject("Conditions[Vending Push B]"):getBool(VConditionValue) then return "A39" end
 return "A0"
end
local lastArtScene=nil
function kitorAds()
 local scene=game:getLink(VGameCurrentScene):getName()
 if lastArtScene~=scene then art={} lastArtScene=scene end
 if game:getLink(VGameStandardLanguage):getName()~="Hebrew" then return end
 local which,x,y=nil,0,0
 if scene=="CH2 Crew Quarters Annex" then which=math.floor(getTime()/2500)%2==0 and "annex" or "mess" end
 if scene=="CH3 Medical Last Stand" then which="vend"..cabinet() x=340 y=140 end
 if not which then return end
 if not art[which] then art[which]=graphics.loadFromFile("kitorIL/"..which..".png") end
 local layer=art[which]
 if layer then layer.position={x=x,y=y} graphics.drawSprite(layer,1,0xffffff) end
end
