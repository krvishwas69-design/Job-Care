# JobCare

A job portal where employers post jobs and candidates apply, with an admin dashboard for managing listings, access and credits.

## Tech stack
- TanStack Start (React 19, TanStack Router, TanStack Query)
- Supabase (auth, database)
- Drizzle (database migrations)
- Tailwind CSS + shadcn/ui
- Bun, Vite, Vitest

## Project structure
- `frontend/`: pages, UI components, styling, public assets, tests
- `backend/`: API routes, server utilities, Supabase integration, database migrations

This is one full-stack app. The two folders are split only for readability.

## Run locally

1. Merge the folders (from the repo root):
   ```
   xcopy backend\src frontend\src /E /Y /I
   xcopy backend\drizzle frontend\drizzle /E /I
   copy backend\drizzle.config.ts frontend\
   ```
2. Create `frontend/.env`:
   ```
   SUPABASE_URL=your-supabase-url
   SUPABASE_PUBLISHABLE_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   VITE_SUPABASE_URL=your-supabase-url
   VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
   ```
3. Set up the database by running the SQL files in `backend/drizzle/migrations` in order (0000 to 0008) in your Supabase SQL editor.
4. Install and start:
   ```
   cd frontend
   bun install
   bun run dev
   ```

## Tests
```
bun run test
```

## Notes
- `.env` and credentials are not committed. Never push your service role key.
- Originally built on Lovable Cloud.
