local shape=package.loadlib("kitor-he/font.so","deponia_font")
local cachedMode=deponiaPlain()
local function lineSprite(row)
 if cachedMode~=deponiaPlain() then
  cachedMode=deponiaPlain()
  cache,order={},{}
 end
 local value=cache[row]
 if value then return value[1],value end
 if not shape then return nil end
 local bytes,w,h=shape(row[1],row[2],row[3],deponiaPlain(),row[5] or 32)
 if not bytes then return nil end
 -- The 5.0.1 player accepts loadMemoryPNG but displays an empty sprite.
 local image=loadSpriteBytes(bytes)
 if not image then return nil end
 value={image,w,h,row[4]}
 if #order>=64 then cache[table.remove(order,1)]=nil end
 order[#order+1]=row
 cache[row]=value
 return image,value
end

-- Both entries use the player's flag and arrows. Only the caption is added.
local choices={
 {"עברית",650,0xffffff},
 {"עברית עם ניקוד מסייע",650,0xffffff}
}
local function drawChoice()
 if game:getLink(VGameCurrentScene):getName()~="sys_language_select" then return end
 local row=choices[deponiaSubtitleLabel()]
 if not row then return end
 local sprite,r=lineSprite(row)
 if not sprite then return end
 sprite.position={x=math.floor(950-r[2]/2),y=math.floor(812-r[3]/2)}
 graphics.drawSprite(sprite,1)
end
function deponiaDrawChoice() pcall(drawChoice) end
graphics.addDrawFunc("deponiaDrawChoice()",1)
