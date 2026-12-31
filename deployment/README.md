# Running Job Assistant

| Folder | What it is |
|---|---|
| `frontend/` | Next.js website. Talks to the backend through `/api` only. |
| `backend/` | NestJS API. One folder per feature in `src/modules/`. |
| `deployment/` | Docker Compose, Caddy, database setup and scripts. `media/` has the videos and pictures of the main README. |

First time only (creates `.env` with random secrets):

    ./scripts/setup.sh

Then, from this folder:

| Task | Command |
|---|---|
| Start, or update after code changes | `docker compose up -d --build --wait` |
| Stop (keeps data) | `docker compose down` |
| Read backend logs | `docker compose logs -f backend worker` |
| Run all security tests on a temporary copy | `./scripts/test.sh` |
| Fast unit tests | `cd ../backend && pnpm test` |

- Website: http://localhost:3000
- Test mailbox: http://localhost:8025. It catches all email until you set up real emails.

## The server
https://jobassistant.dipsarker.dev runs on a server. It gets finished images and the files
`compose.yaml`, `caddy/`, `postgres/` and `server/`. The test mailbox (`compose.local.yaml`),
the tests and the source code stay on your own computer.

- **Settings:** `.env.server` on your own computer. See `.env.server.example`.
- **Update after a change:** `./scripts/deploy.sh`. It builds here, sends what changed, saves
  the server's database and restarts. Add `--with-latex` after a change in `latex/`.
- **nginx** on the server handles https and passes visitors on. After a change in
  `server/nginx.conf`, copy it to `~/infrastructure/nginx/sites/jobassistant.conf` there, then
  run `sudo nginx -t && sudo systemctl reload nginx`.
- **First time on a new server:** install Docker, run `deploy.sh`, make the certificate with
  certbot, link the nginx file, and add `server/backup.sh` to `crontab -e`.

On the server, in `~/projects/job-assistant` (docker needs `sudo` there):

| Task | Command |
|---|---|
| State | `sudo docker compose ps` |
| Logs | `sudo docker compose logs -f backend worker` |
| Save the database now | `./server/backup.sh` |
| Go back to the last version of a part | `sudo docker tag job-portal-backend:previous job-portal-backend:latest && sudo docker compose up -d --no-build --wait` |

Backups are made every night in `~/backups/job-assistant` and kept for 14 days. To restore one,
which **replaces all current data**:

    sudo docker compose stop backend worker
    sudo docker compose exec -T postgres pg_restore -U portal_owner -d portal --clean --if-exists \
      --single-transaction --exit-on-error < ~/backups/job-assistant/FILE.dump
    sudo docker compose start backend worker

## Daily searches
The `worker` starts them, so Docker must be running. If the computer was off at the chosen
time, each missed search runs once when it is back and has internet.

## Emails
1. For Gmail, turn on 2-Step Verification and create an app password at
   https://myaccount.google.com/apppasswords.
2. Fill in `SMTP_USER` (the email address) and `SMTP_PASSWORD` (the app password) in `.env`.
3. Run `docker compose up -d --wait`.
4. On the website, open Settings, Job alerts, and click "Send test email".

An email that cannot be sent is tried again every 15 minutes, for up to two days.

To go back to the test mailbox, empty both lines and run the same command.

## Contact details on the landing page
Visitors who are not logged in see the landing page. Its "Connect with us" part shows
`CONTACT_EMAIL`, `CONTACT_GITHUB`, `CONTACT_LINKEDIN` and `CONTACT_FACEBOOK` from `.env`.
Everyone can see them. Links must start with `https://`. Empty or wrong ones are not shown.
After a change, run `docker compose up -d --wait`.

## The CV compiler
`latex/` compiles CVs from strangers, so it has no internet, secrets or shared folders.
Packages and fonts are downloaded while the image is built. If a CV needs one that is
missing, add it to `latex/preload.py` and rebuild. The first build takes about 10 minutes.

## Files
CVs, letters and uploads are stored in the database, up to 50 MB for each user.

## Take care
`docker compose down -v` deletes the database. Keep a private copy of `.env`:
without `CREDENTIALS_KEY`, saved API keys cannot be read. The same is true for `.env.server`.

## Rules for new code
- Backend routes need login unless marked `@Public()`.
- Reach user data only through `UserDatabase.run(userId, ...)`.
- Every new user-owned table needs `user_id`, row-level security and a policy in its migration
  (copy the pattern in `backend/prisma/migrations/0001_foundation`).
