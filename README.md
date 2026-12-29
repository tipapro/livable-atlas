# Livable Atlas

[Open the map](https://tipapro.github.io/livable-atlas/) · [How it works](https://tipapro.github.io/livable-atlas/about.html) · [Russian guide](https://tipapro.github.io/livable-atlas/about-ru.html)

Livable Atlas scores roughly 264,000 land cells on a 0.25° grid from 0 to 100. Start with the California preset, then adjust the ranges and weights to see where your preferences fit.

- Hover over land for a score, or open a place by city name or map click. Check which months fit your temperature and humidity limits. Select any factor to map it.
- Filter the top 20 cities by country, population or the current map area. The default minimum is 100,000. Turn on **One city per country** to explore more regions.
- Compare up to three cells and highlight the factors that distinguish them. Saved presets and pinned places stay in your browser.
- On a phone, tap the active tab again to reveal the layer and month controls.

The site is static. A Web Worker scores precomputed data from `web/public/data/` locally.

## Try it locally

Use the Node version from [web/.nvmrc](web/.nvmrc). The repository already contains the data needed to run the map.

```sh
cd web
npm ci
npm run dev -- --host 127.0.0.1
```

Search for Lisbon. With the California preset, its cell scores 92 and nine months meet the comfort limits. Try changing the minimum night temperature under **Settings → Climate → Comfortable months**.

## How the score works

- 30 factors in six groups: climate, geography, hazards, environment, infrastructure, country and region.
- Each factor scores 0–1 with a trapezoid: full marks inside its range, falling to 0 over its tolerance.
- Factors are averaged by weight inside a group, then groups by group weight.
- A **key** factor also multiplies the total, by between 1 and 0.3: a desert, a muggy summer, no city for hours, a weak economy or violent crime pull the whole score down.
- The map's **Contrast** mode (on by default) stretches the palette where many places share similar scores. Turn it off for absolute 0–100 colours.

See the [model and data contract](docs/SPEC.md) and [calibration decisions](docs/DECISIONS.md).

## Data

The 17 datasets are listed in [`docs/DATA-SOURCES.md`](docs/DATA-SOURCES.md) with the period each one covers, the date it was retrieved, its licence and how to refresh it. The site shows the same list under **About the data**.

## Licence

The code is MIT-licensed (`LICENSE`). The data in `web/public/data/` is derived from the sources above and keeps their licences; because of GEM's CC BY-NC-SA, the packed data and the site as a whole are non-commercial.

## Layout

- `pipeline/` — Python (uv). Downloads the sources, regrids them to the 0.25° grid and packs binary layers and `manifest.json` into `web/public/data/`.
- `web/` — Vite + React + TypeScript + MapLibre. Reads only `web/public/data/`; scoring runs in a Web Worker.
- `docs/` — spec, decisions, data sources, and deployment guide.
- `AGENTS.md` — the guide for the coding agents that wrote and maintain this project.

## Checks and data refresh

```sh
# From web/ after npm ci
npm test           # unit tests, incl. golden criteria on the real data
npm run e2e        # Playwright, chromium + firefox (needs network for the base map)
npm run typecheck && npm run build

# Pipeline tests run offline. A full rebuild needs about 3 GB of source downloads.
cd ../pipeline
uv run pytest
uv run atlas build    # append source names for a partial rebuild
uv run atlas report               # layer values at reference places
```

## Deploy

GitHub Pages via GitHub Actions (`.github/workflows/pages.yml`): every push to `main` runs typecheck, tests and build, then publishes `web/dist`. First-time setup is in [`docs/DEPLOY.md`](docs/DEPLOY.md).

Browsers: Chrome/Edge ≥ 111, Firefox ≥ 114, Safari/iOS ≥ 16.4. Base map: [OpenFreeMap](https://openfreemap.org/) (© OpenMapTiles, data © OpenStreetMap contributors); the score layer is drawn on top of its style, and the local score layer remains usable if the remote style fails to load.
