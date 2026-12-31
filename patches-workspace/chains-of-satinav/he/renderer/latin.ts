export const preserved = new Map([
  ["choice/5/D506/MC1/07/D506_m01_t07", "“Eius causa discimus”"],
  ["choice/5/D511/MC1/01/D511_m01_t01", "Ars Magica"],
  ["choice/5/D511/MC1/02/D511_m01_t02", "Historia"],
  ["choice/5/D511/MC1/03/D511_m01_t03", "Geographia"],
  ["choice/5/D511/MC1/04/D511_m01_t04", "Mathematica"],
]);

// Geron pauses instead of speaking on these three D406 branches.
for (const id of [11016, 11018, 11020]) preserved.set(`text/${id}`, "…<pa>");

// Academy cipher relies on the shapes of the Latin letters. Match exact cues only.
for (const [ids, source] of [
  [[18729, 19470, 19790], "“Eius.”<pa>"],
  [[19418, 19420, 25829, 25834, 30833], "Eius causa discimus! Eius causa discimus!<pa>"],
  [[19446, 19702, 19703, 19779], "“Eius causa discimus.”<pa>"],
  [[19452], "“Eius causa discimus ... Eius causa discimus ...”<pa>"],
  [[19454, 25832, 25900], "Eius causa discimus ...  <pa>"],
  [[25828, 25830], "Eius causa discimus ... Eius causa discimus ...<pa>"],
  [[25831, 25901], "Eius – causa – discimus.<pa>"],
] as const)
  for (const id of ids) preserved.set(`text/${id}`, source);

// Read aloud before the scholar translates the inscriptions.
for (const [id, s] of [
  [28241, "Ne discere cessa."],
  [28244, "“Pro ... sapientia diecere."],
  [28245, "Pro animum ... abstinere."],
  [28246, "Pro ... ”"],
  [28247, "“Pro Regnum mori.”"],
  [28251, "Quid est ... veritas."],
] as const)
  preserved.set(`text/${id}`, `${s}<pa>`);
