import { PatchLanguage } from "@kitor/registry";
import type { AvailablePatchInfo, InstalledPatchInfo } from "@/store/store";

export function patchOptionLabel(
  language: PatchLanguage | "",
  languages: readonly PatchLanguage[] = []
): string {
  if (language === PatchLanguage.HebrewDub) return "Hebrew with Hebrew voices";
  if (language === PatchLanguage.Hebrew) {
    if (languages.includes(PatchLanguage.HebrewNiqqud)) return "Hebrew without nikud";
    if (languages.includes(PatchLanguage.HebrewDub)) return "Hebrew with original voices";
    return "Hebrew";
  }
  if (language === PatchLanguage.HebrewNiqqud) return "Hebrew with nikud";
  return language;
}

export function selectedPatchOption(
  available: AvailablePatchInfo[],
  installed: InstalledPatchInfo[],
  choice: PatchLanguage | ""
) {
  const language = choice || installed.find((patch) => patch.status === "active")?.language;
  return available.find((patch) => patch.language === language) ?? available[0];
}
