import { json, loadApps, owner } from './releases.js?v=5';
import './wave.js';

const gallery = document.querySelector('#gallery');
const status = document.querySelector('#status');
status.textContent = 'Loading apps…';
status.hidden = false;
const dialog = document.querySelector('dialog');
const player = dialog.querySelector('video');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const formats = { scr: 'Screensaver (.scr)', exe: 'App (.exe)', zip: 'ZIP' };
const icons = ['download', 'snow', 'fire', 'rain', 'dust', 'wind', 'orbit'];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + id);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function link(url, style, label) {
  const node = element('a', style, label);
  node.href = url;
  return node;
}

for (const button of document.querySelectorAll('.views button')) {
  button.addEventListener('click', () => {
    gallery.classList.toggle('list', button.dataset.view === 'list');
    for (const other of button.parentElement.children) {
      other.setAttribute('aria-pressed', other === button);
    }
  });
}

dialog.addEventListener('close', () => {
  player.pause();
  player.removeAttribute('src');
  player.load();
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

function stopPreview(video) {
  video.pause();
  video.classList.remove('playing');
}
reduced.addEventListener('change', () => gallery.querySelectorAll('video').forEach(stopPreview));

function preview(app) {
  const frame = element(app.clip ? 'button' : 'div', 'preview');
  const placeholder = element('span', 'placeholder', app.name.slice(0, 2).toUpperCase());
  placeholder.setAttribute('aria-hidden', 'true');
  frame.append(placeholder);
  if (app.image) {
    const img = element('img');
    img.alt = app.alt || app.name + ' preview';
    img.src = app.image;
    img.addEventListener('error', () => img.remove());
    frame.append(img);
  }
  if (!app.clip) return frame;
  frame.setAttribute('aria-label', 'Play ' + app.name + ' preview');
  const video = element('video');
  video.muted = video.loop = video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  const play = element('span', 'play');
  play.append(icon('play'));
  frame.append(video, play);
  frame.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || reduced.matches || dialog.open) return;
    if (!video.src) video.src = app.clip;
    video.play().then(() => {
      if (!video.paused) video.classList.add('playing');
    }).catch(() => stopPreview(video));
  });
  frame.addEventListener('pointerleave', () => stopPreview(video));
  frame.addEventListener('click', () => {
    stopPreview(video);
    dialog.querySelector('h2').textContent = app.name + ' preview';
    player.poster = app.image || '';
    player.preload = 'auto';
    player.src = app.clip;
    player.load();
    dialog.showModal();
    player.play().catch(() => {}); // Native controls remain available.
  });
  return frame;
}

function channel(release) {
  const text = release.tag_name + ' ' + release.name;
  if (/alpha/i.test(text)) return 'Alpha';
  if (/beta/i.test(text)) return 'Beta';
  return release.prerelease ? 'Pre-release' : 'Release';
}

function fileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return Math.round(bytes / 1024) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function downloads(app, repo) {
  const actions = element('div', 'downloads');
  for (const [ext, label] of Object.entries(formats)) {
    for (const asset of app.release?.assets ?? []) {
      if (!asset.name.toLowerCase().endsWith('.' + ext) ||
          !asset.browser_download_url.startsWith(repo + '/releases/download/')) continue;
      const button = link(asset.browser_download_url, 'asset', label);
      button.title = asset.name;
      button.setAttribute('aria-label', 'Download ' + app.name + ' ' + label + ', ' +
        fileSize(asset.size) + ' (' + asset.name + ')');
      button.prepend(icon('download'));
      button.append(element('span', 'size', fileSize(asset.size)));
      actions.append(button);
    }
  }
  const source = link(repo, 'source', 'View on GitHub');
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.title = 'View ' + app.name + ' on GitHub (opens in a new tab)';
  source.setAttribute('aria-label', source.title);
  source.prepend(icon('github'));
  actions.append(source);
  return actions;
}

