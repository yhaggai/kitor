local targets, pending, names = {}, {}, {}
local seen,q={},{}
local function add(obj,parent,field)
 if not obj or obj:isEmpty() then return end
 local id=obj:getId()
 local key=id.tableId..":"..id.id
 if seen[key] then return end
 seen[key]=true
 q[#q+1]={o=obj,tid=id.tableId,id=id.id,p=parent,f=field}
end
local rules,counts={},{}
local links={[-1]={117,118,120,215,259,318,349,661,662},[4]={136,330,332,335,640,681},[0]={280,281,282,331,334,585},[6]={172,175,333},[7]={162},[1]={452},[16]={663},[2]={},[11]={},[12]={}}
local singles={[6]={251},[8]={180,199,200,201,202,203,204,205,206,207,208},[0]={271,275,276,277},[2]={229,295,296},[12]={655}}
local function walk(v,key,mode)
 local t=v.o
 local id=v.tid..":"..v.id
 if mode=="list" then
  local a=t:getLinks(key)
  if a and #a>0 then
   for _,o in ipairs(a) do add(o,id,key) end
   return #a
  end
 else
  local o=t:getLink(key)
  if o and not o:isEmpty() then add(o,id,key) return 1 end
 end
 return 0
end
 q[1]={o=game,tid=-1,id=-1,p="-",f=0}
 local i=1
 while i<=#q and i<=300000 do
 local v=q[i]
 local t=v.o
 local typ=v.tid
 counts[typ]=(counts[typ] or 0)+1
 rules[typ]=rules[typ] or {}
 local r=rules[typ]
 if typ==14 then
  for _,l in ipairs(t:getLinks(T253) or {}) do
   local lang=l:getLink(T258)
   local key="text/"..v.id.."/"..l:getId().id
   local change=changes[key]
   if change then
    assert(lang:getId().id==1 and l:getStr(T256)==change[1])
    local value=string.rep(" ",#(change[1]:gsub("<pa>$","")))..(change[1]:match("<pa>$") or "")
    if change[1]=="" then value=" "
    elseif change[1]:find("<br/>",1,true) then
     local _,breaks=change[1]:gsub("<br/>","")
     value=string.rep(" <br/>",breaks).." "
    elseif change[1]:find("<v=volume_",1,true) then
     value=assert(change[1]:match("(%(<v=volume_%w+> %%%))$"))
    elseif v.id==856 then value="<vs=GameVersion>" end
    assert(not pending[key],key)
    pending[key]=true
    if v.id==75652 or v.id==75600 or (v.id>=75625 and v.id<=75627) then
     local old=t:getName()
     assert(old=="Text" or (v.id==75600 and old:match("^Id: 72608 ")))
     names[#names+1]={object=t,original=old,unique="Id: "..v.id.." - memoria"}
    end
    local slot=l:getId().id
    if targets[slot] then
     assert(targets[slot].blank==value and targets[slot].original==change[1])
    else
     targets[slot]={link=l,original=change[1],blank=value}
    end
   end
  end
 else
  for _,field in ipairs(links[typ] or {}) do walk(v,field,"list") end
  for _,field in ipairs(singles[typ] or {}) do walk(v,field,"one") end
 end
 i=i+1
 end

 assert(i>#q,"incomplete traversal")
 for key in pairs(changes) do assert(pending[key],key) end
 return targets,names
