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
