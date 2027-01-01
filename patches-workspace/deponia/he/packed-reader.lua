local serial=0
local function loadSpriteBytes(bytes)
 serial=serial+1
 local dir="kitor-he/render-"..os.time().."-"..serial
 if not lfs.mkdir(dir) then return nil end
 local name=dir.."/label.png"
 local ok,image=pcall(function()
  local temp=assert(io.open(name,"wb"))
  local written=temp:write(bytes)
  local closed=temp:close()
  assert(written and closed)
  return assert(graphics.loadFromFile(name))
 end)
 os.remove(name)
 lfs.rmdir(dir)
 if ok then return image end
 return nil
end
local function loadPacked(path)
 local entry=offsets[path]
 if not entry then return nil end
 local file=assert(io.open("kitor-he/images.bin","rb"))
 local start=file:seek("set",entry[1])
 local bytes=start==entry[1] and file:read(entry[2])
 file:close()
 if not bytes or #bytes~=entry[2] or bytes:sub(1,8)~="\137PNG\r\n\26\n" then return nil end
 return loadSpriteBytes(bytes)
end
