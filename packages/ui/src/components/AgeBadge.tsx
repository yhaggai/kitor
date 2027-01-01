import { useTranslation } from "../i18n";
import type { GameSummary } from "../types";
import styles from "./AgeBadge.module.css";

export function AgeBadge({
  rating,
  onOpen,
}: {
  rating: NonNullable<GameSummary["ageRating"]>;
  onOpen?: (url: string) => void;
}) {
  const { t, language } = useTranslation();
  const { age, source, scope, url } = rating;
  const display = age === "E" || age === "0+" ? t("Everyone") : age;
  const system = source === "Steam DE" ? t("Steam in Germany") : source;
  const detail = t("Age rating for {0} by {1}", [scope ?? t("this game"), system]);

  const content = rating.content;
  const warning = content ? [content.source, content[language]].filter(Boolean).join(" · ") : "";

  const badge = (
    <span className={styles.ageBadge} dir="ltr">
      <strong>{display}</strong>
      {source}
      <span role="tooltip" dir="auto">
        {detail}
        {warning && (
          <>
            <br />
            {warning}
          </>
        )}
      </span>
    </span>
  );
  if (!onOpen) return badge;
  return (
    <button
      type="button"
      className={styles.ageLink}
      aria-label={`${detail} — ${display} ${warning}`}
      onClick={() => onOpen(url)}
    >
      {badge}
    </button>
  );
}
