-- Resolve filtered dialogue rows by the original table identity, including exits.
local function installChoices(choices,enabled)
 local slots={["11695"]=1,["11696"]=2,["11697"]=3,["11698"]=4,["11699"]=5,["11700"]=6,["12477"]="exit"}
 local pending={}
 local original=setup_choices
 if original and choices and next(choices) then
  setup_choices=function()
   pending={}
   original()
   if language~="english" or not enabled() then return end
   local d="D"..getObject("Values[sys_current_dialogue]"):getInt(T328)
   local m="MC"..getObject("Values[sys_current_dialogue_level]"):getInt(T328)
   local level=dialogue[d] and dialogue[d][m]
   if not level or not current_menu then return end
   for id,slot in pairs(slots) do
    local entry=current_menu[slot]
    if entry then
     for k,item in pairs(level) do
      if rawequal(item,entry) then
       local key=d.."/"..m.."/"..k
       local texture=choices[key]
       if texture and texture[2]==entry.english then
        local target=getObject("Values[sys_button_"..slot.."_caption]")
        target:setValue(T632,string.rep(" ",#entry.english))
        pending[id]=texture[1]
        memoriaTrace("option",id,key,texture[1])
       end
       break
      end
     end
    end
   end
  end
 end
 return slots,function(id) return pending[id] end
end
