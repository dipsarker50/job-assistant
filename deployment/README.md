# Running Job Assistant

First time only (creates `.env` with random secrets):

    ./scripts/setup.sh

Then, from this folder:

| Task | Command |
|---|---|
| Start, or update after code changes | `docker compose up -d --build --wait` |
| Stop (keeps data) | `docker compose down` |
| Read backend logs | `docker compose logs -f backend worker` |
| Send real emails | `./scripts/setup-email.sh` |
| Run all security tests on a temporary copy | `./scripts/test.sh` |
| Fast unit tests | `cd ../backend && pnpm test` |

- Website: http://localhost:3000
- Test mailbox: http://localhost:8025. It catches all email until you set up real emails.

## Daily searches
The `worker` starts them, so Docker must be running. If the computer was off at the chosen
time, each missed search runs once when it is back and has internet.

## Emails
`./scripts/setup-email.sh` asks for your email account and sends a test email. For Gmail, turn on
2-Step Verification and create an app password at https://myaccount.google.com/apppasswords.
An email that cannot be sent is tried again every 15 minutes, for up to two days.

To go back to the test mailbox, delete the lines that start with `SMTP_` and `MAIL_FROM` from
`.env` and run `docker compose up -d --wait backend worker`.

## The CV compiler
`latex/` compiles CVs from strangers, so it has no internet, secrets or shared folders.
Packages and fonts are downloaded while the image is built. If a CV needs one that is
missing, add it to `latex/preload.py` and rebuild. The first build takes about 10 minutes.

## Files
CVs, letters and uploads are stored in the database, up to 50 MB for each user.

## Take care
`docker compose down -v` deletes the database. Keep a private copy of `.env`:
without `CREDENTIALS_KEY`, saved API keys cannot be read.
