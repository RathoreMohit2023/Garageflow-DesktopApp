# GarageFlow (Desktop)

Electron + React desktop app for GarageFlow. Uses the same Firebase project and
data model as the mobile app, so a tenant created in the admin panel signs in on
both mobile and desktop.

## Setup
```bash
npm install
cp .env.example .env   # fill in the VITE_FIREBASE_* values (same as mobile / admin panel)
```

## Run
```bash
npm start              # Vite + Electron with hot reload
```

## Build installers
| Target | Command | Output (`release/`) | Build on |
| --- | --- | --- | --- |
| Linux | `npm run dist:linux` | `GarageFlow-<ver>.AppImage`, `.deb` | Linux |
| Windows | `npm run dist:win` | `GarageFlow-Setup-<ver>.exe` | Windows (or Linux + Wine) |
| macOS | `npm run dist:mac` | `GarageFlow-<ver>.dmg` | macOS only |

`.github/workflows/build.yml` builds all three on CI runners (add the
`VITE_FIREBASE_*` values as repository secrets).

The Firebase config is baked into the build at build time, so create `.env`
before running a `dist:*` command.
