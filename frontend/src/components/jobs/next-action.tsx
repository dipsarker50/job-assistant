import Link from "@/components/ui/link";
import { type ButtonVariant, buttonStyle } from "@/components/ui/button-style";
import { isGoodMatch, nextStep } from "@/lib/next-step";
import type { ListedJob } from "@/types";

type Props = {
  job: Pick<ListedJob, "id" | "title" | "applyUrl" | "status" | "scoring" | "score" | "evaluation" | "cv" | "cvDocument">;
  threshold: number;
  variant?: ButtonVariant;
  className?: string;
};

/** The button for what the user can do next with a job. */
export function NextAction({ job, threshold, variant = "main", className }: Props) {
  const { action } = nextStep(job, job.cvDocument, threshold);
  const name = <span className="sr-only">: {job.title}</span>;
  if (action === "review") {
    return (
      <Link href={`/documents/${job.cvDocument!.id}`} className={buttonStyle(variant, className)}>
        Review CV{name}
      </Link>
    );
  }
  if (action === "create") {
    return (
      <Link
        href={`/jobs/${job.id}?create=cv`}
        className={buttonStyle(isGoodMatch(job.score, threshold) ? variant : "outline", className)}
      >
        Create CV{name}
      </Link>
    );
  }
  if (!job.applyUrl) return null;
  return (
    <ApplyLink url={job.applyUrl} variant={action === "apply" ? variant : "outline"} className={className}>
      {action === "apply" ? undefined : "Open the job post"}
    </ApplyLink>
  );
}

type ApplyProps = { url: string; variant?: ButtonVariant; className?: string; children?: string };

/** Opens the website or an email. The app never applies by itself. */
export function ApplyLink({ url, variant, className, children }: ApplyProps) {
  const byEmail = url.startsWith("mailto:");
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={buttonStyle(variant, className)}>
      {byEmail ? "Apply by email" : (children ?? "Open to apply")}
    </a>
  );
}
