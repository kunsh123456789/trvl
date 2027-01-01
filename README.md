# Travel memory map

The app's name is set in `src/lib/config.ts`.

- `src/`: the app (Next.js, Tailwind, MapLibre with OpenFreeMap tiles)
- `docs/phase2/`: plan and database schema
- `phase1-artifact/`: the first test version, kept for reference

```bash
npm install
npm run dev
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build && npm run test:e2e` (needs a connection for map tiles).

Secrets go in `.env.local`, which is never committed.

## Address search

Town names come from the bundled list as you type. Street addresses are looked up with OpenStreetMap's [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), only when you press search, at most once a second. Switch `src/lib/address.ts` to a hosted service before a public launch.

## Artifact version

`artifact/` builds the same components into a Claude artifact: `npm run build:artifact` writes `artifact/dist`, and `npx playwright test -c artifact/test/playwright.config.ts --trace off` checks it. Artifacts can't reach map or address servers, so `artifact/src` swaps in bundled country shapes and the artifact's own storage. `phase1-artifact/` is the first version, kept for reference.
