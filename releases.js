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

async function latest({ name, description }) {
  const releases = await api('repos/' + owner + '/' + name + '/releases?per_page=20');
  const release = releases.filter(row => !row.draft)
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) ||
      Number(a.prerelease) - Number(b.prerelease))[0];

  if (!release) return { name, description, release: null };
  const { name: title, tag_name, published_at, prerelease, assets } = release;
  return {
    name, description,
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

export async function loadApps(render, catalog) {
  const cache = cached(catalog);
  const initial = cache?.apps ?? await json('data/apps.json').catch(() => null);
  if (initial) render(initial);
  const age = Date.now() - cache?.time;
  if (age >= 0 && age < lifetime) return;

  let apps;
  try {
    apps = await discover();
  } catch {
    // Keep the last complete set if discovery or any release request failed.
    if (!initial) throw new Error('No app data available');
    return;
  }
  try {
    localStorage.setItem(cacheKey, JSON.stringify({ apps, time: Date.now() }));
  } catch {
    // Live data is still usable without storage.
  }
  render(apps);
}
