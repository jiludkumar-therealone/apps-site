# Apps

A public gallery of free, open-source Windows apps and screensavers at [apps.jiludkumar.dev](https://apps.jiludkumar.dev). The site uses plain HTML, CSS and browser JavaScript modules. It needs no build step, package dependencies or API keys.

## Local preview

From the site directory, run `python -m http.server 8000 --bind 127.0.0.1` and open [localhost on port 8000](http://127.0.0.1:8000/). Alternatively, run `npx serve .` and open the address it prints. Use HTTP so the browser can load modules and local JSON.

Hover over a preview for muted playback, or activate it to open a larger player with controls. Escape closes the player. Reduced motion disables automatic playback and transitions.

## Data and caching

- `app.js` reads `data/catalog.json` for local presentation details. It shows the last complete result from localStorage or the bundled snapshot in `data/apps.json` while checking for updates.
- `releases.js` reuses a successful result for 30 minutes. On the next page load after expiry, it fetches [public owner repositories](https://api.github.com/users/jiludkumar-therealone/repos?per_page=100&type=owner) in pages of 100 and selects those with the `jdk-apps` topic. It excludes forks, archived repositories, private repositories and this site.
- For each match, the browser fetches all releases and picks the most recently published non-draft, including pre-releases. A stable release wins a timestamp tie. Alpha and Beta labels come from the tag or release title, followed by the pre-release flag. The version links to release notes.
- Download counts use the same release data, plus the releases of jilus-apps-releases, across all published versions. They exclude .mp4 and .txt files and are cached with the release data for 30 minutes. If counts are unavailable, they are hidden.
- Downloads point to the release assets on GitHub. File sizes come from the asset metadata. A repository without supported assets links to its source instead.
- If GitHub times out, rate-limits the browser or fails during a refresh, the previous complete set stays on screen. Without a cache, the bundled three-app snapshot stays visible. The site and its media must still be reachable. Downloading a binary requires GitHub access.

To test the fallback, clear the site's localStorage, block requests to `api.github.com` in browser developer tools and reload. The gallery should show three apps with eight download links.

## Add an app

1. Add the topic `jdk-apps` to a public repository owned by `jiludkumar-therealone`.
2. Publish a release and attach the desired `.scr`, `.exe` or `.zip` files. A repository can appear before it has a release.
3. Optionally, add a key matching the exact repository name in `data/catalog.json`. Supported fields include `name`, `tagline`, `description`, `category`, `order`, `image`, `alt` and `clip`. Lower order numbers appear first. Store optimized images and clips under `assets/media/` and use site-relative paths such as `assets/media/example.webp`. The optional `icon` field selects one of the built-in symbols (`snow`, `fire` or `orbit`).
4. To include the app in the first-visit fallback, copy its repository name and latest release metadata into `data/apps.json` following the existing entries. This snapshot is maintained separately from live discovery.

Without a catalog entry, a card uses the repository name, description and a generated monogram. No site update is needed for new releases.

## Deployment

Serve the following static assets from the root of the site. No server code is needed.

- `index.html`, `styles.css`, `favicon.svg`
- `app.js`, `releases.js`, `wave.js`
- `data/apps.json`, `data/catalog.json`
- Optimized previews in `assets/media/`

Publish only those files. Keep screenshots, source media and local working files out of the public directory. Use JavaScript and JSON MIME types for the modules and data, enable byte ranges for MP4 playback, and allow browser requests to `https://api.github.com` if a content security policy is configured.
