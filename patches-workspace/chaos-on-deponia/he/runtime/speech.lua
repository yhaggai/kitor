local function attachSpeech()
 local path="@executable_path/../Resources/chaos-he/rows.so"
 local function load(name) return assert(package.loadlib(path,"chaos_"..name)) end
 local reset,slot,horizontal,anchor,show,hide=load("reset"),load("slot"),load("horizontal"),load("anchor"),load("show"),load("hide")
 local selective,plain=load("selective"),load("plain")
 local moviesOn,moviesOff=load("movies_on"),load("movies_off")
 local digits={}
 for i=0,9 do digits[tostring(i)]=load("digit_"..i) end
 local function send(n)
  reset()
  for d in tostring(math.max(0,math.floor(n))):gmatch("%d") do digits[d]() end
 end
 local file=assert(io.open("chaos-he/strings.json","rb"))
 if expectedSpeechChecksum then
  local bytes=file:read("*a")
  local a,b=1,0
  for i=1,#bytes do
   a=(a+bytes:byte(i))%65521
   b=(b+a)%65521
  end
  if b*65536+a~=expectedSpeechChecksum then file:close() error("Damaged speech table") end
  assert(file:seek("set",0))
 end
 local keys={}
 for line in file:lines() do
  local id=line:match('^ "(%d+)":%["')
  if id then keys[tonumber(id)]=true end
 end
 file:close()
 for id,r in pairs(items) do
  if r[7]==0 or r[7]==-2 then assert(r[4]==id and keys[id],"Missing speech "..id) end
  if type(r[4])=="number" and r[4]>=1000000 then
   assert(keys[r[4]] and (r[7]~=-1 or keys[r[9]]),"Missing UI "..id)
  end
 end
 local visible={}
 local frame=0
 local function clear(instance)
  if visible[instance] then send(instance) hide() visible[instance]=nil end
 end
 return {
  movies=function(value) if value then moviesOn() else moviesOff() end end,
  mode=function(value) if value then selective() else plain() end end,
  begin=function() frame=frame+1 end,
  draw=function(instance,key,x,y)
   send(instance) slot()
   send(x) horizontal()
   send(y) anchor()
   send(key) show()
   visible[instance]=frame
  end,
  clear=clear,
  finish=function()
   for instance,seen in pairs(visible) do if seen~=frame then clear(instance) end end
  end
 }
end
local ready,speech=pcall(attachSpeech)
if not ready then print("Chaos speech unavailable",speech) return end
