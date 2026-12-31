<div align="center">

<img src="frontend/public/icon-192.png" width="88" alt="">

# Job Assistant

**Find the jobs that fit your CV.**

Job Assistant searches job websites, checks every job against your CV and helps you write your documents.
You review them and apply.

### [Open the app](https://jobassistant.dipsarker.dev)

<a href="deployment/media/promo.mp4"><img src="deployment/media/promo.gif" width="800" alt="Short video of Job Assistant: jobs with scores, the reasons, a CV for each job and daily searches"></a>

[Watch the promo with music (30 seconds)](deployment/media/promo.mp4)

</div>

## Demo

<a href="deployment/media/demo.mp4"><img src="deployment/media/demo.png" width="800" alt="Play the demo video"></a>

[Watch the demo with voice and subtitles (1 minute)](deployment/media/demo.mp4)

## How it works

1. **Add your CV.** AI reads your skills and experience, and you check them.
2. **Find jobs.** The app suggests job titles from your CV. You choose where you want to work.
3. **See what fits.** Every job gets a score from 0 to 100, with the reasons.
4. **Prepare your documents.** AI adapts your CV and writes a cover letter. You approve every change.
5. **Apply.** You always apply yourself, and keep track of each job in the app.

## What it can do

### See at once what to do next

Home shows your new jobs, your best matches and your next step.

<img src="deployment/media/home.png" width="800" alt="Home with new jobs, numbers and next steps">

### Find jobs from your CV

- Job titles and key skills are suggested from your CV. You can change them.
- Choose up to three countries, and add remote jobs from other countries.
- Filter by job type, level and date, or leave out words you don't want.
- You see the highest price of a search before you start it.
- You can also search for one job title, or paste a job you found yourself.

<img src="deployment/media/find-jobs.png" width="420" alt="Search form with job titles, skills and countries">

### Every job gets a score

The best matches come first. Search, filter and sort the list, and open a job beside it.

<img src="deployment/media/jobs.png" width="800" alt="List of jobs with their scores">

### Know why a job fits

You see what the job asks for, what your CV already has and what is missing.

<img src="deployment/media/job-score.png" width="640" alt="Score of a job with what is in the CV and what is not">

### A CV for each job

AI rewords your CV for the job and keeps your own design. The old and new text are side by side,
and you decide which changes to use. The app then makes the PDF.

<img src="deployment/media/cv-review.png" width="800" alt="Original and new text of a CV side by side">

This works with LaTeX CVs. With a PDF or Word CV, you apply with your own file, and still get scores
and cover letters.

### A cover letter too

AI writes it from the facts you confirmed. You can edit every word before the PDF is made.

<img src="deployment/media/letter.png" width="640" alt="Cover letter in the editor">

### New matches by email

Daily searches look for new jobs at the time you choose, and email you the good matches.

<img src="deployment/media/daily.png" width="800" alt="A daily search at 09:00">

### And more

- **Keep track:** set each job to applied, interview, offer or rejected, and add your own notes.
- **Light and dark mode**, on computers and phones.
- **Several CVs**, with earlier versions that you can restore.
- **Two-step login**, and you can delete your account and data at any time.

## What you need

A setup guide leads you through this after you sign up:

| | What | Cost |
|---|---|---|
| **Job search** | Your own Apify key | Has a free monthly plan |
| **AI** | Your own key, for example from OpenRouter or Claude | Free and paid models |
| **CV** | A PDF, Word or LaTeX file | |

Your keys are saved encrypted and never shown again. To score jobs and write documents, the app sends
the facts from your CV to the AI provider you choose.

## For developers

How to run, test and update the app: [deployment/README.md](deployment/README.md)
