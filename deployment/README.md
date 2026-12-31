# Running Job Assistant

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
without `CREDENTIALS_KEY`, saved API keys cannot be read.
