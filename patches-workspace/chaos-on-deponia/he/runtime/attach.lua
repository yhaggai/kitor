if ok and not kitorDraw then
 local loaded,why=pcall(require,"lua/io")
 if not loaded or not kitorDraw then
  changeTexts(false)
  print("Chaos renderer unavailable",why)
 end
end
