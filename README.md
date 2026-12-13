# CarMaintainerGuy

A simple car maintenance planner in plain HTML, CSS and JavaScript, with no dependencies.
Languages: English (default), Spanish, French, German, Finnish, Arabic, Persian. Each language has its own page (`/`, `/es/`, `/fi/`, …).

```bash
npm start      # build and serve http://localhost:5173
npm run build  # static site in _site/
npm test
npm run docs   # builds docs/maintenance-research.md
```

- Tasks and intervals: `js/data/tasks.js`
- Cars: `js/data/cars.js`
- Symptoms: `js/data/symptoms.js`
- Translations: `js/i18n/`
- Calculation logic: `js/engine.js`

## Publishing (GitHub Pages)

1. Push this folder to a GitHub repository, branch `main`.
2. In the repository: Settings → Pages → Source: **GitHub Actions**.
3. Every push then runs the tests, builds the site and deploys it (`.github/workflows/pages.yml`).

## SEO

The build writes one page per language with title, description, canonical, hreflang, Open Graph and JSON-LD,
plus `sitemap.xml`. Put extra root files (for example a Search Console verification file) in `public/`.

