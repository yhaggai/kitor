-- The movie player suspends gameplay drawing. Select an unused caption
-- language only for Hebrew display, never changing the audio language.
local movieEnabled=false
local function syncMovies()
 local english=langVar and langVar[2]=="EN"
 local enabled=english and hebrewEnabled and Conditions["sys_show_subtitles"]:getBool(VConditionValue)
 local current=game:getStr(VGameVideoSubtitleLanguage)
 if enabled and current=="English" then
  game:setValue(VGameVideoSubtitleLanguage,"Hebrew")
  current=game:getStr(VGameVideoSubtitleLanguage)
 elseif not enabled and current=="Hebrew" and lang_ISOTable and langVar and lang_ISOTable[langVar[2]] then
  game:setValue(VGameVideoSubtitleLanguage,lang_ISOTable[langVar[2]])
 end
 enabled=enabled and current=="Hebrew" or false
 if movieEnabled~=enabled then
  speech.movies(enabled)
  movieEnabled=enabled
  record("movies",enabled)
 end
end
local beforeMovies=kitorTick
local movieError=false
function kitorTick()
 beforeMovies()
 if movieError then return end
 local success,reason=pcall(syncMovies)
 if not success then
  movieError=true
  speech.movies(false)
  record("movie-error",reason)
 end
end
