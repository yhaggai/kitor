if not KitorOverlay and graphics and Wrapper_EngineHook_textRender then
 local function trace(s) end
 local byMarker,queue,seen={},{},{}
 local original=Wrapper_EngineHook_textRender
 for _,r in ipairs(entries) do
  byMarker[r[2]]=r
  if r[1]>0 then
   local t=Texts[r[1]]
   local ls=t:getTexts(VTextTextLanguages)
   for _,l in ipairs(ls) do
    if l.language==1 then l.text=r[2]..r[3] end
   end
   t.TextLanguages=ls
  end
 end
 function Wrapper_EngineHook_textRender(t,lines,widths,p,...)
  local r=byMarker[lines[1]]
  if r then
   if not seen[r[2]] then
    trace(r[2].." at "..p.x.." "..p.y.." width "..widths[1])
    seen[r[2]]=true
   end
   if not r.sprite then r.sprite=graphics.loadFromFile("vispath:"..r[4]) end
   if r.sprite then
    local x=math.max(8,math.min(1912-r[5],p.x+(widths[1]-r[5])/2))
    local y=math.max(8,math.min(1072-r[6],p.y+5))
    queue[#queue+1]={r.sprite,{x=x,y=y}}
    lines[1]=" "
   end
  end
  return original(t,lines,widths,p,...)
 end
 function KitorOverlay()
  for _,d in ipairs(queue) do
   d[1].position=d[2]
   graphics.drawSprite(d[1],1.0)
  end
  queue={}
 end
 graphics.addDrawFunc("KitorOverlay()",1)
 trace("registered "..#entries)
end
