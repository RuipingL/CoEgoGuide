# CoEgoGuide project page

Static site for https://ruipingl.github.io/CoEgoGuide/ (no build step).

## Preview locally

```bash
python3 ../project_page_tools/serve_nocache.py 8000   # then open http://localhost:8000
```

`serve_nocache.py` tells the browser not to cache, so edits show up on a normal reload. `python3 -m http.server 8000` also works, but then use Ctrl+Shift+R after changes.

Opening `index.html` directly from disk will not load the 3-D scene: browsers block `fetch()` from `file://`.

## Deploy on GitHub Pages

1. Create a public repository named `CoEgoGuide` under the `ruipingl` account.
2. Push the contents of this folder to the `main` branch. `.nojekyll` must be at the root.
3. Go to Settings → Pages → Source "Deploy from a branch", then pick `main` and `/ (root)`.

```bash
git init -b main && git add . && git commit -m "CoEgoGuide project page"
git remote add origin https://github.com/ruipingl/CoEgoGuide.git
git push -u origin main          # password prompt: paste a GitHub personal access token
```

Later updates: `git add -A && git commit -m "…" && git push`. Pages redeploys in about a minute.

The site is about 148 MB. The largest file is `static/video/coegoguide_overview.mp4` (39.7 MB), under GitHub's 50 MB warning and 100 MB hard limit.

## Where things live

| What | File |
|---|---|
| Text, links, BibTeX | `index.html` |
| Styles (colour tokens at the top) | `static/css/site.css` |
| 3-D renderer shared by the hero and the scenario cards (three.js 0.160 from jsDelivr) | `static/js/viewer.js` |
| Hero: chase camera, offset readout card | `static/js/hero.js` + `static/data/hero.{json,bin}` |
| Charts, QA explorer, sensor hotspots, chapters | `static/js/page.js` (all numbers are from the paper's tables) |
| Dataset scenarios: Human/Dog video next to the same walk in 3-D | `static/js/scenes.js` + `static/video/scene_*.mp4` + `static/data/scene_*.{json,bin}` |
| How the hero and scenario assets are made (anonymized recordings → video, coloured LiDAR map, poses) | `../project_page_tools/make_scene_assets.py` (uses `export_hero.py`; `--data-only` re-exports the 3-D data without re-encoding the videos) |
| Institution logos (from Wikimedia Commons, shown in white) | `static/img/logos/` |

After changing CSS, JS or videos, bump the `?v=` number on their URLs (`index.html`, `hero.js`, `scenes.js`, and the `viewer.js` imports) so returning visitors get the new files.

## To do when public

- Replace the dashed "Data / Code" labels in the hero (`<span class="btn soon">`) with `<a class="btn" href="…">` links.
- The "Paper" button points to arXiv 2603.20121 (Co-Ego). Change it if CoEgoGuide gets its own arXiv ID.
- Update the BibTeX entry once there is an arXiv ID or proceedings entry.
