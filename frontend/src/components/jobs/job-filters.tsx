"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { sourceNames } from "@/lib/jobs";

const views = {
  all: "All jobs",
  new: "New",
  qualified: "Good match",
  open: "Not applied",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  hidden: "Hidden",
};
const { cv: _, ...websites } = sourceNames;
const sources = { "": "All websites", ...websites };
const orders = { score: "Best match", newest: "Newest" };

/** Filters live in the page address, so they work with the back button and bookmarks. */
export function JobFilters({ query }: { query: Record<string, string> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const { view, source, sort, search } = { ...defaults, ...query };

  // After going back, the fields show what the address says. A plain form reset would show the first choices again.
  useEffect(() => {
    for (const [name, value] of Object.entries({ view, source, sort, search })) {
      const field = form.current?.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
      field.value = value;
    }
  }, [view, source, sort, search]);

  function apply(event?: FormEvent) {
    event?.preventDefault();
    const next = new URLSearchParams();
    for (const [name, value] of new FormData(form.current!)) {
      if (value && value !== defaults[name]) next.set(name, String(value));
    }
    start(() => router.push(next.size > 0 ? `/jobs?${next}` : "/jobs", { scroll: false }));
  }

  const used = ["view", "source", "sort"].filter((name) => (query[name] ?? defaults[name]) !== defaults[name]).length;
  const field =
    "mt-1 block h-13 w-full rounded-field bg-card px-4 text-body font-medium text-ink placeholder:text-muted placeholder:opacity-100";
  return (
    <form
      ref={form}
      action="/jobs"
      role="search"
      aria-busy={pending}
      onSubmit={apply}
      className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-small font-semibold text-muted wide:mb-5 wide:grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,190px))]"
    >
      <label>
        Search
        <input
          name="search"
          type="search"
          maxLength={100}
          placeholder="Title, company or place"
          defaultValue={query.search}
          className={field}
          // The small cross of the field empties it without the Enter key.
          onInput={(event) => event.currentTarget.value === "" && query.search && apply()}
        />
      </label>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="press flex h-13 items-center gap-2 self-end rounded-field bg-card px-4 text-body font-[640] text-ink wide:hidden"
      >
        Filters{used > 0 && `, ${used}`}
        <Icon name={open ? "cross" : "settings"} size={20} />
      </button>
      {[
        { label: "Show", name: "view", options: views },
        { label: "Website", name: "source", options: sources },
        { label: "Order", name: "sort", options: orders },
      ].map(({ label, name, options }) => (
        <label key={name} className={`max-wide:col-span-full ${open ? "" : "max-wide:hidden"}`}>
          {label}
          <span className="relative block">
            <select
              name={name}
              defaultValue={query[name] ?? defaults[name]}
              onChange={() => apply()}
              className={`${field} cursor-pointer appearance-none pr-10 text-ellipsis`}
            >
              {Object.entries(options).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
            <Icon name="down" size={20} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink" />
          </span>
        </label>
      ))}
      {/* Without this, the Enter key does nothing in some browsers. */}
      <button type="submit" className="sr-only" tabIndex={-1}>
        Search
      </button>
    </form>
  );
}

const defaults: Record<string, string> = { view: "open", source: "", sort: "score", search: "" };
