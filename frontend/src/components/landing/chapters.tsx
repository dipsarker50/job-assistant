import { buttonStyle } from "@/components/ui/button-style";
import Link from "@/components/ui/link";

/** The words of the 3D story. Each chapter belongs to one stop of the scene in world.ts. */
export function Chapters() {
  return (
    <div id="story">
      <section className="chapter" id="start">
        <div className="copy">
          <h1>Find the jobs that fit your CV</h1>
          <p>
            Job Assistant searches job websites, checks each job with your CV and helps you write your documents. You
            review them and apply.
          </p>
          <div className="row">
            <Link href="/signup" className={buttonStyle("pop", "big")}>
              Create an account
            </Link>
            <a href="#found" className={buttonStyle("outline", "big on-stage")}>
              See how it works
            </a>
          </div>
        </div>
      </section>
      <section className="chapter" id="found">
        <div className="copy">
          <h2>It finds the jobs</h2>
          <p>
            Add your CV and get job titles that fit it. Choose your countries, add remote jobs, and search now or every
            day.
          </p>
        </div>
      </section>
      <section className="chapter" id="checked">
        <div className="copy">
          <h2>It checks them with your CV</h2>
          <p>
            Jobs get a score from 0 to 100. You see what fits and what is missing, so you know where to spend your time.
          </p>
        </div>
      </section>
      <section className="chapter" id="written">
        <div className="copy">
          <h2>It helps you write</h2>
          <p>
            Get a cover letter for each job. If your CV is a LaTeX file, AI can adapt that too. Nothing is final until
            you say yes.
          </p>
        </div>
      </section>
      <section className="chapter" id="apply">
        <div className="copy">
          <h2>Then you apply</h2>
          <p>
            The app never sends anything for you. You open the job post, attach your documents and press the button
            yourself.
          </p>
        </div>
      </section>
      <section className="chapter" id="turn">
        <div className="copy">
          <h2>Now it is your turn</h2>
          <p>Add your CV as a PDF, Word or LaTeX file. Let the app look for jobs tomorrow morning.</p>
          <div className="row">
            <Link href="/signup" className={buttonStyle("pop", "big")}>
              Create an account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
