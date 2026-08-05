const RELEASES_API = 'https://api.github.com/repos/duykhoa1125/casone-releases/releases/latest';

let cachedUrlPromise = null;

/* GitHub's stable "latest/download/<name>" redirect only works for a fixed
   asset filename, but each casone-releases build ships as casone-<N>.apk
   (name changes every release) — so the actual download URL has to be
   resolved from the API's asset list at click time rather than hardcoded. */
async function fetchLatestApkUrl() {
  const res = await fetch(RELEASES_API, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`GitHub API responded with ${res.status}`);

  const release = await res.json();
  const asset = release.assets?.find((a) => a.name.endsWith('.apk')) ?? release.assets?.[0];
  if (!asset) throw new Error('Latest release has no downloadable assets');

  return asset.browser_download_url;
}

export function getLatestApkUrl() {
  if (!cachedUrlPromise) {
    cachedUrlPromise = fetchLatestApkUrl().catch((err) => {
      cachedUrlPromise = null;
      throw err;
    });
  }
  return cachedUrlPromise;
}
