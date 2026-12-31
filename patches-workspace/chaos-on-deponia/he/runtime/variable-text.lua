local variableKeys={
 [63716]="caption_skip",[131536]="caption_help",
 [64947]="show_hint",[64949]="show_hint",
 [61634]="sys_extras_video_title",[127943]="sys_extras_video_title",[127945]="sys_extras_video_title",
 [127947]="sys_extras_video_title",[127949]="sys_extras_video_title",[127951]="sys_extras_video_title",
 [127953]="sys_extras_video_title",[127955]="sys_extras_video_title",[127957]="sys_extras_video_title"
}
local function variableRow(id)
 local key=variableKeys[id]
 if not key or not hebrewEnabled or not langVar or langVar[2]~="EN" then return nil end
 local image=hintImages[key]
 if image and Values[key]:getStr(VValueString)=="א" then
  image[7]=-6
  return image
 end
 return nil
end