function card(app) {
  const article = element('article', 'card');
  const repo = 'https://github.com/' + owner + '/' + app.repo;
  const body = element('div', 'body');
  const line = element('div', 'title');
  const heading = element('h3', '', app.name);
  if (icons.includes(app.icon)) {
    const symbol = icon(app.icon);
    symbol.classList.add(app.icon);
    line.append(symbol);
  }
  line.append(heading);
  body.append(line);
  const meta = element('div', 'meta');
  if (app.release) {
    const tag = app.release.tag_name;
    const version = link(repo + '/releases/tag/' + encodeURIComponent(tag), 'version', tag);
    version.title = 'Release notes for ' + app.name + ' ' + tag;
    const badge = channel(app.release);
    meta.append(version, element('span', 'badge ' + badge.toLowerCase(), badge));
  } else {
    meta.append(element('span', '', 'No releases yet'));
  }
  const downloadCount = element('span', 'download-count');
  downloadCount.title = 'App downloads across all releases';
  downloadCount.hidden = true;
  downloadCount.append(icon('download'), element('span'));
  meta.append(downloadCount);
  body.append(meta);
  if (app.tagline) body.append(element('strong', 'tagline', app.tagline));
  body.append(element('p', '', app.description || app.category || 'Open-source Windows app.'));
  article.append(preview(app), body, downloads(app, repo));
  return article;
}

let downloadStats = null;
const numberFormat = new Intl.NumberFormat('en');

function syncDownloadStats() {
  const set = (node, value) => {
    const available = Number.isSafeInteger(value) && value >= 0;
    node.hidden = !available;
    node.querySelector('span').textContent = available
      ? numberFormat.format(value) + (value === 1 ? ' download' : ' downloads') : '';
  };
  set(document.querySelector('#download-total'), downloadStats?.total);
  for (const article of gallery.children) {
    const counts = downloadStats?.counts;
    set(article.querySelector('.download-count'),
      counts && Object.hasOwn(counts, article.dataset.repo) ? counts[article.dataset.repo] : null);
  }
}

const catalog = await json('data/catalog.json').catch(() => ({}));

const installerRepo = 'https://github.com/' + owner + '/jilus-apps-releases';
function updateInstallerButton(rows) {
  const app = rows.find(row => row.name === 'jilus-apps-releases' || row.name === 'jdk-apps-installer');
  const asset = app?.release?.assets?.find(a => a.name === 'JilusApps.exe');
  if (asset && asset.browser_download_url.startsWith(installerRepo + '/releases/download/'))
    document.querySelector('#installer-download').href = asset.browser_download_url;
}

function render(rows) {
  updateInstallerButton(rows);
  const apps = rows.filter(row => row.name !== 'jdk-apps-installer' && row.name !== 'jilus-apps-releases').map(({ name, description, release }) => ({
    repo: name, name, description, release, ...catalog[name]
  })).sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) ||
    a.name.localeCompare(b.name));
  // Reuse unchanged cards so a background refresh keeps keyboard focus and playback.
  const existing = new Map(Array.from(gallery.children, node => [node.dataset.repo, node]));
  apps.forEach((app, index) => {
    const key = JSON.stringify(app);
    let node = existing.get(app.repo);
    if (node?.appKey !== key) {
      const updated = card(app);
      updated.dataset.repo = app.repo;
      updated.appKey = key;
      node?.replaceWith(updated);
      node = updated;
    }
    if (gallery.children[index] !== node) gallery.insertBefore(node, gallery.children[index] || null);
    existing.delete(app.repo);
  });
  existing.forEach(node => node.remove());
  document.querySelector('#count').textContent = apps.length;
  syncDownloadStats();
  status.hidden = true;
}

loadApps(render, catalog, stats => {
  downloadStats = stats;
  syncDownloadStats();
}).catch(() => {
  status.hidden = false;
  status.textContent = 'Downloads unavailable. ';
  status.append(link('https://github.com/' + owner, '', 'Browse on GitHub'));
});
