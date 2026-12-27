import { type CSSProperties, useState } from "react";
import { gameTitle } from "../hebrewTitle";
import { useTranslation } from "../i18n";
import type { GameSummary } from "../types";
import styles from "./GameBanner.module.css";

export function GameBanner({ game }: { game: GameSummary }) {
  const { t, language } = useTranslation();
  const { banner } = game;
  const layers = banner?.layers;
  const title = gameTitle(game, language);
  const [failures, setFailures] = useState<ReadonlySet<string>>(new Set());
  const fail = (url: string) => setFailures((previous) => new Set(previous).add(url));
  const logo =
    language === "he" ? (layers?.logoHe ?? banner?.logoHe) : (layers?.logo ?? banner?.logo);
  const layered = !!logo && (!!layers || !!banner?.logoHe) && !failures.has(logo);
  const activeLanguage = layered ? language : banner?.he ? "he" : "en";
  const flat = banner?.[activeLanguage] ?? banner?.he ?? banner?.en;
  const background = layered ? (layers?.background ?? flat) : flat;
  const src = [background, flat].find((url) => url && !failures.has(url));
  const animated = layered && !!src && src === background;
  const position = layers?.placement;
  const style = {
    aspectRatio: banner?.aspectRatio,
    ...(position && {
      "--banner-left": `${position.left}%`,
      "--banner-top": `${position.top}%`,
      "--banner-width": `${position.width}%`,
      "--banner-height": `${position.height}%`,
    }),
  } as CSSProperties;

  return (
    <div
      className={src ? styles.banner : `${styles.banner} ${styles.fallback}`}
      style={style}
      data-layered={animated ? "true" : undefined}
    >
      {src ? (
        <img
          className={styles.art}
          src={src}
          alt={t("{0} · {1} banner", [title, activeLanguage === "he" ? t("Hebrew") : t("English")])}
          onError={() => fail(src)}
        />
      ) : (
        <span className={styles.fallbackTitle} dir="auto">
          {title}
        </span>
      )}
      {animated && logo && (
        <img
          className={styles.title}
          data-banner-logo
          src={logo}
          alt=""
          onError={() => fail(logo)}
        />
      )}
      {!layered && activeLanguage === "en" && banner?.logo && (
        <img className={styles.logo} src={banner.logo} alt="" />
      )}
    </div>
  );
}
