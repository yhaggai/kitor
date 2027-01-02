import { type ComponentType, type ReactNode, type Ref, useLayoutEffect, useRef } from "react";
import { useTranslation } from "../i18n";
import { type AnimatedIconHandle, HomeIcon, LibraryIcon, SettingsIcon } from "../icons";
import type { Collection } from "../types";
import styles from "./AppShell.module.css";
import { BrandLogo } from "./BrandLogo";
import { WhistleLogo } from "./WhistleLogo";

type NavIcon = ComponentType<{
  ref?: Ref<AnimatedIconHandle>;
  size?: number;
}>;

function NavButton({
  label,
  icon: Icon,
  current,
  onClick,
}: {
  label: string;
  icon: NavIcon;
  current?: boolean;
  onClick: () => void;
}) {
  const iconRef = useRef<AnimatedIconHandle>(null);
  return (
    <button
      type="button"
      aria-current={current ? "page" : undefined}
      onClick={onClick}
      onMouseEnter={() => iconRef.current?.startAnimation()}
      onMouseLeave={() => iconRef.current?.stopAnimation()}
    >
      <Icon ref={iconRef} size={20} />
      <span>{label}</span>
    </button>
  );
}

export function AppShell({
  active,
  onNavigate,
  children,
  footer,
  account,
  whistleSrc,
}: {
  active: Collection | "settings";
  onNavigate: (view: Collection | "settings") => void;
  children: ReactNode;
  footer?: ReactNode;
  account?: ReactNode;
  whistleSrc?: string;
}) {
  const { t } = useTranslation();
  const hasAccount = Boolean(account);
  const sidebarRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const sidebar = sidebarRef.current;
    const main = mainRef.current;
    const accountBar = hasAccount ? accountRef.current : null;
    if (!main || !sidebar) return;

    const updateLayout = () => {
      // The sidebar flows above main on narrow screens and can wrap.
      main.style.setProperty("--kt-main-offset", `${main.offsetTop}px`);
      main.style.setProperty(
        "--kt-account-height",
        `${accountBar?.getBoundingClientRect().height ?? 0}px`
      );
    };
    updateLayout();
    const observer = new ResizeObserver(updateLayout);
    observer.observe(sidebar, { box: "border-box" });
    if (accountBar) observer.observe(accountBar, { box: "border-box" });
    return () => {
      observer.disconnect();
      main.style.removeProperty("--kt-main-offset");
      main.style.removeProperty("--kt-account-height");
    };
  }, [hasAccount]);

  return (
    <div className={`kitor-theme ${styles.shell}`}>
      <a className={styles.skipLink} href="#kitor-main">
        {t("Skip to content")}{" "}
      </a>
      <aside ref={sidebarRef} className={styles.sidebar}>
        <div className={styles.brand}>
          {whistleSrc ? <WhistleLogo src={whistleSrc} /> : <BrandLogo />}
        </div>
        <nav aria-label={t("Main navigation")} data-active={active}>
          <NavButton
            label={t("Home")}
            icon={HomeIcon}
            current={active === "discovery"}
            onClick={() => onNavigate("discovery")}
          />
          <NavButton
            label={t("My Games")}
            icon={LibraryIcon}
            current={active === "library"}
            onClick={() => onNavigate("library")}
          />
        </nav>
        <div className={styles.sidebarBottom}>
          <NavButton
            label={t("Settings")}
            icon={SettingsIcon}
            current={active === "settings"}
            onClick={() => onNavigate("settings")}
          />
          {footer}
        </div>
      </aside>
      <main ref={mainRef} id="kitor-main" className={styles.main} tabIndex={-1}>
        {hasAccount && (
          <div ref={accountRef} className={styles.accountBar}>
            {account}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
