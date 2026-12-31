-- Reissue the stock button display action after changing an already visible menu.
local function refreshLabels()
 if game:getLink(VGameCurrentScene):getId().id~=176 or panel~="main" then return end
 local action=Actions[4767]
 assert(action and not action:isEmpty() and action:getId().id==12975,"unexpected menu refresh action")
 assert(type(startAction)=="function","missing action dispatcher")
 local result=startAction(action)
 assert(result~=false,"native label refresh refused")
 record("refresh",12975,tostring(result))
end
