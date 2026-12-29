"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { getFromBackend, sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Block, Cv, CvSummary, Job } from "@/types";

type Props = { job: Job; cvs: CvSummary[]; onStarted: () => void };

/** The choices start as saved in the CV, and can be changed for this job only. */
export function CvForm({ job, cvs, onStarted }: Props) {
  const action = useAction();
  const [cvId, setCvId] = useState(
    (cvs.find((cv) => cv.id === job.cv?.id) ?? cvs.find((cv) => cv.isDefault) ?? cvs[0]!).id,
  );
  const cv = cvs.find((item) => item.id === cvId)!;
  const [mode, setMode] = useState(cv.tailorMode);
  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    getFromBackend<Cv>(`/cvs/${cvId}`).then(
      (loaded) => {
        if (!current) return;
        setBlocks(loaded.blocks);
        setMode(loaded.tailorMode);
      },
      (problem: Error) => current && setLoadError(problem.message),
    );
    return () => {
      current = false;
    };
  }, [cvId]);

  const chosen = blocks?.filter((block) => block.editable) ?? [];
  const toggle = (id: string) =>
    setBlocks(blocks!.map((block) => (block.id === id ? { ...block, editable: !block.editable } : block)));

  function submit(event: FormEvent) {
    event.preventDefault();
    void action.run(async () => {
      const blockIds = chosen.map((block) => block.id);
      await sendToBackend("POST", `/jobs/${job.id}/documents/cv`, { cvId, mode, blockIds });
      onStarted();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 border-t border-line pt-4 text-sm">
      {cvs.length > 1 && (
        <Select
          label="CV"
          value={cvId}
          onChange={(event) => {
            setBlocks(null);
            setLoadError(null);
            setCvId(event.target.value);
          }}
        >
          {cvs.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      )}
      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className="mb-2 font-medium">Who picks the parts to change?</legend>
        <label className="flex gap-2">
          <input type="radio" className="accent-brand" checked={mode === "manual"} onChange={() => setMode("manual")} />
          I choose
        </label>
        <label className="flex gap-2">
          <input type="radio" className="accent-brand" checked={mode === "auto"} onChange={() => setMode("auto")} />
          AI chooses from the ticked parts
        </label>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium">Parts that may change for this job</legend>
        {!blocks && !loadError && <p className="text-muted">Loading…</p>}
        {blocks?.length === 0 && (
          <p className="text-muted">
            None were found.{" "}
            <Link href={`/cvs/${cvId}`} className="text-brand underline">
              Choose them in your CV
            </Link>
          </p>
        )}
        {blocks?.map((block) => (
          <label key={block.id} className="flex gap-2">
            <input
              type="checkbox"
              className="accent-brand"
              checked={block.editable}
              onChange={() => toggle(block.id)}
            />
            <span className="min-w-0 break-words">{block.label}</span>
          </label>
        ))}
      </fieldset>
      <p className="text-muted">Your confirmed facts, these parts and the job post are sent to your AI provider.</p>
      <Button type="submit" className="justify-self-start" disabled={action.pending || chosen.length === 0}>
        {action.pending ? "Starting…" : "Start writing"}
      </Button>
      <Notice error={loadError ?? action.error} />
    </form>
  );
}
