local function languagePreference(file,targets,names)
 local stream=io.open(file,"r")
 local hebrew=true
 if stream then hebrew=stream:read("*l")=="Hebrew" stream:close() end
 local function apply(mode)
  for _,entry in ipairs(names or {}) do
   local name=mode and entry.unique or entry.original
   if entry.object:getName()~=name then entry.object:setName(name) end
   assert(entry.object:getName()==name,"text identity readback failed")
  end
  for _,entry in pairs(targets) do
   local value=mode and entry.blank or entry.original
   entry.link:setValue(T256,value)
   assert(entry.link:getStr(T256)==value,"text readback failed")
  end
 end
 local function switch(mode)
  if mode==hebrew then return true end
  local temp=file..".new"
  local out=io.open(temp,"w")
  if not out then return false end
  local written=out:write(mode and "Hebrew" or "English")
  if not out:close() or not written then os.remove(temp) return false end
  if not pcall(apply,mode) or not os.rename(temp,file) then
   apply(hebrew)
   os.remove(temp)
   return false
  end
  hebrew=mode
  return true
 end
 return {apply=apply,switch=switch,enabled=function()return hebrew end}
end
