-- The profile's English display language can show either English or Hebrew.
-- Never overwrite the hidden backup entries or any sound fields.
local preferencePath="kitor-text-language"
local function readPreferenceMode()
 local f=io.open(preferencePath,"r")
 if not f then return "HE" end
 local value=f:read("*l")
 f:close()
 return value
end
local function readPreference()
 local value=readPreferenceMode()
 return value=="HE" or value=="PLAIN"
end
-- Keep a private reference cache for this loaded script only. Validate IDs
-- before every change and always fetch fresh language and speech fields.
local refs={}
local function indexTexts()
 local lookups=0
 for id,r in pairs(items) do
  local t=refs[id]
  if not t or t:isEmpty() or t:getId().id~=id then
   t=getObject("(14,"..id..")")
   assert(t:getId().id==id,"ID mismatch "..id)
   refs[id]=t
   lookups=lookups+1
  end
 end
 return refs,lookups
end
local function changeTexts(hebrew)
 local refs,fallback=indexTexts()
 local changes={}
 for id,r in pairs(items) do
  local t=refs[id]
  local langs=t:getTexts(VTextTextLanguages)
  local found=false
  for _,l in ipairs(langs) do
   if l.text==nil then l.text="" end
   if l.language==1 then
    originalText(id,r,l.text)
    assert(l.text==r[2] or l.text==r[3],"Source mismatch "..id)
    found=true
    local nextText=hebrew and r[3] or r[2]
    if nextText~=l.text then
     changes[#changes+1]={t,langs,l,l.text,nextText}
    end
   end
  end
  assert(found,"Missing English "..id)
 end
 local applied=0
 local success,message=pcall(function()
  for i,row in ipairs(changes) do
   applied=i
   row[3].text=row[5]
   row[1]:setValue(VTextTextLanguages,row[2])
  end
 end)
 if not success then
  for i=applied,1,-1 do
   local row=changes[i]
   row[3].text=row[4]
   row[1]:setValue(VTextTextLanguages,row[2])
  end
  error(message)
 end
 return applied,fallback
end
local hebrewEnabled=readPreference()
local ok,err=pcall(changeTexts,hebrewEnabled)
if not ok then hebrewEnabled=false print("Kitor text setup failed",err) end
