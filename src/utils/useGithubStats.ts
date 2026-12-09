import { useEffect, useState } from "react";

export interface GithubStats {
  stars: number | null;
  downloads: number | null;
  latestTag: string | null;
}

const CACHE_KEY = "yuma_gh_stats_v1";
const CACHE_TTL_MS = 60 * 60 * 1000;

export function useGithubStats(): GithubStats {
  const [stats, setStats] = useState<GithubStats>(() => {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return { stars: null, downloads: null, latestTag: null };
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.ts < CACHE_TTL_MS) {
        return {
          stars: parsed.stars ?? null,
          downloads: parsed.downloads ?? null,
          latestTag: parsed.latestTag ?? null,
        };
      }
    } catch {}
    return { stars: null, downloads: null, latestTag: null };
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [repoRes, relRes] = await Promise.all([
          fetch("https://api.github.com/repos/MuwMx/YumaPlayer"),
          fetch("https://api.github.com/repos/MuwMx/YumaPlayer/releases?per_page=100"),
        ]);
        if (!repoRes.ok || !relRes.ok) return;
        const repo = await repoRes.json();
        const releases = await relRes.json();

        const stars = typeof repo.stargazers_count === "number" ? repo.stargazers_count : null;
        let downloads = 0;
        let latestTag: string | null = null;
        if (Array.isArray(releases)) {
          if (releases[0]?.tag_name) latestTag = releases[0].tag_name;
          for (const rel of releases) {
            if (Array.isArray(rel.assets)) {
              for (const asset of rel.assets) {
                if (typeof asset.download_count === "number") {
                  downloads += asset.download_count;
                }
              }
            }
          }
        }

        if (!cancelled) {
          const next = { stars, downloads: downloads > 0 ? downloads : null, latestTag };
          setStats(next);
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ...next, ts: Date.now() }));
        }
      } catch {}
    }
    load();
    return () => { cancelled = true; };
  }, []);

  return stats;
}
