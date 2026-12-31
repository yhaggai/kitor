do
 local loaded,enable,disable,active
 local function refresh()
  local mode=game:getInt(VGameTextOutput)
  local wanted=game:getLink(VGameStandardLanguage):getId().id==1 and
    (mode==eTextAndSpeechOutput or mode==eOnlyTextOutput)
  if wanted==active then return end
  if wanted and not loaded then
   loaded=true
   enable=package.loadlib("kitor-movie/captions.so","deponia_captions_on")
   disable=package.loadlib("kitor-movie/captions.so","deponia_captions_off")
  end
  if enable and disable then
   if wanted then enable() else disable() end
  end
  active=wanted
 end
 function kitorMovieRefresh()
  pcall(refresh)
 end
 registerEventHandler("mainLoop","kitorMovieRefresh")
 kitorMovieRefresh()
end
