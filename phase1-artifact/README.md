# Memento, phase 1 (Claude artifact)

- `site/` is exactly what the artifact serves. The app's name is in `site/js/config.js`.
- `npm install && npm test` drives the page at phone width (needs Playwright); screenshots go to `test/out/`.
- `npm run data` rebuilds the bundled map and place list; `node tools/draw-demo.js` redraws the demo pictures.
- The artifact declares `db` (owner-only read and write), `assets` and `ui`. Records are in the `mementos` collection; photos are asset ids.

Map: Natural Earth via world-atlas. Places: GeoNames (CC BY 4.0). Country data: world-countries (ODbL).
