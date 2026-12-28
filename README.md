# Job Assistant

Finds jobs and prepares CVs. Users bring their own Apify and AI keys.

| Folder | What it is |
|---|---|
| `frontend/` | Next.js website. Talks to the backend through `/api` only. |
| `backend/` | NestJS API. One folder per feature in `src/modules/`. |
| `deployment/` | Docker Compose, Caddy, database setup and scripts. |

See [deployment/README.md](deployment/README.md) to run it.

## Rules for new code
- Backend routes need login unless marked `@Public()`.
- Reach user data only through `UserDatabase.run(userId, ...)`.
- Every new user-owned table needs `user_id`, row-level security and a policy in its migration
  (copy the pattern in `backend/prisma/migrations/0001_foundation`).
