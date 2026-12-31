-- The first hook sees the original English. Preserve it in memory so
-- later hooks can restore English even when the mask is already active.
KitorChaosOriginals=KitorChaosOriginals or {}
local function originalText(id,row,current)
 if type(row[2])=="string" then return end
 local value=KitorChaosOriginals[id] or current
 local a,b=1,0
 for i=1,#value do
  a=(a+value:byte(i))%65521
  b=(b+a)%65521
 end
 assert(b*65536+a==row[2],"Unexpected original "..id)
 KitorChaosOriginals[id]=value
 row[2]=value
end
