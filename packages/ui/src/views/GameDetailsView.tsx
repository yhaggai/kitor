import { ArrowLeft, Expand } from "lucide-react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { categoryEmoji, categoryLabel } from "../categories";
import { AgeBadge } from "../components/AgeBadge";
import { Button } from "../components/Button";
import expandStyles from "../components/ExpandIcon.module.css";
import { FlowDialog } from "../components/FlowDialog";
import { GameBanner } from "../components/GameBanner";
import { GameBox } from "../components/GameBox";
import { GameCover } from "../components/GameCover";
import { GameGallery } from "../components/GameGallery";
import { ManageMenu } from "../components/ManageMenu";
import { gameTitle } from "../hebrewTitle";
import { useTranslation } from "../i18n";
import type { Collection, GameSummary } from "../types";
import styles from "./GameDetailsView.module.css";

export function GameDetailsView({
  game,
  collection,
  onBack,
  actions,
  onOpenRating,
  manage,
  manageControl,
  translation,
  translationCredit,
}: {
  game: GameSummary;
  collection: Collection;
  onBack: () => void;
  actions?: ReactNode;
  onOpenRating?: (url: string) => void;
  manage?: ReactNode;
  manageControl?: ReactNode;
  translation?: ReactNode;
  translationCredit?: ReactNode;
}) {
  const { t, language } = useTranslation();
  const [boxOpen, setBoxOpen] = useState(false);
  const id = useId();
  const title = gameTitle(game, language);
  const titleIsHebrew = /[\u0590-\u05FF]/.test(title);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Leave Escape to open modals (game box, gallery, confirms).
      if (document.querySelector("dialog[open], [role='dialog']")) return;
      event.preventDefault();
      onBack();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onBack]);
  return (
    <section data-game-details className={styles.details} aria-label={t("{0} details", [title])}>
      <div className={styles.detailNavigation}>
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft size={18} />
          {t("Back to")} {collection === "library" ? t("library") : t("discovery")}
        </Button>
      </div>
      {game.windowsOnly && (
        <p className={styles.platformNotice}>{t("Supported by Windows only")}</p>
      )}
      <GameBanner game={game} />
      <div className={`${styles.detailHero} ${styles.detailHeroBanner}`}>
        <div data-detail-art className={styles.detailArt}>
          <button
            type="button"
            className={styles.boxPreview}
            aria-label={t("Inspect {0} game box", [title])}
            aria-haspopup="dialog"
            title={t("Click to inspect game box")}
            onClick={() => setBoxOpen(true)}
          >
            <GameCover game={game} />
            <span data-expand-icon className={expandStyles.boxExpand} aria-hidden="true">
              <Expand size={16} />
            </span>
          </button>
          {actions && <div className={styles.primaryActions}>{actions}</div>}
        </div>
        <div data-detail-copy className={styles.detailCopy}>
          <div data-detail-title-row className={styles.detailTitleRow}>
            <h1
              data-detail-heading
              tabIndex={-1}
              dir={titleIsHebrew ? "rtl" : "auto"}
              lang={titleIsHebrew ? "he" : undefined}
            >
              {title}
            </h1>
            {manageControl}
            {manage && <ManageMenu>{manage}</ManageMenu>}
          </div>
          {game.ageRating && <AgeBadge rating={game.ageRating} onOpen={onOpenRating} />}
          {!!game.tags?.length && (
            <div className={styles.detailTags}>
              {game.tags.map((tag) => (
                <bdi key={tag}>
                  <span aria-hidden="true">{categoryEmoji[tag]}</span> {t(categoryLabel(tag))}
                </bdi>
              ))}
            </div>
          )}
          {game.windowsOnly && <p className={styles.platformNotice}>{t("Windows only")}</p>}
          {!!game.originalDevelopers?.length && (
            <p>
              {t("Original developers")} ·{" "}
              <bdi>{game.originalDevelopers.map((studio) => studio.name).join(", ")}</bdi>
            </p>
          )}
          {!!game.publishers?.length && (
            <p>
              {t(game.publishers.length === 1 ? "Publisher" : "Publishers")} ·{" "}
              <bdi>{game.publishers.map((studio) => studio.name).join(", ")}</bdi>
            </p>
          )}
          <div className={styles.detailDescription}>
            <p dir="rtl" lang="he">
              {game.description || "הרפתקה חדשה מחכה לכם."}
            </p>
          </div>
        </div>
      </div>
      <GameGallery key={game.id} title={title} screenshots={game.screenshots} />
      {boxOpen && (
        <FlowDialog title={t("{0} · Game box", [title])} onClose={() => setBoxOpen(false)}>
          <div className={styles.boxModalViewer}>
            <GameBox key={game.id} game={game} />
          </div>
        </FlowDialog>
      )}
      <section className={styles.detailPanel} aria-labelledby={`${id}-translation`}>
        <h2 id={`${id}-translation`}>{t("Community translation")}</h2>
        {game.translationBeta && (
          <p>{t("This Hebrew translation is still in beta and needs further testing.")}</p>
        )}
        <p>
          {t("Language:")} {game.language || t("Not available")}
        </p>
        {translationCredit}
        {game.author && (
          <p dir="auto">
            {t("Translation by")} {game.author}
          </p>
        )}
        {game.version && (
          <p>
            {t("Version")} {game.version}
          </p>
        )}
        {translation}
      </section>
    </section>
  );
}
