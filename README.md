# IBEGA Kronos

Electronic time-and-attendance for workplaces in Mexico. Kronos records clock-in, clock-out, and break events so an employer can keep the electronic workday log required by article 132, fraction XXXIV of the Ley Federal del Trabajo (LFT).

The punch clock stores the real timestamp even when the device is offline. When the device reconnects, the server appends the event to an append-only book. Displayed hours are the actual hours worked; time that exceeds the ordinary workday is broken out as overtime.

This is an early cut, not a finished legal product. Labor-law review is still pending.

## What it does today

- Employee sign-in with an employee code and PIN
- Clock events: *entrada*, *salida*, *descanso_inicio*, *descanso_fin*
- Offline queue: the punch is saved on the device and synced later
- Append-only `time_events` (and agreements and audit log): PostgreSQL triggers reject `UPDATE` and `DELETE`
- Hash chain: each event is SHA-256 of a canonical payload that includes the previous hash
- Ordinary vs overtime hours, for diurnal, nocturnal, and mixed journeys
- Workplaces use the `America/Mexico_City` timezone by default
- Installable web app (PWA) via Vite

## What is not in this cut

No supervisor or HR panel, no dual-signature corrections, no complete year-by-year rule engine, no PDF/CSV export, no daily anchor, and no payroll. Treat this as a working core for punching time, not a closed MVP.

## Stack

npm workspaces monorepo:

| Part | Path | Stack |
| --- | --- | --- |
| Web app | `apps/web` | React 19, TypeScript, Vite 7, `vite-plugin-pwa` |
| API | `apps/api` | NestJS 11, JWT, bcryptjs, `pg` |
| Domain rules | `packages/domain` | TypeScript, Node test runner |
| Database | `db/schema.sql` | PostgreSQL 16 (Docker, embedded local Postgres, or Supabase/Neon) |

The web app proxies `/api` to `http://localhost:3000` in development.

## Built with

Built by Manolo Garcia (IBEGA) with AI-assisted development in Cursor and Grok. The application itself does not depend on an LLM API. Kronos does **not** call the Grok or xAI API.

The first commit on `main` is co-authored with Cursor. An open pull request ([#1](https://github.com/manoloigar/IBEGA-Kronos/pull/1), branch `cursor/polish-clock-ui-df40`) polishes the punch-clock UI for narrow phones; it is not merged into `main` yet.

## Screenshots

UI screenshots are not in the repository yet. When they are added under `docs/screenshots/`, uncomment the images below.

<!-- Login screen (employee code + PIN). Save as docs/screenshots/login.png -->
<!-- ![Login](docs/screenshots/login.png) -->

<!-- Punch-clock home showing current time, clock-in/out/break actions, and today's movements. Save as docs/screenshots/punch.png -->
<!-- ![Punch clock](docs/screenshots/punch.png) -->

<!-- Offline state, after punching with the network disconnected. Save as docs/screenshots/offline.png -->
<!-- ![Offline punch](docs/screenshots/offline.png) -->

<!-- Hours breakdown with overtime. Save as docs/screenshots/hours.png -->
<!-- ![Hours](docs/screenshots/hours.png) -->

## Setup

Prerequisites: Node.js (with npm) and, optionally, Docker.

```bash
npm install
cp .env.example .env
# For Supabase or Neon, copy .env.supabase.example instead and set DATABASE_URL.
npm run dev
```

- Web app: http://localhost:5173
- API: http://localhost:3000

`npm run dev` tries to start Postgres with Docker if `docker` is on your `PATH`. Without Docker it downloads an embedded PostgreSQL into `.data/pg` and listens on `localhost:5432`. If `DATABASE_URL` points at a non-localhost host (Supabase, Neon), no local Postgres is started.

Local demo person (development only): employee code `ANA-001`, PIN `1234`.

Environment variables (see `.env.example`; never commit `.env`):

- `DATABASE_URL`
- `JWT_SECRET`
- `PORT` (default `3000`)
- `WEB_ORIGIN` (default `http://localhost:5173`)

## Tests

```bash
npm test      # jornada rules and hash format
npm run verify  # with the API running: punch in/out and confirm the database rejects UPDATE
```

## Repository status

- GitHub: https://github.com/manoloigar/IBEGA-Kronos (**public**)
- Default branch: `main` (TypeScript). Description: "Registro electrónico de jornada laboral"
- `main` has a single initial commit (3 Dec 2026, 11:42 p.m. America/Mexico_City). Open [PR #1](https://github.com/manoloigar/IBEGA-Kronos/pull/1) has later UI polish (pushed 4 Dec 2026, 1:03 a.m. America/Mexico_City) and is not merged yet, so reviewers who open `main` will not see that UI.

## License

No license is declared yet. © IBEGA. Add a license if you want others to know how they may use the code.
