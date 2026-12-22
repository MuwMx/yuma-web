/*
- YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import { Download, Github, Send, Smartphone, Star, Tag } from "lucide-react";
import { DotButton } from "../components/ui/DotButton";
import { DotSurface } from "../components/ui/DotSurface";
import { MagneticButton } from "../components/ui/MagneticButton";
import { ScrollReveal } from "../components/ui/ScrollReveal";
import { YumaLogoMark } from "../components/ui/YumaLogoMark";
import { t } from "../locales/i18n";
import { useGithubStats } from "../utils/useGithubStats";
import { RELEASES_URL, REPO_URL } from "./TopBar";

const LICENSE_URL = "https://github.com/MuwMx/YumaPlayer/blob/main/LICENSE";
const TELEGRAM_URL = "https://t.me/yumaplayer";
const OBTAINIUM_URL =
  "https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/MuwMx/YumaPlayer";
const WEBLATE_URL = "https://hosted.weblate.org/engage/yumaplayer/";
const YUMA_CHIBI_WAVE_SRC = "assets/mascot/chibi-wave.png";

interface ReleaseFooterSectionProps {
  onActionClick: () => void;
}

export function ReleaseFooterSection({
  onActionClick,
}: ReleaseFooterSectionProps) {
  const { stars, downloads, latestTag } = useGithubStats();

  return (
    <div id="open-source" className="relative z-10">
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <ScrollReveal>
            <DotSurface elevated className="p-7 sm:p-12">
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                <div className="space-y-4 text-center lg:col-span-6 lg:text-left">
                  <p className="accent-transition font-mono text-xs font-medium tracking-[0.2em] text-[var(--accent)] uppercase">
                    {t("release_kicker")}
                  </p>
                  <h2
                    className="font-display text-3xl leading-[1.08] font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl"
                    style={{ textWrap: "balance" }}
                  >
                    {t("release_title")}
                  </h2>
                  <p className="mx-auto max-w-xl font-sans text-base leading-relaxed text-[var(--text-secondary)] lg:mx-0">
                    {t("release_subtitle")}
                  </p>

                  {/* Live GitHub stats pills */}
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1 font-mono text-xs lg:justify-start">
                    {latestTag && (
                      <a
                        href={RELEASES_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onActionClick}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                      >
                        <Tag className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>{latestTag}</span>
                      </a>
                    )}
                    {stars !== null && (
                      <a
                        href={`${REPO_URL}/stargazers`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onActionClick}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                      >
                        <Star className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>{stars.toLocaleString()} Stars</span>
                      </a>
                    )}
                    {downloads !== null && (
                      <a
                        href={RELEASES_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onActionClick}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                      >
                        <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>{downloads.toLocaleString()} Downloads</span>
                      </a>
                    )}
                  </div>

                  <p className="font-mono text-xs tracking-wide text-[var(--text-muted)]">
                    <a
                      href={REPO_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-colors hover:text-[var(--text-primary)]"
                    >
                      {t("release_meta_repo")}
                    </a>{" "}
                    ·{" "}
                    <a
                      href={WEBLATE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-colors hover:text-[var(--text-primary)]"
                    >
                      {t("release_meta_i18n")}
                    </a>
                  </p>
                </div>

                {/* Right side on desktop: CTAs + community links + waving chibi */}
                <div className="flex flex-col-reverse items-center gap-8 sm:flex-row sm:justify-center lg:col-span-6 lg:justify-end">
                  <div className="flex flex-col items-center gap-3 sm:items-end">
                    <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-end">
                      <MagneticButton
                        href={RELEASES_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onActionClick}
                      >
                        <Download
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t("cta_download_apk")}</span>
                      </MagneticButton>

                      <DotButton
                        variant="secondary"
                        size="lg"
                        href={REPO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onActionClick}
                        className="whitespace-nowrap"
                      >
                        <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t("cta_source_code")}</span>
                      </DotButton>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
                      <DotButton
                        variant="secondary"
                        size="sm"
                        href={TELEGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onActionClick}
                        className="whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t("cta_community")}</span>
                      </DotButton>

                      <DotButton
                        variant="secondary"
                        size="sm"
                        href={OBTAINIUM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onActionClick}
                        className="whitespace-nowrap"
                      >
                        <Smartphone
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Obtainium</span>
                      </DotButton>
                    </div>
                  </div>

                  <img
                    src={YUMA_CHIBI_WAVE_SRC}
                    alt={t("yuma_chibi_wave_alt")}
                    className="h-32 w-auto shrink-0 select-none object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)] sm:h-36 lg:h-40"
                  />
                </div>
              </div>
            </DotSurface>
          </ScrollReveal>
        </div>
      </section>

      <footer className="yds-footer-safe-pad border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] pt-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 sm:flex-row sm:px-8">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="accent-transition text-[var(--accent)]">
              <YumaLogoMark className="h-4 w-4" />
            </span>
            <span className="font-mono">{t("footer_copyright")}</span>
          </div>

          <div className="flex items-center gap-5 font-mono text-xs text-[var(--text-secondary)]">
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onActionClick}
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              {t("footer_links_releases")}
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onActionClick}
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              {t("footer_links_source")}
            </a>
            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onActionClick}
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Telegram
            </a>
            <a
              href={LICENSE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onActionClick}
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              {t("footer_links_license")}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}