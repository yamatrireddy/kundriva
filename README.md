# Kundriva

An offline desktop application for Vedic astrology, Lal Kitab, Panchang, Kundali matching, Dasha and Varshphal. All calculations run on your computer and all birth details stay there. There is no account, server or online API.

- [Install and use](docs/USER-GUIDE.md)
- [Back up and restore](docs/BACKUP-AND-RESTORE.md)
- [Architecture, security and calculation methods](docs/ARCHITECTURE.md)

## Develop

Requires Node.js 22 or newer.

```sh
npm install
npx install-electron   # fetches the Electron runtime once
npm run dev            # run with live reload
```

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check types |
| `npm test` | Engine, database, backup and IPC tests |
| `npm run build` | Build into `out/` |
| `npm run test:e2e` | Drive the built application (run `build` first) |
| `npx electron scripts/build-icon.mjs` | Redraw the application icon |
| `npm run dist:win` | Windows installer in `release/` |
| `npm run dist:linux` | Linux AppImage and deb in `release/`, on a Linux computer |
| `npx playwright test ask` | Try the optional AI model, with `KUNDRIVA_AI_MODEL` set to its file |
| `node scripts/smoke-packaged.mjs <executable>` | Check a packaged build |

Windows cannot create the symbolic links an AppImage needs. To build the Linux packages there, use Docker after `npm run build`. This also installs the deb in the container and tests it:

```sh
docker run --rm -v "<project>:/src:ro" -v "<project>/release:/dist" node:24-bookworm-slim sh /src/scripts/linux-build.sh
```

Set `KUNDRIVA_DATA_DIR` to keep development data apart from your real data.

## Layout

```
packages/engine/src   Calculation engines. Pure TypeScript, no Node.js, Electron or DOM
resources             Bundled offline place list (GeoNames, CC BY 4.0)
src/renderer/public/speech  Offline speech engine and Indian English model (Apache-2.0, see NOTICE.txt)
src/shared            IPC channel list and Zod schemas
src/main              Electron main process: database, services, worker, security
src/preload           The bridge between the interface and the main process
src/renderer          React interface
tests                 unit, db and e2e
```
