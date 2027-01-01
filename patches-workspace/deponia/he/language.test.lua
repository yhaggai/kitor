-- In-memory preferences keep the test independent of any installed game.
local files = {}
function io.open(path, mode)
  if mode == "r" and not files[path] then return nil end
  return {
    read = function() return files[path] end,
    write = function(_, value) files[path] = value return true end,
    close = function() return true end,
  }
end
function os.rename(from, to)
  files[to], files[from] = files[from], nil
  return true
end

local language = 1
VGameStandardLanguage = 1
game = {
  getLink = function()
    return {
      getId = function() return {id = language} end,
    }
  end,
}

local path = "kitor-he/text-language"
local moves = {}
local function selectPosition(index)
  userSelectedSubValue = index
  userSelectedSub = lang_TempSubTable[index]
end

local function launch(initial)
  local original = {{"EN", "EN", 1}, {"DE", "DE", 2}, {"FR", "FR", 3}, {"XX", "IT", 4}}
  local entries = {table.unpack(original)}
  lang_DataTable = original
  function startLangAnimations(fail)
    assert(#original == 5 and original[5][1] == "XX" and original[5][2] == "HE")
    if fail then error("animation failed") end
    lang_TempSubTable = {"EN", "DE", "FR", "HE", "IT"}
    userSelectedSubValue = initial or 1
    userSelectedSub = lang_TempSubTable[userSelectedSubValue]
    return 42
  end
  function setSelectLanguage(value) return value end
  function moveLangSubAni(direction, committedIndex)
    moves[#moves + 1] = direction
    if committedIndex then selectPosition(committedIndex) end
    return 42
  end
  dofile("language.lua")

  local function checkTable()
    assert(lang_DataTable == original and #original == #entries)
    for i, entry in ipairs(entries) do assert(original[i] == entry) end
  end
  assert(startLangAnimations() == 42)
  checkTable()
  assert(table.concat(lang_TempSubTable, "|") == "EN|DE|FR|HE|HE|IT")
  local ok, failure = pcall(startLangAnimations, true)
  assert(not ok and failure:find("animation failed"))
  checkTable()
end

local function checkMove(direction, committedIndex, expected)
  moves = {}
  assert(moveLangSubAni(direction, committedIndex) == 42)
  assert(table.concat(moves, ",") == expected)
end

launch()
assert(not deponiaHebrew() and deponiaPlain() == 0 and userSelectedSub == "EN")
assert(deponiaSubtitleLabel() == nil)
selectPosition(4)
assert(deponiaSubtitleLabel() == 1)
checkMove(1, nil, "1")
checkMove(1, 4, "1")
checkMove(1, 5, "1,5")
assert(deponiaSubtitleLabel() == 2)
checkMove(-1, nil, "-1")
checkMove(-1, 4, "-1,4")
assert(deponiaSubtitleLabel() == 1)
checkMove(-1, 3, "-1")
checkMove(1, 4, "1")
assert(setSelectLanguage("DE|HE") == "DE|EN" and deponiaHebrew())
assert(files[path] == "Hebrew" and deponiaPlain() == 1)
launch()
assert(userSelectedSub == "HE" and userSelectedSubValue == 4 and deponiaPlain() == 1)

selectPosition(5)
assert(setSelectLanguage("DE|HE") == "DE|EN" and deponiaHebrew())
assert(files[path] == "Hebrew-selective" and deponiaPlain() == 0)
launch()
assert(userSelectedSub == "HE" and userSelectedSubValue == 5 and deponiaPlain() == 0)
userSelectedSubValue = 6
assert(deponiaSubtitleLabel() == nil and setSelectLanguage("DE|HE") == nil)
assert(files[path] == "Hebrew-selective")

launch(5)
assert(userSelectedSub == "IT" and userSelectedSubValue == 6 and deponiaSubtitleLabel() == nil)
assert(setSelectLanguage("DE|IT") == "DE|IT" and not deponiaHebrew())
assert(setSelectLanguage("DE|EN") == "DE|EN" and not deponiaHebrew())
assert(setSelectLanguage("DE|FR") == "DE|FR" and not deponiaHebrew())
assert(setSelectLanguage("FR|DE") == "FR|DE" and not deponiaHebrew())
selectPosition(4)
assert(setSelectLanguage("EN|HE") == "EN|EN" and deponiaHebrew())
language = 2
assert(not deponiaHebrew())
language = 1

launch()
assert(deponiaHebrew() and userSelectedSub == "HE")
assert(setSelectLanguage("EN|EN") == "EN|EN" and files[path] == "English")
launch()
assert(not deponiaHebrew() and deponiaPlain() == 0 and userSelectedSub == "EN")
files[path] = "invalid"
launch()
assert(not deponiaHebrew() and deponiaPlain() == 0 and userSelectedSub == "EN")
print("verified")
