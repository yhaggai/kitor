/// <reference types="vite/client" />
import { type CSSProperties, useState } from "react";
import styles from "./GameBanner.module.css";

/** Percentages of the banner, measured from its physical left and top edges. */
export type BannerBox = { left: number; top: number; width: number; height: number };
export type BannerLayers = {
  background: string;
  logo: string;
  logoHe?: string;
  placement: BannerBox;
};

export type BannerData = {
  en?: string;
  he?: string;
  logo?: string;
  logoHe?: string;
  layers?: BannerLayers;
  aspectRatio?: number;
};

type BannerProps = {
  banner?: BannerData;
  language: "he" | "en";
  title: string;
  labels?: Record<"he" | "en", string>;
};

export function BannerArtwork({ banner, language, title, labels }: BannerProps) {
  const layers = banner?.layers;
  const [failures, setFailures] = useState<ReadonlySet<string>>(new Set());
  const fail = (url: string) => setFailures((previous) => new Set(previous).add(url));
  // A server-rendered image may have failed before React attached onError.
  const checkImage = (image: HTMLImageElement | null) => {
    if (image?.complete && !image.naturalWidth) {
      const url = image.getAttribute("src");
      if (url && !failures.has(url)) fail(url);
    }
  };
  const logo =
    language === "he" ? (layers?.logoHe ?? banner?.logoHe) : (layers?.logo ?? banner?.logo);
  const layered = !!logo && (!!layers || !!banner?.logoHe) && !failures.has(logo);
  const failedLogo = logo && failures.has(logo);
  const activeLanguage = layered || layers || failedLogo ? language : banner?.he ? "he" : "en";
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
          ref={checkImage}
          className={styles.art}
          src={src}
          alt={labels?.[activeLanguage] ?? title}
          onError={() => fail(src)}
        />
      ) : (
        <span className={styles.fallbackTitle} dir="auto">
          {title}
        </span>
      )}
      {animated && logo && (
        <img
          ref={checkImage}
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
