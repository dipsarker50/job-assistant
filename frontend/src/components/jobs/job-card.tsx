import Link from "@/components/ui/link";
import { MatchBar } from "@/components/jobs/match-bar";
import { NewLabel } from "@/components/ui/label";
import { langOf, visaNames } from "@/lib/jobs";
import { isGoodMatch, nextStep, type Tone } from "@/lib/next-step";
import type { ListedJob } from "@/types";

export type CardJob = Pick<
  ListedJob,
  "title" | "company" | "employmentType" | "status" | "seenAt" | "scoring" | "score" | "evaluation" | "visa" | "cv" | "cvDocument"
>;
type Props = {
  job: CardJob;
  threshold: number;
  /** Without it, the card is only an example. */
  href?: string;
  /** On a computer, the chosen card is filled. */
  selected?: boolean;
  onNavigate?: (event: { preventDefault: () => void }) => void;
};

const dots: Record<Tone, string> = { todo: "bg-dot", done: "bg-accent", none: "bg-field" };
const shape = "block rounded-card bg-card p-4 pb-4 wide:px-5 wide:pt-5";

export function JobCard({ job, threshold, href, selected = false, onNavigate }: Props) {
  const next = nextStep(job, job.cvDocument, threshold);
  const low = !isGoodMatch(job.score, threshold);
  const quiet = selected ? "wide:text-selected-muted" : "";
  const content = (
    <>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 lang={langOf(job.title)} className="text-body leading-[1.3] font-[690] tracking-[-0.01em] break-words wide:text-name">
            {job.title}
            {!job.seenAt && job.status === "open" && (
              <>
                {" "}
                <NewLabel />
              </>
            )}
          </h2>
          <p lang={langOf(job.company)} className={`mt-1 text-small break-words text-muted ${quiet}`}>
            {job.company}
            {job.employmentType && `, ${job.employmentType.toLowerCase()}`}
          </p>
          {job.visa && <p className={`mt-0.5 text-small text-muted ${quiet}`}>{visaNames[job.visa]}</p>}
        </div>
        <CardScore job={job} low={low} selected={selected} />
      </div>
      <div className="mt-4 mb-3">
        <MatchBar score={job.scoring === "pending" ? null : job.score} low={low} selected={selected} />
      </div>
      <p className="flex items-center gap-2 text-small leading-[1.3] font-[620]">
        <span
          aria-hidden="true"
          className={`size-2.5 shrink-0 rounded-full ${dots[next.tone]} ${selected ? { todo: "wide:bg-pop", done: "wide:bg-white", none: "" }[next.tone] : ""}`}
        />
        <span className="min-w-0 break-words">{next.text}</span>
      </p>
    </>
  );
  if (!href) return <div className={shape}>{content}</div>;
  return (
    <Link
      href={href}
      aria-current={selected || undefined}
      onNavigate={onNavigate}
      className={`${shape} transition-[scale,background-color,color,box-shadow] duration-150 ease-app active:scale-99 ${selected ? "wide:bg-selected wide:text-white" : "hover:ring-2 hover:ring-field hover:ring-inset"}`}
    >
      {content}
    </Link>
  );
}

function CardScore({ job, low, selected }: { job: CardJob; low: boolean; selected: boolean }) {
  if (job.scoring === "pending" || job.score === null) {
    return (
      <span className="pt-0.5 text-small font-semibold whitespace-nowrap">
        {job.scoring === "pending" ? "Scoring…" : "No score"}
      </span>
    );
  }
  return (
    <p className="text-right whitespace-nowrap">
      <span className={`block font-display text-title leading-none ${low ? "text-muted" : "text-accent"} ${selected ? "wide:text-white" : ""}`}>
        {job.score}
      </span>
      <span className="mt-0.5 block text-small font-semibold">{low ? "low match" : "CV match"}</span>
    </p>
  );
}

/** Has exactly the size of a card, so that nothing jumps when the real one arrives. */
export function LoadingJobCard() {
  const block = "block w-fit bg-[linear-gradient(var(--color-track),var(--color-track))] bg-[length:100%_62%] bg-center bg-no-repeat text-transparent";
  return (
    <div aria-hidden="true" className={`${shape} shine select-none`}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <span className={`${block} text-body leading-[1.3] wide:text-name`}>Loading a new job</span>
          <span className={`${block} mt-1 text-small`}>Company, full-time</span>
        </div>
        <div className="grid justify-items-end">
          <span className={`${block} font-display text-title leading-none`}>00</span>
          <span className={`${block} mt-0.5 text-small`}>CV match</span>
        </div>
      </div>
      <div className="mt-4 mb-3">
        <MatchBar score={null} />
      </div>
      <span className={`${block} text-small leading-[1.3]`}>Checking with your CV</span>
    </div>
  );
}
