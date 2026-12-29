import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";

const views = {
  open: "Not applied",
  new: "New",
  qualified: "Good match",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  hidden: "Hidden",
  all: "All",
};

/** Filters live in the page address, so they work with the back button and bookmarks. */
export function JobFilters({ query }: { query: Record<string, string> }) {
  const current = query.view ?? "open";
  return (
    <>
      <nav aria-label="Filter by status" className="mt-4 flex flex-wrap gap-x-5 border-b border-line text-sm">
        {Object.entries(views).map(([view, name]) => (
          <Link
            key={view}
            href={`/jobs?${new URLSearchParams({ ...query, view, page: "1" })}`}
            aria-current={view === current ? "page" : undefined}
            className={`-mb-px border-b-2 py-2.5 font-medium ${view === current ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}
          >
            {name}
          </Link>
        ))}
      </nav>
      <form action="/jobs" className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_9rem_9rem_auto]">
        <input type="hidden" name="view" value={current} />
        <Field label="Title, company or place" name="search" type="search" maxLength={100} defaultValue={query.search} />
        <Select label="Website" name="source" defaultValue={query.source ?? ""}>
          <option value="">All</option>
          <option value="linkedin">LinkedIn</option>
          <option value="bdjobs">Bdjobs</option>
          <option value="pasted">Pasted</option>
        </Select>
        <Select label="Order" name="sort" defaultValue={query.sort ?? "score"}>
          <option value="score">Best match</option>
          <option value="newest">Newest</option>
        </Select>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>
    </>
  );
}
