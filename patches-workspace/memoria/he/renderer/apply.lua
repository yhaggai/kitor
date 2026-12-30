local ok,problem=pcall(function()
  local targets,names=collect()
  local preference=languagePreference(assets.."text-language",targets,names)
  rows.hebrew="9999901"
  rows.english="9999902"
  local manifest=assert(io.open(assets.."images.json","r"))
  local json=manifest:read("*a")
  manifest:close()
  local images,checked={},{}
  for id,file in json:gmatch('"(%d+)":"(%d+)"') do images[id]=file end
  local ranges,packed={},nil
  local index=io.open(assets.."ranges.json","r")
  if index then
   for id,offset,size in index:read("*a"):gmatch('"(%d+)":%[(%d+),(%d+)%]') do
    ranges[id]={tonumber(offset),tonumber(size)}
   end
   index:close()
   packed=assert(io.open(assets.."images.bin","rb"))
  end
  local function check(slot)
   slot=assert(images[tostring(slot)],tostring(slot))
   if checked[slot] then return end
   checked[slot]=true
   local stream=packed or assert(io.open(assets..slot..".png","rb"))
   if packed then
    local range=assert(ranges[slot],slot)
    assert(range[2]>=8 and range[1]+range[2]<=packed:seek("end"))
    assert(packed:seek("set",range[1]))
   end
   local header=stream:read(8)
   if not packed then stream:close() end
   assert(header==string.char(137,80,78,71,13,10,26,10))
  end
  check(rows.hebrew) check(rows.english)
  for _,option in pairs(choices) do check(option[1]) end
  for _,entry in pairs(dynamic) do
   check(entry[1])
   if entry[3] then check(entry[3]) end
  end
  local count=0
  for slot in pairs(targets) do check(slot) count=count+1 end
  if packed then packed:close() end
  local success,err=pcall(function()
   if preference.enabled() then preference.apply(true) end
   attach(modulePath,rows,preference,choices,dynamic,objects,panels)
  end)
  if not success then preference.apply(false) error(err) end
  memoriaTrace("slots",tostring(count),tostring(preference.enabled()))
end)
memoriaTrace("attached",tostring(ok),tostring(problem))
