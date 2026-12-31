import { StatusViews } from "@/components/jobs/status-views";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { JobCounts } from "@/types";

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
export function JobFilters({ query, counts }: { query: Record<string, string>; counts: JobCounts }) {
  const current = query.view ?? "open";
  const links = Object.entries(views).map(([view, name]) => ({
    view,
    name,
    count: view in counts ? counts[view as keyof JobCounts] : 0,
    href: `/jobs?${new URLSearchParams({ ...query, view, page: "1" })}`,
  }));
  return (
    <div className="my-6 grid gap-4">
      <StatusViews views={links} current={current} />
      <form action="/jobs" className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_9rem_9rem_auto]">
        <input type="hidden" name="view" value={current} />
        <div className="max-sm:col-span-2">
          <Field label="Title, company or place" name="search" type="search" maxLength={100} defaultValue={query.search} />
        </div>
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
        <Button type="submit" variant="secondary" className="max-sm:col-span-2">
          Filter
        </Button>
      </form>
    </div>
  );
}
