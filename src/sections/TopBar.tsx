/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import { Download } from "lucide-react";
import { DotButton } from "../components/ui/DotButton";
import { YumaLogoMark } from "../components/ui/YumaLogoMark";
import { t, type LocaleKey } from "../locales/i18n";

export const RELEASES_URL = "https://github.com/MuwMx/YumaPlayer/releases/latest";
export const REPO_URL = "https://github.com/MuwMx/YumaPlayer";

interface TopBarProps {
  onNavClick: () => void;
}

const NAV_ITEMS: ReadonlyArray<{
  href: string;
  labelKey: LocaleKey;
  desktopOnly?: boolean;
}> = [
  { href: "#demo", labelKey: "nav_demo", desktopOnly: true },
  { href: "#showcase", labelKey: "nav_screens" },
  { href: "#faq", labelKey: "nav_faq" },
  { href: "#open-source", labelKey: "nav_open_source" },
];

function smoothScrollToHash(href: string): void {
  if (href === "#top") {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const id = href.replace(/^#/, "");
  const target = document.getElementById(id);
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

export function TopBar({ onNavClick }: TopBarProps) {
  return (
    <header className="yds-chrome-blur sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-chrome)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavClick();
            smoothScrollToHash("#top");
          }}
          className="group active:scale-[0.96] flex shrink-0 items-center gap-2.5 text-[var(--text-primary)] transition-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
        >
          <span className="accent-transition text-[var(--accent)]">
            <YumaLogoMark className="h-6 w-6" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
            {t("brand_name")}
          </span>
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                onNavClick();
                smoothScrollToHash(item.href);
              }}
              className={`active:scale-[0.96] text-sm font-medium whitespace-nowrap text-[var(--text-secondary)] transition-all hover:text-[var(--text-primary)] ${
                item.desktopOnly ? "hidden lg:inline-block" : ""
              }`}
            >
              {t(item.labelKey)}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center">
          <DotButton
            variant="primary"
            size="sm"
            href={RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onNavClick}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("cta_download_apk")}</span>
          </DotButton>
        </div>
      </div>
    </header>
  );
}
