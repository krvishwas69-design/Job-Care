# Job Care — frontend + backend source

This ZIP contains the current Job Care application source, organized into `frontend/` and `backend/`.

- `frontend/` contains the pages, UI, styling, public assets, tests, and project dependency/build configuration.
- `backend/` contains server endpoints and utilities, Cloud integration source, and database schema/migrations.

## Combine and run

This project uses one full-stack TanStack Start app; the frontend and backend are not separate independently deployable services. To reassemble the source tree, merge `backend/src/` into `frontend/src/` (preserving directory paths), and copy `backend/drizzle/` plus `backend/drizzle.config.ts` into the frontend project root. Then install dependencies and run the app from `frontend/` with `bun install` and `bun run dev`.

The archive intentionally excludes `.env` and private credentials, dependency folders, generated build output, and user records. Configure Lovable Cloud and any required runtime settings separately. The included database migrations are source files; applying them to a live database is a separate action.
