import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Check, X } from "lucide-react";
import { categoryEmoji, categoryLabel, type GameCategory } from "../categories";
import { useTranslation } from "../i18n";
import menuStyles from "./CollectionMenu.module.css";
import styles from "./TagFilterDropdown.module.css";

type TagFilterDropdownProps = {
  availableTags: readonly GameCategory[];
  tags: readonly GameCategory[];
  onToggle: (tag: GameCategory) => void;
  onClear: () => void;
};

export function TagFilterDropdown({
  availableTags,
  tags,
  onToggle,
  onClear,
}: TagFilterDropdownProps) {
  const { t, language } = useTranslation();
  if (!availableTags.length) return null;
  const direction = language === "he" ? "rtl" : "ltr";
  const tagNames = tags.map((tag) => t(categoryLabel(tag))).join(", ");

  return (
    <div className={styles.tagFilter}>
      <Dropdown.Root dir={direction} modal={false}>
        <Dropdown.Trigger>
          <span>{t("Tags")}</span>
          {!!tags.length && (
            <>
              <span>{t("contains any")}</span>
              <span>
                <span aria-hidden="true">
                  {tags
                    .slice(0, 3)
                    .map((tag) => categoryEmoji[tag])
                    .join("")}
                </span>{" "}
                {tags.length === 1 ? tagNames : t("{0} tags", [String(tags.length)])}
                <span className={styles.preview}>{tagNames}</span>
              </span>
            </>
          )}
        </Dropdown.Trigger>
        <Dropdown.Content
          data-collection-menu
          className={menuStyles.collectionMenu}
          align="start"
          sideOffset={4}
        >
          {availableTags.map((tag) => (
            <Dropdown.CheckboxItem
              key={tag}
              data-collection-option
              className={menuStyles.collectionOption}
              checked={tags.includes(tag)}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={() => onToggle(tag)}
            >
              <span className={styles.checkbox}>
                <Dropdown.ItemIndicator>
                  <Check size={14} aria-hidden="true" />
                </Dropdown.ItemIndicator>
              </span>
              <span>
                <span aria-hidden="true">{categoryEmoji[tag]}</span> {t(categoryLabel(tag))}
              </span>
            </Dropdown.CheckboxItem>
          ))}
        </Dropdown.Content>
      </Dropdown.Root>
      {!!tags.length && (
        <button type="button" aria-label={t("Remove filter: {0}", [t("Tags")])} onClick={onClear}>
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
