import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, X } from "lucide-react";
import { useTranslation } from "../i18n";
import menuStyles from "./CollectionMenu.module.css";
import styles from "./FilterDropdown.module.css";

export function FilterDropdown<T extends string>({
  label,
  options,
  selected,
  optionLabel,
  icon,
  summary,
  countLabel,
  onToggle,
  onClear,
}: {
  label: string;
  options: readonly T[];
  selected: readonly T[];
  optionLabel: (value: T) => string;
  icon?: (value: T) => string;
  summary?: string;
  countLabel: string;
  onToggle: (value: T) => void;
  onClear: () => void;
}) {
  const { t, language } = useTranslation();
  if (!options.length) return null;
  const direction = language === "he" ? "rtl" : "ltr";
  const names = selected.map(optionLabel).join(", ");

  return (
    <div className={styles.filterControl}>
      <Dropdown.Root dir={direction} modal={false}>
        <Dropdown.Trigger>
          <span>
            {label} <ChevronDown size={15} aria-hidden="true" />
          </span>
          {!!selected.length && (
            <>
              {summary && <span>{summary}</span>}
              <span>
                {icon && (
                  <span aria-hidden="true">
                    {selected
                      .slice(0, 3)
                      .map((tag) => icon(tag))
                      .join("")}
                  </span>
                )}{" "}
                {selected.length === 1 ? names : countLabel}
                <span className={styles.preview}>{names}</span>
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
          {options.map((tag) => (
            <Dropdown.CheckboxItem
              key={tag}
              data-collection-option
              className={menuStyles.collectionOption}
              checked={selected.includes(tag)}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={() => onToggle(tag)}
            >
              <span className={styles.checkbox}>
                <Dropdown.ItemIndicator>
                  <Check size={14} aria-hidden="true" />
                </Dropdown.ItemIndicator>
              </span>
              <span>
                {icon && <span aria-hidden="true">{icon(tag)}</span>} {optionLabel(tag)}
              </span>
            </Dropdown.CheckboxItem>
          ))}
        </Dropdown.Content>
      </Dropdown.Root>
      {!!selected.length && (
        <button type="button" aria-label={t("Remove filter: {0}", [label])} onClick={onClear}>
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function SingleFilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}) {
  const { language } = useTranslation();
  const selected = options.find(([key]) => key === value)?.[1];
  return (
    <Dropdown.Root dir={language === "he" ? "rtl" : "ltr"} modal={false}>
      <Dropdown.Trigger aria-label={`${label} — ${selected}`}>
        <span>
          {selected} <ChevronDown size={15} aria-hidden="true" />
        </span>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          data-collection-menu
          className={`${menuStyles.collectionMenu} ${styles.menu}`}
          align="start"
          sideOffset={6}
          collisionPadding={10}
        >
          <Dropdown.RadioGroup value={value} onValueChange={onChange} aria-label={label}>
            {options.map(([key, text]) => (
              <Dropdown.RadioItem
                key={key}
                value={key}
                data-collection-option
                className={menuStyles.collectionOption}
              >
                <Dropdown.ItemIndicator>
                  <Check size={15} aria-hidden="true" />
                </Dropdown.ItemIndicator>
                <span>{text}</span>
              </Dropdown.RadioItem>
            ))}
          </Dropdown.RadioGroup>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
