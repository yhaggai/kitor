do
 local loaded,enable,disable,active,previous,lastMode
 local function refresh()
  local mode=game:getInt(VGameTextOutput)
  local wanted=deponiaHebrew() and
    (mode==eTextAndSpeechOutput or mode==eOnlyTextOutput)
  if not wanted then
   if active then
    disable()
    if game:getStr(VGameVideoSubtitleLanguage)=="heb" then
     game:setValue(VGameVideoSubtitleLanguage,previous)
    end
   end
   active=nil
   return
  end
  if not loaded then
   loaded=true
   enable=package.loadlib("kitor-movie/captions.so","deponia_captions_on")
   disable=package.loadlib("kitor-movie/captions.so","deponia_captions_off")
  end
  if not enable or not disable then return end
  local language=game:getStr(VGameVideoSubtitleLanguage)
  if active==nil or lastMode~=deponiaPlain() then
   lastMode=deponiaPlain()
   active=not not enable(lastMode)
  end
  if active and language~="heb" then
   previous=language
   game:setValue(VGameVideoSubtitleLanguage,"heb")
  end
 end
 function kitorMovieRefresh()
  pcall(refresh)
 end
 registerEventHandler("mainLoop","kitorMovieRefresh")
 kitorMovieRefresh()
end
