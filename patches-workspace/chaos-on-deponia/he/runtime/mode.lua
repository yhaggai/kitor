local partial=readPreferenceMode()~="PLAIN"
local preview=partial
local function applyMode(value)
 partial=value
 local function swap(target,choices)
  local data=choices[value and 2 or 1]
  for i,v in ipairs(data) do target[i+3]=v end
  target.sprite=nil
  target.hover=nil
 end
 for id,pair in pairs(modeRows) do swap(items[id],pair) end
 for id,pair in pairs(modeHints) do swap(menuArt[id],pair) end
 speech.mode(value)
end
applyMode(partial)
