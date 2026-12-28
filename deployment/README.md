# Running Job Assistant

First time only (creates `.env` with random secrets):

    ./scripts/setup.sh

Then, from this folder:

| Task | Command |
|---|---|
| Start, or update after code changes | `docker compose up -d --build --wait` |
| Stop (keeps data) | `docker compose down` |
| Read backend logs | `docker compose logs -f backend` |
| Run all security tests on a temporary copy | `./scripts/test.sh` |
| Fast unit tests | `cd ../backend && pnpm test` |

- Website: http://localhost:3000
- Email inbox (all mail is caught here): http://localhost:8025

`docker compose down -v` deletes the database. Keep a private copy of `.env`:
without `CREDENTIALS_KEY`, saved API keys cannot be read.
