export const owner = 'jiludkumar-therealone';
const cacheKey = 'apps:releases:v1';
const lifetime = 30 * 60 * 1000;

export async function json(url) {
  const options = { signal: AbortSignal.timeout(10000) };
  if (url.startsWith('data/')) {
    url += '?v=2';
    options.cache = 'no-store';
  }
  const response = await fetch(url, options);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

function cached(catalog) {
  try {
    const value = JSON.parse(localStorage.getItem(cacheKey));
    if (value?.apps?.length && Array.isArray(value.apps) &&
        Object.keys(catalog).every(repo => value.apps.some(app => app?.name === repo)) &&
        value.apps.every(app => typeof app?.name === 'string' &&
          (!app.release || Array.isArray(app.release.assets)))) return value;
  } catch {
    // Storage may be disabled, full or contain an old, unreadable value.
  }
}

async function api(path) {
  const rows = await json('https://api.github.com/' + path);
  if (!Array.isArray(rows)) throw new Error('Invalid response');
  return rows;
}

async function allReleases(name) {
  const releases = [];
  for (let page = 1; ; page++) {
    const rows = await api('repos/' + owner + '/' + name + '/releases?per_page=100' +
      (page > 1 ? '&page=' + page : ''));
    releases.push(...rows);
    if (rows.length < 100) return releases;
  }
}

function validCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function countDownloads(releases) {
  let total = 0;
  for (const release of releases) {
    if (release.draft) continue;
    if (!Array.isArray(release.assets)) return null;
    for (const asset of release.assets) {
      if (/\.(mp4|txt)$/i.test(asset.name)) continue;
      if (!validCount(asset.download_count)) return null;
      total += asset.download_count;
    }
  }
  return total;
}

async function latest({ name, description }) {
  const releases = await allReleases(name);
  const release = releases.filter(row => !row.draft)
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) ||
      Number(a.prerelease) - Number(b.prerelease))[0];

  const downloads = countDownloads(releases);
  if (!release) return { name, description, release: null, downloads };
  const { name: title, tag_name, published_at, prerelease, assets } = release;
  return {
    name, description, downloads,
    release: {
      name: title, tag_name, published_at, prerelease,
      assets: assets.map(({ name, size, browser_download_url }) =>
        ({ name, size, browser_download_url }))
    }
  };
}

async function discover() {
  const repos = [];
  for (let page = 1; ; page++) {
    const rows = await api('users/' + owner + '/repos?per_page=100&type=owner' +
      (page > 1 ? '&page=' + page : ''));
    repos.push(...rows.filter(repo => repo.topics?.includes('jdk-apps') &&
      !repo.fork && !repo.archived && !repo.private && repo.name !== 'apps-site' && repo.name !== 'jdk-apps-installer' && repo.name !== 'jilus-apps-releases'));
    if (rows.length < 100) break;
  }
  if (!repos.length) throw new Error('Empty collection');
  return Promise.all(repos.map(latest));
}

function downloadStats(apps, installer) {
  const counts = Object.fromEntries(apps.map(app => [
    app.name, validCount(app.downloads) ? app.downloads : null
  ]));
  const values = [...Object.values(counts), installer];
  return {
    counts,
    total: values.every(validCount) ? values.reduce((sum, value) => sum + value, 0) : null
  };
}

export async function loadApps(render, catalog, onDownloads = () => {}) {
  const cache = cached(catalog);
  const initial = cache?.apps ?? await json('data/apps.json').catch(() => null);
  if (initial) render(initial);
  const age = Date.now() - cache?.time;
  if (age >= 0 && age < lifetime && cache?.downloads) {
    onDownloads(cache.downloads);
    return;
  }

  let apps, downloads;
  try {
    const installer = allReleases('jilus-apps-releases').then(countDownloads).catch(() => null);
    apps = await discover();
    downloads = downloadStats(apps, await installer);
  } catch {
    onDownloads(null);
    // Keep the last complete set if discovery or any release request failed.
    if (!initial) throw new Error('No app data available');
    return;
  }
  onDownloads(downloads);
  try {
    localStorage.setItem(cacheKey, JSON.stringify({ apps, time: Date.now(), downloads }));
  } catch {
    // Live data is still available for this page.
  }
  render(apps);
}
