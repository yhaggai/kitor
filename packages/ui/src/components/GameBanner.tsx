import { type CSSProperties, useState } from "react";
import { gameTitle } from "../hebrewTitle";
import { useTranslation } from "../i18n";
import type { BannerLayers, BannerTitle, GameSummary } from "../types";

function logoStyle(layer?: BannerTitle): CSSProperties {
  const crop = layer?.crop;
  if (!crop) return {};
  // The source stays intact. Only its title rectangle is visible through the moving frame.
  return {
    objectFit: "fill",
    width: `${10000 / crop.width}%`,
    height: `${10000 / crop.height}%`,
    left: `${(-100 * crop.left) / crop.width}%`,
    top: `${(-100 * crop.top) / crop.height}%`,
  };
}

function backgroundStyle(fade: BannerLayers["fade"]): CSSProperties {
  if (!fade) return {};
  const direction = fade.edge === "left" ? "right" : "bottom";
  return {
    maskImage: `linear-gradient(to ${direction}, transparent ${fade.from}%, black ${fade.to}%)`,
  };
}

export function GameBanner({ game }: { game: GameSummary }) {
  const { t, language } = useTranslation();
  const title = gameTitle(game, language);
  const [failures, setFailures] = useState<ReadonlySet<string>>(new Set());
  const failed = (url: string) => setFailures((previous) => new Set(previous).add(url));
  const banner = game.banner;
  const layers = banner?.layers;
  const layered = !!layers || !!banner?.logoHe;
  const activeLanguage = layered ? language : banner?.he ? "he" : "en";
  const flat = banner?.[activeLanguage] ?? banner?.he ?? banner?.en;
  const background = layers?.background ?? flat;
  const src = [background, flat].find((url) => url && !failures.has(url));
  const showLayers = layered && !!src && src === background;
  const layer = layers?.[language];
  const placement = layer?.placement ?? { left: 34, top: 1, width: 32, height: 51 };
  const logo = layer?.src ?? (language === "he" && layered ? banner?.logoHe : banner?.logo);
  const style = {
    aspectRatio: banner?.aspectRatio,
    ...(showLayers && {
      "--banner-left": `${placement.left}%`,
      "--banner-top": `${placement.top}%`,
      "--banner-width": `${placement.width}%`,
      "--banner-height": `${placement.height}%`,
      "--banner-travel": `${Math.max(0, 99 - placement.top - placement.height)}%`,
      backgroundColor: layers?.fade?.color,
    }),
  } as CSSProperties;

  return (
    <div
      className={`kt-game-banner ${!src ? "kt-game-banner--fallback" : ""}`}
      style={style}
      data-layered={showLayers ? "true" : undefined}
      data-cropped={showLayers && layer?.clip ? "true" : undefined}
    >
      {src ? (
        <>
          <img
            className="kt-game-banner-art"
            src={src}
            style={showLayers ? backgroundStyle(layers?.fade) : undefined}
            alt={t("{0} · {1} banner", [
              title,
              activeLanguage === "he" ? t("Hebrew") : t("English"),
            ])}
            onError={() => failed(src)}
          />
          {showLayers ? (
            <div className="kt-game-banner-title">
              {logo && !failures.has(logo) ? (
                <div className="kt-game-banner-frame" style={{ clipPath: layer?.clip }}>
                  <img
                    className="kt-game-banner-logo"
                    src={logo}
                    alt=""
                    style={logoStyle(layer)}
                    onError={() => failed(logo)}
                  />
                </div>
              ) : (
                <span className="kt-banner-fallback-title" dir="auto">
                  {title}
                </span>
              )}
            </div>
          ) : (
            !layered &&
            activeLanguage === "en" &&
            logo && <img className="kt-game-banner-logo" src={logo} alt="" />
          )}
        </>
      ) : (
        <div className="kt-banner-fallback-title" dir="auto">
          {title}
        </div>
      )}
    </div>
  );
}
