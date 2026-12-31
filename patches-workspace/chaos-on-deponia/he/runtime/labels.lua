local baseLabels=kitorDraw
function kitorDraw()
 baseLabels()
 if drawingChoices or last==176 or last==178 then return end
 local obj=game:getLink(VGameCurrentObject)
 if obj:isEmpty() then return end
 local kind=obj:getId().tableId
 if kind~=eObjects and kind~=eCharacters then return end
 local text=obj:getLink(kind==eCharacters and VCharacterName or VObjectName)
 if text:isEmpty() then return end
 local r=items[text:getId().id]
 if not r or r[7]~=-3 then return end
 local cursor=getCursorPos()
 local top=cursor.y-r[6]-32
 show(r,cursor.x,top<6 and cursor.y+36 or top)
end
