import { useState } from "react";
import { gameTitle } from "../hebrewTitle";
import { useTranslation } from "../i18n";
import type { GameSummary } from "../types";

export function GameBanner({ game }: { game: GameSummary }) {
  const { t, language: appLanguage } = useTranslation();
  const title = gameTitle(game, appLanguage);
  const titleIsHebrew = /[\u0590-\u05FF]/.test(title);
  const [failedSrc, setFailedSrc] = useState<string>();
  const layered = !!game.banner?.logoHe;
  const activeLanguage = layered ? appLanguage : game.banner?.he ? "he" : "en";
  const logo = activeLanguage === "he" ? game.banner?.logoHe : game.banner?.logo;
  const [failedLogo, setFailedLogo] = useState<string>();
  const src = game.banner?.[activeLanguage];
  const failed = !!src && failedSrc === src;
  return (
    <div
      className={`kt-game-banner ${!src || failed ? "kt-game-banner--fallback" : ""}`}
      style={{ aspectRatio: game.banner?.aspectRatio }}
      data-layered={layered && !failed ? "true" : undefined}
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
          {logo &&
            (failedLogo === logo ? (
              <div className="kt-banner-fallback-title" dir="auto">
                {title}
              </div>
            ) : (
              <img
                className="kt-game-banner-logo"
                src={logo}
                alt=""
                onError={() => setFailedLogo(logo)}
              />
            ))}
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
