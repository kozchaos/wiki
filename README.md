# The KOZ Chaos Wiki

Alliance wiki for [KOZ] Chaos, Top Lords Kingdom 127.

Live site: https://kozchaos.github.io/wiki/

## How it's built

- `pages/*.md`: one Markdown file per page, with a small front matter block (id, title, section, order, updated).
- `assets/`: images used by the pages and the template.
- `template.html`: the page shell (layout, styles, navigation, search).
- `build.py`: turns the pages into a single `index.html`.

Build locally:

```
pip install -r requirements.txt
python3 build.py . template.html _site/index.html --files
cp -r assets _site/assets
```

Then open `_site/index.html` in a browser.

GitHub Actions (`.github/workflows/deploy.yml`) builds the site on every pull request to check it still builds, and publishes it to GitHub Pages when `main` changes.

The `index.html` at the repo root is the hand-built copy from before automatic builds. It stays until Pages publishes from GitHub Actions, then gets removed.
