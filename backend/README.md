# Backend source

Contains public API route handlers, server-side helpers, Cloud integration source, and database schema/migrations. This is the server half of the same TanStack Start app, not a separate service. Merge `src/` into the frontend project's `src/` and copy `drizzle/` plus `drizzle.config.ts` to the project root to reassemble it.

No private credentials or `.env` file are included. Live Cloud access requires the relevant project configuration to be set separately.
