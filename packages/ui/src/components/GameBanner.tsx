import { useState } from "react";
import { gameTitle } from "../hebrewTitle";
import { useTranslation } from "../i18n";
import type { GameSummary } from "../types";

export function GameBanner({ game }: { game: GameSummary }) {
  const { t, language: appLanguage } = useTranslation();
  const title = gameTitle(game, appLanguage);
  const titleIsHebrew = /[\u0590-\u05FF]/.test(title);
  const [failedSrc, setFailedSrc] = useState<string>();
  const activeLanguage = game.banner?.he ? "he" : "en";
  const src = game.banner?.[activeLanguage];
  const failed = !!src && failedSrc === src;
  return (
    <div
      className={`kt-game-banner ${!src || failed ? "kt-game-banner--fallback" : ""}`}
      style={{ aspectRatio: game.banner?.aspectRatio }}
    >
      {src && !failed ? (
        <>
          <img
            className="kt-game-banner-art"
            src={src}
            alt={t("{0} · {1} banner", [
              title,
              activeLanguage === "he" ? t("Hebrew") : t("English"),
            ])}
            onError={() => setFailedSrc(src)}
          />
          {activeLanguage === "en" && game.banner?.logo && (
            <img className="kt-game-banner-logo" src={game.banner.logo} alt="" />
          )}
        </>
      ) : (
        <div
          className="kt-banner-fallback-title"
          dir={titleIsHebrew ? "rtl" : "auto"}
          lang={titleIsHebrew ? "he" : undefined}
        >
          {title}
        </div>
      )}
    </div>
  );
}
