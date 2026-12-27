import { gameTitle } from "../hebrewTitle";
import { useTranslation } from "../i18n";
import type { GameSummary } from "../types";
import { BannerArtwork } from "./BannerArtwork";

export function GameBanner({ game }: { game: GameSummary }) {
  const { t, language } = useTranslation();
  const title = gameTitle(game, language);
  return (
    <BannerArtwork
      banner={game.banner}
      language={language}
      title={title}
      labels={{
        he: t("{0} · {1} banner", [title, t("Hebrew")]),
        en: t("{0} · {1} banner", [title, t("English")]),
      }}
    />
  );
}
