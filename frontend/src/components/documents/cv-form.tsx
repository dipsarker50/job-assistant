"use client";

import Link from "@/components/ui/link";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { getFromBackend, sendToBackend } from "@/lib/api";
import { PHOTO, picturesOf } from "@/lib/pictures";
import { useAction } from "@/lib/use-action";
import type { Block, Cv, CvSummary, Job } from "@/types";

type Props = { job: Job; cvs: CvSummary[]; onStarted: () => void; onCancel: () => void };

/** The choices start as saved in the CV, and can be changed for this job only. */
export function CvForm({ job, cvs, onStarted, onCancel }: Props) {
  const action = useAction();
  const [cvId, setCvId] = useState(
    (cvs.find((cv) => cv.id === job.cv?.id) ?? cvs.find((cv) => cv.isDefault) ?? cvs[0]!).id,
  );
  const cv = cvs.find((item) => item.id === cvId)!;
  const [mode, setMode] = useState(cv.tailorMode);
  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [hasPhoto, setHasPhoto] = useState(false);
  const [photo, setPhoto] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    getFromBackend<Cv>(`/cvs/${cvId}`).then(
      (loaded) => {
        if (!current) return;
        setBlocks(loaded.blocks);
        setMode(loaded.tailorMode);
        setHasPhoto(Boolean(loaded.design && loaded.showPhoto && picturesOf(loaded).some(({ name }) => name === PHOTO)));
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
      await sendToBackend("POST", `/jobs/${job.id}/documents/cv`, { cvId, mode, blockIds, ...(hasPhoto && { photo }) });
      onStarted();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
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
      <fieldset>
        <legend className="sr-only">Who picks the parts to change?</legend>
        <Choice type="radio" checked={mode === "manual"} onChange={() => setMode("manual")}>
          I choose the parts
        </Choice>
        <Choice type="radio" checked={mode === "auto"} onChange={() => setMode("auto")}>
          AI chooses from the ticked parts
        </Choice>
      </fieldset>
      <fieldset>
        <legend className="mb-1 text-name font-[690]">AI may reword</legend>
        {!blocks && !loadError && <p className="text-muted">Loading…</p>}
        {blocks?.length === 0 && (
          <p className="text-muted">
            None were found.{" "}
            <Link href={`/cvs/${cvId}?tab=changes`} className="link">
              Choose them in your CV
            </Link>
          </p>
        )}
        {blocks?.map((block) => (
          <Choice key={block.id} type="checkbox" checked={block.editable} onChange={() => toggle(block.id)}>
            {block.label}
          </Choice>
        ))}
      </fieldset>
      {hasPhoto && (
        <Choice type="checkbox" checked={photo} onChange={(event) => setPhoto(event.target.checked)}>
          Include my photo
        </Choice>
      )}
      <p className="text-muted">Your confirmed facts, these parts and the job post are sent to your AI provider.</p>
      <Notice error={loadError ?? action.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" action={action} busy="Starting…" disabled={chosen.length === 0}>
          Create CV
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
